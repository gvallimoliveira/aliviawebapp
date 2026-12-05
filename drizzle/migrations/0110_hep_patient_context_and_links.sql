CREATE OR REPLACE FUNCTION public.get_my_exercise_program_links()
RETURNS TABLE(program_id uuid, token text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT g.program_id, ep.token
  FROM public.get_my_active_exercise_programs() g
  JOIN public.exercise_programs ep ON ep.id = g.program_id
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_exercise_program_links() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_exercise_program_links() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_hep_patient_context(_token text)
RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  ep public.exercise_programs;
  v_clinic uuid;
  v_email text;
  v_ids uuid[];
  v_patient uuid;
  v_enabled boolean := false;
  v_checkin text;
BEGIN
  IF _token IS NULL OR length(_token) < 16 THEN RETURN NULL; END IF;
  SELECT * INTO ep FROM public.exercise_programs WHERE token = _token AND expires_at > now() LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;
  v_clinic := ep.clinic_id;

  IF ep.assessment_id IS NOT NULL THEN
    -- The linked assessment owns the identity; a shared name never overrides it.
    SELECT lower(trim(COALESCE(NULLIF(trim(a.patient_email), ''), u.email))), COALESCE(ep.clinic_id, a.clinic_id)
      INTO v_email, v_clinic
    FROM public.assessments a LEFT JOIN auth.users u ON u.id = a.user_id
    WHERE a.id = ep.assessment_id;
    IF v_email IS NOT NULL THEN
      SELECT array_agg(pt.id) INTO v_ids FROM public.patients pt
      WHERE pt.email IS NOT NULL AND lower(trim(pt.email)) = v_email
        AND pt.clinic_id IS NOT DISTINCT FROM v_clinic
        AND (v_clinic IS NOT NULL OR pt.professional_id = ep.professional_id);
    END IF;
  ELSE
    -- No assessment: same solo/clinic scope and one single record with that name, never a namesake.
    SELECT array_agg(pt.id) INTO v_ids FROM public.patients pt
    WHERE lower(trim(pt.full_name)) = lower(trim(ep.patient_name))
      AND pt.clinic_id IS NOT DISTINCT FROM v_clinic
      AND (v_clinic IS NOT NULL OR pt.professional_id = ep.professional_id);
    IF COALESCE(array_length(v_ids, 1), 0) = 1 THEN
      SELECT NULLIF(lower(trim(pt.email)), '') INTO v_email FROM public.patients pt WHERE pt.id = v_ids[1];
    END IF;
  END IF;

  IF COALESCE(array_length(v_ids, 1), 0) = 1 THEN
    v_patient := v_ids[1];
    SELECT COALESCE(pt.load_monitoring_enabled, false) INTO v_enabled FROM public.patients pt WHERE pt.id = v_patient;
    SELECT l.token INTO v_checkin FROM public.periodization_links l
    WHERE l.patient_id = v_patient AND l.audience = 'patient' AND l.active
    ORDER BY l.created_at LIMIT 1;
    IF v_checkin IS NULL AND v_enabled THEN
      v_checkin := gen_random_uuid()::text;
      INSERT INTO public.periodization_links (patient_id, plan_id, audience, token, active)
      VALUES (v_patient, NULL, 'patient', v_checkin, true);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'email', v_email,
    'has_account', v_email IS NOT NULL AND EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = v_email),
    'checkin_token', v_checkin
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_hep_patient_context(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_hep_patient_context(text) TO anon, authenticated, service_role;