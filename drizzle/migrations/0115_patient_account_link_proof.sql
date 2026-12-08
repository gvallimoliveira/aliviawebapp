-- A patient record created by a professional is reached by an account only after the account
-- proves it belongs to that person (link received, professional confirmation, Google sign-in,
-- or the account already existed when the record was created). Sign-up does not verify email.
CREATE TABLE public.patient_account_links (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  method text NOT NULL CHECK (method IN ('existing','hep_link','assessment_link','professional')),
  confirmed_by uuid,
  verified_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX patient_account_links_email_idx ON public.patient_account_links (email);
GRANT SELECT ON public.patient_account_links TO authenticated;
GRANT ALL ON public.patient_account_links TO service_role;
ALTER TABLE public.patient_account_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY patient_account_links_own_read ON public.patient_account_links
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE FUNCTION public.patient_link_enforced()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.app_config c WHERE c.key = 'patient_link_enforced' AND c.value = 'true'::jsonb)
$$;
REVOKE ALL ON FUNCTION public.patient_link_enforced() FROM PUBLIC, anon, authenticated;

-- Email usable to match professional-created records; NULL while the account is unproven.
-- Enforcement starts when app_config.patient_link_enforced is true.
CREATE FUNCTION public.patient_link_email(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT lower(trim(u.email)) FROM auth.users u
  WHERE u.id = _user_id AND u.email IS NOT NULL AND (
    NOT public.patient_link_enforced()
    OR EXISTS (SELECT 1 FROM public.patient_account_links l WHERE l.user_id = u.id AND l.email = lower(trim(u.email)))
    OR u.raw_app_meta_data -> 'providers' = '["google"]'::jsonb
  )
$$;
REVOKE ALL ON FUNCTION public.patient_link_email(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.patient_link_email(uuid) TO service_role;

CREATE FUNCTION public.my_patient_link_email()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.patient_link_email(auth.uid())
$$;
REVOKE ALL ON FUNCTION public.my_patient_link_email() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_patient_link_email() TO authenticated, service_role;

CREATE FUNCTION public.patient_link_mark(_user_id uuid, _method text, _by uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  INSERT INTO public.patient_account_links(user_id, email, method, confirmed_by)
  SELECT u.id, lower(trim(u.email)), _method, _by FROM auth.users u WHERE u.id = _user_id AND u.email IS NOT NULL
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, method = EXCLUDED.method,
    confirmed_by = EXCLUDED.confirmed_by, verified_at = now()
  WHERE public.patient_account_links.email <> EXCLUDED.email
$$;
REVOKE ALL ON FUNCTION public.patient_link_mark(uuid, text, uuid) FROM PUBLIC, anon, authenticated;

-- An account that already exists when the professional writes the email is linked on the spot.
CREATE FUNCTION public.patient_link_existing_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text; v_uid uuid;
BEGIN
  v_email := CASE TG_TABLE_NAME WHEN 'patients' THEN to_jsonb(NEW) ->> 'email' ELSE to_jsonb(NEW) ->> 'patient_email' END;
  IF v_email IS NULL OR trim(v_email) = '' THEN RETURN NEW; END IF;
  BEGIN
    v_uid := public.benefit_account_for_email(v_email);
    IF v_uid IS NOT NULL THEN PERFORM public.patient_link_mark(v_uid, 'existing', NULL); END IF;
  EXCEPTION WHEN OTHERS THEN NULL; -- never block a clinical save
  END;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_patient_link_existing_account AFTER INSERT OR UPDATE OF email ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.patient_link_existing_account();
CREATE TRIGGER trg_patient_link_existing_account AFTER INSERT OR UPDATE OF patient_email ON public.assessments
  FOR EACH ROW WHEN (NEW.user_id IS NULL AND (NEW.professional_id IS NOT NULL OR NEW.clinic_id IS NOT NULL))
  EXECUTE FUNCTION public.patient_link_existing_account();

-- Proof 1: the exercise link the professional sent (opened while signed in).
CREATE FUNCTION public.verify_patient_link_by_hep(_token text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text; v_mine text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT lower(trim(u.email)) INTO v_mine FROM auth.users u WHERE u.id = auth.uid();
  v_email := public.get_hep_patient_context(_token) ->> 'email';
  IF v_mine IS NULL OR v_email IS NULL OR v_email <> v_mine THEN RETURN false; END IF;
  PERFORM public.patient_link_mark(auth.uid(), 'hep_link', NULL);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.verify_patient_link_by_hep(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_patient_link_by_hep(text) TO authenticated, service_role;

-- Proof 2: the assessment answered through the professional's or clinic's link (its id is only
-- known to the device that answered it and to the care team).
CREATE FUNCTION public.verify_patient_link_by_assessment(_assessment_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_mine text;
BEGIN
  IF auth.uid() IS NULL OR _assessment_id IS NULL THEN RETURN false; END IF;
  SELECT lower(trim(u.email)) INTO v_mine FROM auth.users u WHERE u.id = auth.uid();
  IF v_mine IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.assessments a
    WHERE a.id = _assessment_id AND (a.professional_id IS NOT NULL OR a.clinic_id IS NOT NULL)
      AND a.patient_email IS NOT NULL AND lower(trim(a.patient_email)) = v_mine
  ) THEN RETURN false; END IF;
  PERFORM public.patient_link_mark(auth.uid(), 'assessment_link', NULL);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.verify_patient_link_by_assessment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_patient_link_by_assessment(uuid) TO authenticated, service_role;

-- Proof 2b: the personal assessment link (token stored on the patient record).
CREATE FUNCTION public.verify_patient_link_by_patient_token(_token text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_mine text;
BEGIN
  IF auth.uid() IS NULL OR _token IS NULL OR length(_token) < 16 THEN RETURN false; END IF;
  SELECT lower(trim(u.email)) INTO v_mine FROM auth.users u WHERE u.id = auth.uid();
  IF v_mine IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.patients pt WHERE pt.assessment_token = _token AND lower(trim(pt.email)) = v_mine
  ) THEN RETURN false; END IF;
  PERFORM public.patient_link_mark(auth.uid(), 'assessment_link', NULL);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.verify_patient_link_by_patient_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_patient_link_by_patient_token(text) TO authenticated, service_role;

-- Proof 3: the care team confirms the account (manual assessment / patient added by hand).
CREATE FUNCTION public.patient_link_scope_has_email(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL AND coalesce(trim(_email), '') <> '' AND (
    (_clinic_id IS NOT NULL AND public.is_clinic_member(auth.uid(), _clinic_id) AND (
      EXISTS (SELECT 1 FROM public.patients pt WHERE pt.clinic_id = _clinic_id AND lower(trim(pt.email)) = lower(trim(_email)))
      OR EXISTS (SELECT 1 FROM public.assessments a WHERE a.clinic_id = _clinic_id AND lower(trim(a.patient_email)) = lower(trim(_email)))))
    OR (_clinic_id IS NULL AND EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = _professional_id AND p.user_id = auth.uid()) AND (
      EXISTS (SELECT 1 FROM public.patients pt WHERE pt.clinic_id IS NULL AND pt.professional_id = _professional_id AND lower(trim(pt.email)) = lower(trim(_email)))
      OR EXISTS (SELECT 1 FROM public.assessments a WHERE a.clinic_id IS NULL AND a.professional_id = _professional_id AND lower(trim(a.patient_email)) = lower(trim(_email)))))
  )
$$;
REVOKE ALL ON FUNCTION public.patient_link_scope_has_email(text, uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.get_patient_account_link_status(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_uid uuid;
BEGIN
  IF NOT public.patient_link_scope_has_email(_email, _clinic_id, _professional_id) THEN
    RETURN 'no_account';
  END IF;
  v_uid := public.benefit_account_for_email(_email);
  IF v_uid IS NULL THEN RETURN 'no_account'; END IF;
  IF NOT public.patient_link_enforced()
     OR EXISTS (SELECT 1 FROM public.patient_account_links l WHERE l.user_id = v_uid AND l.email = lower(trim(_email)))
     OR coalesce((SELECT u.raw_app_meta_data -> 'providers' = '["google"]'::jsonb FROM auth.users u WHERE u.id = v_uid), false) THEN
    RETURN 'linked';
  END IF;
  RETURN 'pending';
END $$;
REVOKE ALL ON FUNCTION public.get_patient_account_link_status(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_patient_account_link_status(text, uuid, uuid) TO authenticated, service_role;

CREATE FUNCTION public.confirm_patient_account(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_uid uuid;
BEGIN
  IF NOT public.patient_link_scope_has_email(_email, _clinic_id, _professional_id) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  v_uid := public.benefit_account_for_email(_email);
  IF v_uid IS NULL THEN RETURN 'no_account'; END IF;
  PERFORM public.patient_link_mark(v_uid, 'professional', auth.uid());
  RETURN 'linked';
END $$;
REVOKE ALL ON FUNCTION public.confirm_patient_account(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_patient_account(text, uuid, uuid) TO authenticated, service_role;

-- Accounts waiting for confirmation in the caller's scope (emails the care team already holds).
CREATE FUNCTION public.get_pending_patient_account_links(_clinic_id uuid, _professional_id uuid)
RETURNS TABLE(email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH emails AS (
    SELECT lower(trim(pt.email)) AS email FROM public.patients pt
     WHERE pt.email IS NOT NULL AND ((_clinic_id IS NOT NULL AND pt.clinic_id = _clinic_id)
        OR (_clinic_id IS NULL AND pt.clinic_id IS NULL AND pt.professional_id = _professional_id))
    UNION
    SELECT lower(trim(a.patient_email)) FROM public.assessments a
     WHERE a.patient_email IS NOT NULL AND a.user_id IS NULL AND ((_clinic_id IS NOT NULL AND a.clinic_id = _clinic_id)
        OR (_clinic_id IS NULL AND a.clinic_id IS NULL AND a.professional_id = _professional_id))
  )
  SELECT e.email FROM emails e
  JOIN auth.users u ON lower(trim(u.email)) = e.email
  WHERE public.patient_link_enforced()
    AND auth.uid() IS NOT NULL
    AND ((_clinic_id IS NOT NULL AND public.is_clinic_member(auth.uid(), _clinic_id))
      OR (_clinic_id IS NULL AND EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = _professional_id AND p.user_id = auth.uid())))
    AND NOT EXISTS (SELECT 1 FROM public.patient_account_links l WHERE l.user_id = u.id AND l.email = e.email)
    AND u.raw_app_meta_data -> 'providers' IS DISTINCT FROM '["google"]'::jsonb
$$;
REVOKE ALL ON FUNCTION public.get_pending_patient_account_links(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pending_patient_account_links(uuid, uuid) TO authenticated, service_role;

-- What the signed-in patient sees: verified, pending (records exist for this email) or none.
CREATE FUNCTION public.my_patient_link_status()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH me AS (SELECT u.id, lower(trim(u.email)) AS email, u.raw_app_meta_data -> 'providers' AS providers
              FROM auth.users u WHERE u.id = auth.uid())
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM me) THEN 'none'
    WHEN NOT public.patient_link_enforced() THEN 'verified'
    WHEN EXISTS (SELECT 1 FROM me JOIN public.patient_account_links l ON l.user_id = me.id AND l.email = me.email)
      OR EXISTS (SELECT 1 FROM me WHERE me.providers = '["google"]'::jsonb) THEN 'verified'
    WHEN EXISTS (SELECT 1 FROM me JOIN public.patients pt ON lower(trim(pt.email)) = me.email)
      OR EXISTS (SELECT 1 FROM me JOIN public.assessments a ON lower(trim(a.patient_email)) = me.email
                 WHERE a.user_id IS NULL AND (a.professional_id IS NOT NULL OR a.clinic_id IS NOT NULL)) THEN 'pending'
    ELSE 'none' END
$$;
REVOKE ALL ON FUNCTION public.my_patient_link_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_patient_link_status() TO authenticated, service_role;

-- Accounts that already reach professional-created records keep their access.
INSERT INTO public.patient_account_links(user_id, email, method)
SELECT DISTINCT ON (u.id) u.id, lower(trim(u.email)), 'existing' FROM auth.users u
WHERE u.email IS NOT NULL AND (
  EXISTS (SELECT 1 FROM public.patients pt WHERE lower(trim(pt.email)) = lower(trim(u.email)))
  OR EXISTS (SELECT 1 FROM public.assessments a WHERE a.patient_email IS NOT NULL AND lower(trim(a.patient_email)) = lower(trim(u.email))))
ON CONFLICT (user_id) DO NOTHING;

DROP POLICY "Users can delete their own assessments" ON public.assessments;
CREATE POLICY "Users can delete their own assessments" ON public.assessments FOR DELETE TO authenticated
  USING ((user_id = auth.uid()) OR ((user_id IS NULL) AND (patient_email IS NOT NULL)
    AND (lower(TRIM(BOTH FROM patient_email)) = public.my_patient_link_email())));

-- Existing patient-side rules keep their logic; only the source of the account email changes.
DO $do$
DECLARE r record; d text; n text;
BEGIN
  FOR r IN SELECT p.oid, p.proname FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace AND p.proname = ANY (ARRAY[
             'announcement_recipient_ids','create_conversation_for_clinic_patient','create_conversation_for_patient',
             'create_conversation_with_clinic_staff','delete_all_my_assessments','delete_assessment_secure',
             'delete_my_assessments','get_my_active_exercise_programs','get_my_announcements','get_my_assessments',
             'get_my_care_providers','get_patient_professionals','my_effective_care_endings']) LOOP
    d := pg_get_functiondef(r.oid);
    n := d;
    n := replace(n, $a$SELECT email INTO _user_email FROM auth.users WHERE id=_patient_user_id;$a$, $b$_user_email := public.patient_link_email(_patient_user_id);$b$);
    n := replace(n, $a$SELECT email INTO _patient_email FROM auth.users WHERE id = _patient_user_id;$a$, $b$_patient_email := public.patient_link_email(_patient_user_id);$b$);
    n := replace(n, $a$NULLIF(auth.jwt() ->> 'email', '')$a$, $b$public.patient_link_email(auth.uid())$b$);
    n := replace(n, $a$SELECT lower(trim(u.email)) INTO caller_email FROM auth.users u WHERE u.id = auth.uid();$a$, $b$caller_email := lower(trim(public.patient_link_email(auth.uid())));$b$);
    n := replace(n, $a$(SELECT email FROM auth.users WHERE id = auth.uid())$a$, $b$public.patient_link_email(auth.uid())$b$);
    n := replace(n, $a$SELECT id, lower(email) AS email FROM auth.users WHERE id = auth.uid()$a$, $b$SELECT u.id, lower(public.patient_link_email(u.id)) AS email FROM auth.users u WHERE u.id = auth.uid()$b$);
    n := replace(n, $a$SELECT email FROM auth.users WHERE id = _user_id$a$, $b$SELECT public.patient_link_email(_user_id) AS email$b$);
    n := replace(n, $a$JOIN auth.users u ON lower(u.email) = e.email$a$, $b$JOIN auth.users u ON lower(u.email) = e.email AND public.patient_link_email(u.id) IS NOT NULL$b$);
    IF n = d OR n ~ 'auth\.jwt|FROM auth\.users WHERE id\s*=' THEN
      RAISE EXCEPTION 'patient link rewrite incomplete for %', r.proname;
    END IF;
    EXECUTE n;
  END LOOP;
END $do$;