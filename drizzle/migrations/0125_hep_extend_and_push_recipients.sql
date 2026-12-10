-- Extend the validity of a home exercise program (also when already expired).
CREATE OR REPLACE FUNCTION public.extend_hep_program(_program_id uuid, _days integer DEFAULT 90)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  ep public.exercise_programs;
  v_days integer := LEAST(GREATEST(COALESCE(_days, 90), 7), 365);
  v_until timestamptz;
BEGIN
  SELECT * INTO ep FROM public.exercise_programs WHERE id = _program_id;
  IF NOT FOUND OR NOT public.can_manage_hep(ep.professional_id, ep.clinic_id) THEN
    RAISE EXCEPTION 'not allowed to extend this program' USING ERRCODE = '42501';
  END IF;
  -- Counted from today, never shortening a longer validity already in place.
  v_until := GREATEST(ep.expires_at, now() + make_interval(days => v_days));
  UPDATE public.exercise_programs SET expires_at = v_until WHERE id = _program_id;
  -- Short addresses already sent to the patient follow the program.
  UPDATE public.short_links SET expires_at = v_until
   WHERE target_url LIKE '%/hep/' || ep.token AND expires_at < v_until;
  RETURN v_until;
END $$;
REVOKE ALL ON FUNCTION public.extend_hep_program(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.extend_hep_program(uuid, integer) TO authenticated, service_role;

-- Accounts that should be told about a new program: resolved from the patient record, never from the request.
CREATE OR REPLACE FUNCTION public.hep_push_recipients(_program_id uuid)
RETURNS TABLE(user_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH target AS (
    SELECT lower(trim(COALESCE(NULLIF(trim(pt.email), ''), NULLIF(trim(a.patient_email), '')))) AS email
    FROM public.exercise_programs ep
    LEFT JOIN public.patients pt ON pt.id = ep.patient_id
    LEFT JOIN public.assessments a ON a.id = ep.assessment_id
    WHERE ep.id = _program_id
  )
  SELECT u.id FROM target t JOIN auth.users u ON lower(trim(u.email)) = t.email
  WHERE t.email IS NOT NULL AND t.email LIKE '%@%' AND public.patient_link_email(u.id) IS NOT NULL
$$;
REVOKE ALL ON FUNCTION public.hep_push_recipients(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hep_push_recipients(uuid) TO service_role;