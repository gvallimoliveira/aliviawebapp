-- 1. Admin identity bound to the account id, not to an email claim
ALTER TABLE public.vip_users ADD COLUMN IF NOT EXISTS user_id uuid;
UPDATE public.vip_users v SET user_id = u.id FROM auth.users u WHERE lower(u.email) = lower(v.email) AND v.user_id IS NULL;
CREATE INDEX IF NOT EXISTS vip_users_user_id_idx ON public.vip_users (user_id);

CREATE OR REPLACE FUNCTION public.bind_vip_user_id()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.email IS DISTINCT FROM OLD.email THEN
    NEW.user_id := (SELECT u.id FROM auth.users u WHERE lower(u.email) = lower(NEW.email) ORDER BY u.created_at LIMIT 1);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.bind_vip_user_id() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS bind_vip_user_id ON public.vip_users;
CREATE TRIGGER bind_vip_user_id BEFORE INSERT OR UPDATE ON public.vip_users
  FOR EACH ROW EXECUTE FUNCTION public.bind_vip_user_id();

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _user_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.vip_users v WHERE v.user_id = _user_id)
$$;

CREATE OR REPLACE FUNCTION public.is_studio_vip()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_admin(auth.uid())
$$;

DROP POLICY IF EXISTS "Users can check own VIP status" ON public.vip_users;
CREATE POLICY "Users can check own VIP status" ON public.vip_users
  FOR SELECT TO authenticated USING (user_id = auth.uid());

-- 2. Lookup helpers answer only about the caller (server-side callers unaffected)
CREATE OR REPLACE FUNCTION public.get_clinic_role(_user_id uuid, _clinic_id uuid)
RETURNS clinic_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT role FROM public.clinic_members
  WHERE user_id = _user_id AND clinic_id = _clinic_id AND status = 'active'
    AND (
      _user_id = auth.uid()
      OR coalesce(auth.role(), '') NOT IN ('authenticated', 'anon')
      OR EXISTS (SELECT 1 FROM public.clinic_members me
                 WHERE me.user_id = auth.uid() AND me.clinic_id = _clinic_id AND me.status = 'active')
    )
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.can_view_clinic_appointment(_user_id uuid, _clinic_id uuid, _professional_id uuid, _service_type text, _service_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT (_user_id = auth.uid() OR coalesce(auth.role(), '') NOT IN ('authenticated', 'anon'))
  AND EXISTS (
    SELECT 1 FROM public.clinic_members m
    WHERE m.user_id = _user_id AND m.clinic_id = _clinic_id AND m.status = 'active'
      AND (
        m.role IN ('owner','admin','secretary')
        OR m.agenda_scope = 'clinic'
        OR (_professional_id IS NOT NULL AND EXISTS (
              SELECT 1 FROM public.professionals p
              WHERE p.id = _professional_id AND p.user_id = _user_id))
        OR (m.agenda_scope = 'services'
            AND COALESCE(_service_type, '') <> 'compromisso'
            AND (CASE WHEN _service_type = 'personalizado' AND _service_id IS NOT NULL
                      THEN 'svc:' || _service_id::text
                      ELSE COALESCE(NULLIF(_service_type, ''), 'fisioterapia') END) = ANY (m.agenda_services))
      )
  )
$$;

DO $$
DECLARE d text; marker text := 'WHERE p.active = true;';
BEGIN
  d := pg_get_functiondef('public.get_patient_professionals(uuid)'::regprocedure);
  IF position('_user_id = auth.uid()' in d) = 0 THEN
    IF position(marker in d) = 0 THEN RAISE EXCEPTION 'get_patient_professionals: marker not found'; END IF;
    d := replace(d, marker, 'WHERE p.active = true AND (_user_id = auth.uid() OR coalesce(auth.role(), '''') NOT IN (''authenticated'', ''anon''));');
    EXECUTE d;
  END IF;
END $$;

-- 3. Saved assessment progress: only the device that saved last may clear it
DROP FUNCTION IF EXISTS public.clear_assessment_progress(text);
CREATE FUNCTION public.clear_assessment_progress(_scope_key text, _device_id text DEFAULT NULL)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  DELETE FROM public.assessment_progress
  WHERE scope_key = _scope_key AND _device_id IS NOT NULL AND device_id = _device_id;
$$;
REVOKE ALL ON FUNCTION public.clear_assessment_progress(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clear_assessment_progress(text, text) TO anon, authenticated, service_role;

-- 4. Team pay: a non-owner admin cannot change their own compensation
DROP POLICY IF EXISTS "finance managers manage compensation" ON public.clinic_compensation;
CREATE POLICY "finance managers read compensation" ON public.clinic_compensation
  FOR SELECT TO authenticated USING (public.is_clinic_finance_manager(auth.uid(), clinic_id));
CREATE POLICY "finance managers insert compensation" ON public.clinic_compensation
  FOR INSERT TO authenticated WITH CHECK (
    public.is_clinic_finance_manager(auth.uid(), clinic_id)
    AND (public.get_clinic_role(auth.uid(), clinic_id) = 'owner'
         OR NOT EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid())));
CREATE POLICY "finance managers update compensation" ON public.clinic_compensation
  FOR UPDATE TO authenticated USING (
    public.is_clinic_finance_manager(auth.uid(), clinic_id)
    AND (public.get_clinic_role(auth.uid(), clinic_id) = 'owner'
         OR NOT EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid())))
  WITH CHECK (
    public.is_clinic_finance_manager(auth.uid(), clinic_id)
    AND (public.get_clinic_role(auth.uid(), clinic_id) = 'owner'
         OR NOT EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid())));
CREATE POLICY "finance managers delete compensation" ON public.clinic_compensation
  FOR DELETE TO authenticated USING (
    public.is_clinic_finance_manager(auth.uid(), clinic_id)
    AND (public.get_clinic_role(auth.uid(), clinic_id) = 'owner'
         OR NOT EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid())));

-- 5. Short links may only point inside the app
CREATE OR REPLACE FUNCTION public.guard_short_link_target()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.target_url IS NOT NULL
     AND NEW.target_url !~ '^https://(www\.)?aliviawebapp\.com\.br(/|\?|#|$)'
     AND NEW.target_url !~ '^https://aliviawebapp\.lovable\.app(/|\?|#|$)'
     AND NEW.target_url !~ '^https://[a-z0-9-]+--9a266497-f7cd-4496-81f6-84dc1ea4edfb\.lovable\.app(/|\?|#|$)' THEN
    RAISE EXCEPTION 'short link target must be an Aliv.iA address' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_short_link_target ON public.short_links;
CREATE TRIGGER guard_short_link_target BEFORE INSERT OR UPDATE ON public.short_links
  FOR EACH ROW EXECUTE FUNCTION public.guard_short_link_target();

-- 6. One staff alert per feedback answer
ALTER TABLE public.clinic_feedback_surveys ADD COLUMN IF NOT EXISTS notified_at timestamptz;