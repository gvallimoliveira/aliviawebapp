-- ===== Benefit claim codes =====
CREATE TABLE public.benefit_claim_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('premium','studio_brand')),
  grant_id uuid NOT NULL,
  email text NOT NULL,
  code text NOT NULL,
  failed_attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, grant_id)
);
CREATE INDEX benefit_claim_codes_email_idx ON public.benefit_claim_codes (email);
GRANT ALL ON public.benefit_claim_codes TO service_role;
ALTER TABLE public.benefit_claim_codes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.granted_premium_users ADD COLUMN user_id uuid, ADD COLUMN claimed_at timestamptz;
CREATE INDEX granted_premium_users_user_id_idx ON public.granted_premium_users (user_id);

CREATE FUNCTION public.benefit_account_for_email(_email text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT u.id FROM auth.users u WHERE lower(u.email) = lower(trim(_email)) ORDER BY u.created_at LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.benefit_account_for_email(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.benefit_sync_code(_kind text, _grant uuid, _email text, _needs boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _needs THEN
    INSERT INTO public.benefit_claim_codes(kind, grant_id, email, code)
    VALUES (_kind, _grant, lower(trim(_email)), upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)))
    ON CONFLICT (kind, grant_id) DO UPDATE SET email = EXCLUDED.email;
  ELSE
    DELETE FROM public.benefit_claim_codes WHERE kind = _kind AND grant_id = _grant;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.benefit_sync_code(text, uuid, text, boolean) FROM PUBLIC, anon, authenticated;

-- Premium granted by the admin: bound to an account, never to whoever holds the email.
CREATE FUNCTION public.granted_premium_bind() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.user_id IS NULL THEN
    NEW.user_id := public.benefit_account_for_email(NEW.email);
    IF NEW.user_id IS NOT NULL THEN NEW.claimed_at := now(); END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION public.granted_premium_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.benefit_sync_code('premium', OLD.id, OLD.email, false);
    RETURN OLD;
  END IF;
  PERFORM public.benefit_sync_code('premium', NEW.id, NEW.email, NEW.user_id IS NULL);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_granted_premium_bind BEFORE INSERT ON public.granted_premium_users
  FOR EACH ROW EXECUTE FUNCTION public.granted_premium_bind();
CREATE TRIGGER trg_granted_premium_code AFTER INSERT OR UPDATE OR DELETE ON public.granted_premium_users
  FOR EACH ROW EXECUTE FUNCTION public.granted_premium_code();

-- Studio brand invites: same rule.
CREATE FUNCTION public.studio_member_bind() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := public.benefit_account_for_email(NEW.email);
  ELSIF lower(NEW.email) IS DISTINCT FROM lower(OLD.email) THEN
    NEW.user_id := public.benefit_account_for_email(NEW.email);
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION public.studio_member_code() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.benefit_sync_code('studio_brand', OLD.id, OLD.email, false);
    RETURN OLD;
  END IF;
  PERFORM public.benefit_sync_code('studio_brand', NEW.id, NEW.email, NEW.user_id IS NULL AND NEW.revoked_at IS NULL);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_studio_member_bind BEFORE INSERT OR UPDATE ON public.studio_brand_members
  FOR EACH ROW EXECUTE FUNCTION public.studio_member_bind();
CREATE TRIGGER trg_studio_member_code AFTER INSERT OR UPDATE OR DELETE ON public.studio_brand_members
  FOR EACH ROW EXECUTE FUNCTION public.studio_member_code();

CREATE FUNCTION public.my_pending_benefit_claims()
RETURNS TABLE(kind text, locked boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT c.kind, c.failed_attempts >= 5
  FROM public.benefit_claim_codes c
  WHERE auth.uid() IS NOT NULL
    AND c.email = (SELECT lower(u.email) FROM auth.users u WHERE u.id = auth.uid())
$$;
REVOKE ALL ON FUNCTION public.my_pending_benefit_claims() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_pending_benefit_claims() TO authenticated, service_role;

CREATE FUNCTION public.claim_benefit_code(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_kinds text[] := '{}';
  v_left integer;
  r record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT lower(u.email) INTO v_email FROM auth.users u WHERE u.id = v_uid;
  IF v_email IS NULL OR NOT EXISTS (SELECT 1 FROM public.benefit_claim_codes c WHERE c.email = v_email) THEN
    RETURN jsonb_build_object('status', 'none');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.benefit_claim_codes c WHERE c.email = v_email AND c.failed_attempts < 5) THEN
    RETURN jsonb_build_object('status', 'locked');
  END IF;

  FOR r IN SELECT * FROM public.benefit_claim_codes c
            WHERE c.email = v_email AND c.failed_attempts < 5 AND c.code = v_code AND v_code <> ''
            FOR UPDATE LOOP
    IF r.kind = 'premium' THEN
      UPDATE public.granted_premium_users SET user_id = v_uid, claimed_at = now()
       WHERE id = r.grant_id AND user_id IS NULL;
    ELSE
      UPDATE public.studio_brand_members SET user_id = v_uid
       WHERE id = r.grant_id AND user_id IS NULL AND revoked_at IS NULL;
    END IF;
    DELETE FROM public.benefit_claim_codes WHERE id = r.id;
    v_kinds := v_kinds || r.kind;
  END LOOP;

  IF cardinality(v_kinds) > 0 THEN
    RETURN jsonb_build_object('status', 'claimed', 'kinds', to_jsonb(v_kinds));
  END IF;

  UPDATE public.benefit_claim_codes SET failed_attempts = failed_attempts + 1
   WHERE email = v_email AND failed_attempts < 5;
  SELECT coalesce(max(5 - c.failed_attempts), 0) INTO v_left
    FROM public.benefit_claim_codes c WHERE c.email = v_email;
  RETURN jsonb_build_object('status', CASE WHEN v_left > 0 THEN 'invalid' ELSE 'locked' END, 'attempts_left', v_left);
END $$;
REVOKE ALL ON FUNCTION public.claim_benefit_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_benefit_code(text) TO authenticated, service_role;

CREATE FUNCTION public.get_studio_member_claim_codes(p_brand_id uuid)
RETURNS TABLE(member_id uuid, code text, locked boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT m.id, c.code, c.failed_attempts >= 5
  FROM public.studio_brand_members m
  JOIN public.benefit_claim_codes c ON c.kind = 'studio_brand' AND c.grant_id = m.id
  WHERE m.brand_id = p_brand_id AND public.studio_brand_owner(p_brand_id) = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.get_studio_member_claim_codes(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_studio_member_claim_codes(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_access_studio_brand(_brand_id uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  v_owner uuid;
BEGIN
  IF _brand_id IS NULL OR auth.uid() IS NULL THEN
    RETURN false;
  END IF;
  SELECT b.user_id INTO v_owner FROM public.studio_brands b WHERE b.id = _brand_id;
  IF v_owner IS NULL THEN
    RETURN false;
  END IF;
  IF v_owner = auth.uid() THEN
    RETURN true;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.studio_brand_members m
     WHERE m.brand_id = _brand_id AND m.revoked_at IS NULL AND m.user_id = auth.uid()
  );
END;
$function$;

-- Kept for already-open app versions; an email match alone no longer binds an invite.
CREATE OR REPLACE FUNCTION public.claim_studio_brand_invites()
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT 0
$function$;

DROP POLICY studio_brand_members_self_read ON public.studio_brand_members;
CREATE POLICY studio_brand_members_self_read ON public.studio_brand_members
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- Existing grants: accounts that already exist keep access; the rest get a code.
UPDATE public.granted_premium_users g
   SET user_id = public.benefit_account_for_email(g.email), claimed_at = now()
 WHERE g.user_id IS NULL AND public.benefit_account_for_email(g.email) IS NOT NULL;
INSERT INTO public.benefit_claim_codes(kind, grant_id, email, code)
SELECT 'premium', g.id, lower(trim(g.email)), upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  FROM public.granted_premium_users g WHERE g.user_id IS NULL
ON CONFLICT DO NOTHING;
INSERT INTO public.benefit_claim_codes(kind, grant_id, email, code)
SELECT 'studio_brand', m.id, lower(trim(m.email)), upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))
  FROM public.studio_brand_members m WHERE m.user_id IS NULL AND m.revoked_at IS NULL
ON CONFLICT DO NOTHING;

-- ===== Academic tracks: a module needs its quiz passed, graded by the server =====
CREATE TABLE public.academic_quiz_passes (
  user_id uuid NOT NULL,
  quiz_id uuid NOT NULL REFERENCES public.academic_fixed_quizzes(id) ON DELETE CASCADE,
  score_pct numeric NOT NULL,
  passed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, quiz_id)
);
CREATE INDEX academic_quiz_passes_quiz_id_idx ON public.academic_quiz_passes (quiz_id);
GRANT SELECT ON public.academic_quiz_passes TO authenticated;
GRANT ALL ON public.academic_quiz_passes TO service_role;
ALTER TABLE public.academic_quiz_passes ENABLE ROW LEVEL SECURITY;
CREATE POLICY academic_quiz_passes_own_read ON public.academic_quiz_passes
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Inside a SECURITY DEFINER trigger current_user is always the owner, so the
-- bypass must look at the connection (session_user) and the request role.
CREATE FUNCTION public.academic_privileged_caller()
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public' AS $$
  SELECT coalesce(auth.role(), '') = 'service_role' OR session_user IN ('postgres', 'supabase_admin')
$$;

CREATE FUNCTION public.submit_academic_quiz(p_topic text, p_answers jsonb, p_thread_id uuid DEFAULT NULL)
RETURNS TABLE(correct integer, total integer, score_pct numeric, passed boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid();
  q record;
  v_correct integer;
  v_total integer;
  v_pct numeric;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000';
  END IF;
  SELECT f.id, f.topic, f.questions INTO q FROM public.academic_fixed_quizzes f WHERE f.topic = p_topic LIMIT 1;
  IF q.id IS NULL THEN
    RAISE EXCEPTION 'unknown_quiz' USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) FILTER (WHERE upper(coalesce(p_answers ->> ((t.ord - 1)::text), '')) = upper(t.e ->> 'correct')),
         count(*)
    INTO v_correct, v_total
    FROM jsonb_array_elements(q.questions) WITH ORDINALITY AS t(e, ord)
   WHERE t.e ->> 'type' = 'multiple_choice' AND coalesce(t.e ->> 'correct', '') <> '';
  IF v_total = 0 THEN
    RAISE EXCEPTION 'unknown_quiz' USING ERRCODE = 'P0001';
  END IF;
  v_pct := round(v_correct * 100.0 / v_total);
  INSERT INTO public.academic_quiz_results(user_id, thread_id, topic, total_questions, correct, score_pct)
  VALUES (v_uid, (SELECT a.id FROM public.agent_threads a WHERE a.id = p_thread_id AND a.user_id = v_uid),
          q.topic, v_total, v_correct, v_pct);
  IF v_pct >= 70 THEN
    INSERT INTO public.academic_quiz_passes(user_id, quiz_id, score_pct) VALUES (v_uid, q.id, v_pct)
    ON CONFLICT (user_id, quiz_id) DO UPDATE
      SET score_pct = greatest(public.academic_quiz_passes.score_pct, EXCLUDED.score_pct);
  END IF;
  RETURN QUERY SELECT v_correct, v_total, v_pct, v_pct >= 70;
END $$;
REVOKE ALL ON FUNCTION public.submit_academic_quiz(text, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_academic_quiz(text, jsonb, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.guard_academic_progress()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF public.academic_privileged_caller() THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'progress rows are immutable' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.academic_track_modules m WHERE m.id = NEW.module_id AND m.track_id = NEW.track_id) THEN
    RAISE EXCEPTION 'unknown module' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.academic_user_progress p WHERE p.user_id = NEW.user_id AND p.module_id = NEW.module_id) THEN
    RAISE EXCEPTION 'module already completed' USING ERRCODE = '23505';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.academic_track_modules m
    JOIN public.academic_fixed_quizzes f ON f.track_id = m.track_id AND f.order_index = m.order_index
    JOIN public.academic_quiz_passes s ON s.quiz_id = f.id AND s.user_id = NEW.user_id
    WHERE m.id = NEW.module_id
  ) THEN
    RAISE EXCEPTION 'quiz_not_passed' USING ERRCODE = 'P0001';
  END IF;
  NEW.xp_earned := 30;
  NEW.completed_at := now();
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_academic_xp()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  q record;
BEGIN
  IF public.academic_privileged_caller() THEN
    RETURN NEW;
  END IF;
  NEW.created_at := now();
  IF NEW.source = 'track_module' THEN
    IF NEW.xp <> 30 THEN
      RAISE EXCEPTION 'invalid xp amount' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.academic_user_progress p
      JOIN public.academic_track_modules m ON m.id = p.module_id
      JOIN public.academic_tracks t ON t.id = m.track_id
      WHERE p.user_id = NEW.user_id
        AND (t.slug || ':' || m.order_index) = NEW.source_ref
        AND t.niche IS NOT DISTINCT FROM NEW.niche
    ) THEN
      RAISE EXCEPTION 'module not completed' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.academic_xp_log x WHERE x.user_id = NEW.user_id AND x.source = 'track_module' AND x.source_ref = NEW.source_ref) THEN
      RAISE EXCEPTION 'xp already granted' USING ERRCODE = '23505';
    END IF;
  ELSIF NEW.source = 'quiz' THEN
    SELECT r.* INTO q FROM public.academic_quiz_results r
    WHERE r.user_id = NEW.user_id AND r.topic = NEW.source_ref
      AND r.created_at > now() - interval '15 minutes'
    ORDER BY r.created_at DESC LIMIT 1;
    IF q IS NULL OR NEW.xp < 0 OR NEW.xp > least(q.correct, q.total_questions, 20) * 10 THEN
      RAISE EXCEPTION 'xp not backed by a quiz result' USING ERRCODE = '42501';
    END IF;
    IF EXISTS (SELECT 1 FROM public.academic_xp_log x WHERE x.user_id = NEW.user_id AND x.source = 'quiz' AND x.source_ref = NEW.source_ref AND x.created_at >= q.created_at) THEN
      RAISE EXCEPTION 'xp already granted' USING ERRCODE = '23505';
    END IF;
  ELSE
    RAISE EXCEPTION 'invalid xp source' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_academic_badge()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  total int;
  needed int;
BEGIN
  IF public.academic_privileged_caller() THEN
    RETURN NEW;
  END IF;
  needed := CASE NEW.level
    WHEN 'aprendiz' THEN 0
    WHEN 'praticante' THEN 101
    WHEN 'especialista' THEN 301
    WHEN 'mestre' THEN 701
    ELSE NULL END;
  IF needed IS NULL THEN
    RAISE EXCEPTION 'invalid badge level' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(sum(xp), 0) INTO total FROM public.academic_xp_log
  WHERE user_id = NEW.user_id AND niche = NEW.niche;
  IF total < needed OR (needed = 0 AND total <= 0) THEN
    RAISE EXCEPTION 'badge not earned' USING ERRCODE = '42501';
  END IF;
  NEW.awarded_at := now();
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.get_next_fixed_quiz(_user_id uuid, _niche text)
RETURNS TABLE(id uuid, topic text, questions jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _id UUID; _topic TEXT; _questions JSONB;
BEGIN
  SELECT q.id, q.topic, q.questions INTO _id, _topic, _questions
  FROM public.academic_fixed_quizzes q
  WHERE q.niche = _niche
    AND NOT EXISTS (
      SELECT 1 FROM public.academic_quiz_passes s
      WHERE s.user_id = _user_id AND s.quiz_id = q.id
    )
  ORDER BY q.order_index
  LIMIT 1;

  IF _id IS NULL THEN
    SELECT q.id, q.topic, q.questions INTO _id, _topic, _questions
    FROM public.academic_fixed_quizzes q
    WHERE q.niche = _niche
    ORDER BY random()
    LIMIT 1;
  END IF;

  IF _id IS NOT NULL THEN
    id := _id; topic := _topic; questions := _questions;
    RETURN NEXT;
  END IF;
END;
$function$;