ALTER TABLE public.patient_account_links DROP CONSTRAINT patient_account_links_method_check;
ALTER TABLE public.patient_account_links ADD CONSTRAINT patient_account_links_method_check
  CHECK (method IN ('existing','hep_link','assessment_link','professional','email'));

-- Plan A: the account opens a link sent to its own e-mail (same mechanism as password recovery).
CREATE TABLE public.patient_link_email_requests (
  user_id uuid PRIMARY KEY,
  email text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.patient_link_email_requests TO service_role;
ALTER TABLE public.patient_link_email_requests ENABLE ROW LEVEL SECURITY;

-- Care team vouches for an e-mail before the account exists (patient in front of them); short window.
CREATE TABLE public.patient_link_preauthorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  clinic_id uuid,
  professional_id uuid,
  authorized_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX patient_link_preauthorizations_email_idx ON public.patient_link_preauthorizations (email);
GRANT ALL ON public.patient_link_preauthorizations TO service_role;
ALTER TABLE public.patient_link_preauthorizations ENABLE ROW LEVEL SECURITY;

-- Single definition of "this account proved it belongs to the patient".
CREATE FUNCTION public.patient_link_proven(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _user_id AND u.email IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.patient_account_links l WHERE l.user_id = u.id AND l.email = lower(trim(u.email)))
    OR (u.raw_app_meta_data -> 'providers' = '["google"]'::jsonb AND EXISTS (
      SELECT 1 FROM auth.identities i WHERE i.user_id = u.id AND i.provider = 'google'
        AND lower(trim(i.identity_data ->> 'email')) = lower(trim(u.email))))
    OR EXISTS (SELECT 1 FROM public.patient_link_preauthorizations p
      WHERE p.email = lower(trim(u.email)) AND p.revoked_at IS NULL
        AND u.created_at >= p.created_at AND u.created_at <= p.expires_at)))
$$;
REVOKE ALL ON FUNCTION public.patient_link_proven(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.patient_link_email(_user_id uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT lower(trim(u.email)) FROM auth.users u
  WHERE u.id = _user_id AND u.email IS NOT NULL
    AND (NOT public.patient_link_enforced() OR public.patient_link_proven(u.id))
$$;

CREATE OR REPLACE FUNCTION public.my_patient_link_status()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH me AS (SELECT u.id, lower(trim(u.email)) AS email FROM auth.users u WHERE u.id = auth.uid())
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM me) THEN 'none'
    WHEN NOT public.patient_link_enforced() THEN 'verified'
    WHEN public.patient_link_proven(auth.uid()) THEN 'verified'
    WHEN EXISTS (SELECT 1 FROM me JOIN public.patients pt ON lower(trim(pt.email)) = me.email)
      OR EXISTS (SELECT 1 FROM me JOIN public.assessments a ON lower(trim(a.patient_email)) = me.email
                 WHERE a.user_id IS NULL AND (a.professional_id IS NOT NULL OR a.clinic_id IS NOT NULL)) THEN 'pending'
    ELSE 'none' END
$$;

CREATE OR REPLACE FUNCTION public.get_patient_account_link_status(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_uid uuid;
BEGIN
  IF NOT public.patient_link_scope_has_email(_email, _clinic_id, _professional_id) THEN
    RETURN 'no_account';
  END IF;
  v_uid := public.benefit_account_for_email(_email);
  IF v_uid IS NULL THEN RETURN 'no_account'; END IF;
  IF NOT public.patient_link_enforced() OR public.patient_link_proven(v_uid) THEN
    RETURN 'linked';
  END IF;
  RETURN 'pending';
END $$;

CREATE OR REPLACE FUNCTION public.get_pending_patient_account_links(_clinic_id uuid, _professional_id uuid)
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
    AND NOT public.patient_link_proven(u.id)
$$;

CREATE FUNCTION public.patient_link_scope_staff(_clinic_id uuid, _professional_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL AND (
    (_clinic_id IS NOT NULL AND public.is_clinic_member(auth.uid(), _clinic_id))
    OR (_clinic_id IS NULL AND EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = _professional_id AND p.user_id = auth.uid())))
$$;
REVOKE ALL ON FUNCTION public.patient_link_scope_staff(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- What the registration form shows for one e-mail. 'new' = not saved in this scope yet (nothing is
-- revealed about accounts for e-mails the care team does not hold).
CREATE FUNCTION public.get_patient_account_access(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text := lower(trim(coalesce(_email, ''))); v_uid uuid; v_until timestamptz;
BEGIN
  IF NOT public.patient_link_scope_staff(_clinic_id, _professional_id) OR NOT public.patient_link_enforced() THEN
    RETURN jsonb_build_object('enforced', false, 'status', 'new');
  END IF;
  IF v_email = '' OR NOT public.patient_link_scope_has_email(v_email, _clinic_id, _professional_id) THEN
    RETURN jsonb_build_object('enforced', true, 'status', 'new');
  END IF;
  v_uid := public.benefit_account_for_email(v_email);
  IF v_uid IS NOT NULL THEN
    RETURN jsonb_build_object('enforced', true, 'status',
      CASE WHEN public.patient_link_proven(v_uid) THEN 'linked' ELSE 'pending' END);
  END IF;
  SELECT max(p.expires_at) INTO v_until FROM public.patient_link_preauthorizations p
   WHERE p.email = v_email AND p.revoked_at IS NULL AND p.expires_at > now()
     AND p.clinic_id IS NOT DISTINCT FROM _clinic_id
     AND (_clinic_id IS NOT NULL OR p.professional_id = _professional_id);
  IF v_until IS NOT NULL THEN
    RETURN jsonb_build_object('enforced', true, 'status', 'authorized', 'until', v_until);
  END IF;
  RETURN jsonb_build_object('enforced', true, 'status', 'no_account');
END $$;
REVOKE ALL ON FUNCTION public.get_patient_account_access(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_patient_account_access(text, uuid, uuid) TO authenticated, service_role;

-- Release before the account exists. An existing account is never linked here: that needs the
-- explicit confirmation (confirm_patient_account).
CREATE FUNCTION public.authorize_patient_account(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text := lower(trim(coalesce(_email, '')));
BEGIN
  IF NOT public.patient_link_scope_has_email(v_email, _clinic_id, _professional_id) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF public.benefit_account_for_email(v_email) IS NOT NULL THEN RETURN 'account_exists'; END IF;
  UPDATE public.patient_link_preauthorizations p SET revoked_at = now()
   WHERE p.email = v_email AND p.revoked_at IS NULL
     AND p.clinic_id IS NOT DISTINCT FROM _clinic_id
     AND (_clinic_id IS NOT NULL OR p.professional_id = _professional_id);
  INSERT INTO public.patient_link_preauthorizations(email, clinic_id, professional_id, authorized_by, expires_at)
  VALUES (v_email, _clinic_id, CASE WHEN _clinic_id IS NULL THEN _professional_id END, auth.uid(), now() + interval '7 days');
  RETURN 'authorized';
END $$;
REVOKE ALL ON FUNCTION public.authorize_patient_account(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.authorize_patient_account(text, uuid, uuid) TO authenticated, service_role;

CREATE FUNCTION public.revoke_patient_account_authorization(_email text, _clinic_id uuid, _professional_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text := lower(trim(coalesce(_email, '')));
BEGIN
  IF NOT public.patient_link_scope_has_email(v_email, _clinic_id, _professional_id) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF public.benefit_account_for_email(v_email) IS NOT NULL THEN RETURN false; END IF;
  UPDATE public.patient_link_preauthorizations p SET revoked_at = now()
   WHERE p.email = v_email AND p.revoked_at IS NULL
     AND p.clinic_id IS NOT DISTINCT FROM _clinic_id
     AND (_clinic_id IS NOT NULL OR p.professional_id = _professional_id);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.revoke_patient_account_authorization(text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_patient_account_authorization(text, uuid, uuid) TO authenticated, service_role;

-- E-mail confirmation, step 1: remember which e-mail asked and when. Only a pending account asks.
CREATE FUNCTION public.request_patient_link_email()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_status text; v_email text;
BEGIN
  IF auth.uid() IS NULL THEN RETURN 'none'; END IF;
  v_status := public.my_patient_link_status();
  IF v_status <> 'pending' THEN RETURN v_status; END IF;
  SELECT lower(trim(u.email)) INTO v_email FROM auth.users u WHERE u.id = auth.uid();
  INSERT INTO public.patient_link_email_requests AS r (user_id, email) VALUES (auth.uid(), v_email)
  ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, requested_at = now()
  WHERE r.email <> EXCLUDED.email;
  RETURN 'pending';
END $$;
REVOKE ALL ON FUNCTION public.request_patient_link_email() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_patient_link_email() TO authenticated, service_role;

-- Step 2: the session must come from a link opened in the mailbox AFTER the request for the same
-- e-mail (an e-mail changed afterwards restarts the request, so an older sign-in never counts).
CREATE FUNCTION public.verify_patient_link_by_email()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_at timestamptz; v_amr jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT r.requested_at INTO v_at FROM public.patient_link_email_requests r
  JOIN auth.users u ON u.id = r.user_id AND lower(trim(u.email)) = r.email
  WHERE r.user_id = auth.uid();
  IF v_at IS NULL THEN RETURN false; END IF;
  v_amr := auth.jwt() -> 'amr';
  IF v_amr IS NULL OR jsonb_typeof(v_amr) <> 'array' THEN RETURN false; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_amr) e
    WHERE e ->> 'method' IN ('otp','magiclink','recovery') AND (e ->> 'timestamp') ~ '^[0-9]+$'
      AND to_timestamp((e ->> 'timestamp')::bigint) >= date_trunc('second', v_at)
  ) THEN RETURN false; END IF;
  PERFORM public.patient_link_mark(auth.uid(), 'email', NULL);
  DELETE FROM public.patient_link_email_requests WHERE user_id = auth.uid();
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.verify_patient_link_by_email() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_patient_link_by_email() TO authenticated, service_role;

-- Admin switch. Off = the app behaves as it always did. The first arming keeps everyone who
-- already reached professional-created records.
CREATE FUNCTION public.admin_patient_link_overview()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;
  RETURN jsonb_build_object(
    'enforced', public.patient_link_enforced(),
    'armed_before', EXISTS (SELECT 1 FROM public.app_config c WHERE c.key = 'patient_link_armed_at'),
    'waiting', (SELECT count(*) FROM auth.users u WHERE u.email IS NOT NULL AND NOT public.patient_link_proven(u.id) AND (
        EXISTS (SELECT 1 FROM public.patients pt WHERE lower(trim(pt.email)) = lower(trim(u.email)))
        OR EXISTS (SELECT 1 FROM public.assessments a WHERE a.user_id IS NULL AND (a.professional_id IS NOT NULL OR a.clinic_id IS NOT NULL)
                    AND a.patient_email IS NOT NULL AND lower(trim(a.patient_email)) = lower(trim(u.email))))),
    'released', (SELECT count(*) FROM public.patient_link_preauthorizations p WHERE p.revoked_at IS NULL AND p.expires_at > now()));
END $$;
REVOKE ALL ON FUNCTION public.admin_patient_link_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_patient_link_overview() TO authenticated, service_role;

CREATE FUNCTION public.admin_set_patient_link_enforced(_on boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501'; END IF;
  IF coalesce(_on, false) AND NOT EXISTS (SELECT 1 FROM public.app_config c WHERE c.key = 'patient_link_armed_at') THEN
    INSERT INTO public.patient_account_links(user_id, email, method)
    SELECT DISTINCT ON (u.id) u.id, lower(trim(u.email)), 'existing' FROM auth.users u
    WHERE u.email IS NOT NULL AND (
      EXISTS (SELECT 1 FROM public.patients pt WHERE lower(trim(pt.email)) = lower(trim(u.email)))
      OR EXISTS (SELECT 1 FROM public.assessments a WHERE a.patient_email IS NOT NULL AND lower(trim(a.patient_email)) = lower(trim(u.email))))
    ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.app_config(key, value) VALUES ('patient_link_armed_at', to_jsonb(now()));
  END IF;
  INSERT INTO public.app_config(key, value) VALUES ('patient_link_enforced', to_jsonb(coalesce(_on, false)))
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
  RETURN public.admin_patient_link_overview();
END $$;
REVOKE ALL ON FUNCTION public.admin_set_patient_link_enforced(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_patient_link_enforced(boolean) TO authenticated, service_role;