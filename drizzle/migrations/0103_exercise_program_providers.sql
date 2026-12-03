CREATE OR REPLACE FUNCTION public.get_my_exercise_program_providers()
RETURNS TABLE(program_id uuid, kind text, provider_id uuid, provider_name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT g.program_id,
    CASE WHEN c.id IS NOT NULL THEN 'clinic' ELSE 'professional' END,
    COALESCE(c.id, ep.professional_id),
    COALESCE(c.name, g.professional_name)
  FROM public.get_my_active_exercise_programs() g
  JOIN public.exercise_programs ep ON ep.id = g.program_id
  LEFT JOIN public.clinics c ON c.id = ep.clinic_id
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_exercise_program_providers() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_exercise_program_providers() TO authenticated, service_role;