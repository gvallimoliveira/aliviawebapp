-- A patient downloading a released solo assessment prints the same issuer the professional prints.
-- Access is exactly get_my_assessment's (own record or released care-team record); the signature path is never returned.
CREATE OR REPLACE FUNCTION public.get_assessment_report_issuer(_assessment_id uuid)
RETURNS TABLE(full_name text, crefito text, city text, logo_url text, is_student boolean, active_profile_mode text, student_institution text, student_period text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT p.full_name, p.crefito, p.city, p.logo_url, p.is_student, p.active_profile_mode, p.student_institution, p.student_period
  FROM public.get_my_assessment(_assessment_id) a
  JOIN public.professionals p ON p.id = a.professional_id
  WHERE a.clinic_id IS NULL
  LIMIT 1
$fn$;

REVOKE ALL ON FUNCTION public.get_assessment_report_issuer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_assessment_report_issuer(uuid) TO authenticated, service_role;