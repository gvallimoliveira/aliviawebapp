CREATE OR REPLACE FUNCTION public.get_my_steps_phases()
RETURNS TABLE(kind text, provider_id uuid, phase_name text, phase_position integer, total_phases integer, discharged boolean, marked_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  WITH me AS (
    SELECT u.id, lower(public.patient_link_email(u.id)) AS email
    FROM auth.users u WHERE u.id = auth.uid()
  ),
  mine AS (
    SELECT pt.id AS patient_id,
           CASE WHEN pt.clinic_id IS NOT NULL THEN 'clinic' ELSE 'professional' END AS kind,
           COALESCE(pt.clinic_id, pt.professional_id) AS provider_id
    FROM public.patients pt
    JOIN me ON me.email IS NOT NULL AND pt.email IS NOT NULL AND lower(trim(pt.email)) = me.email
  ),
  latest AS (
    SELECT DISTINCT ON (m.kind, m.provider_id)
           m.kind, m.provider_id, pp.id AS plan_id, pp.status, pp.updated_at
    FROM mine m
    JOIN public.periodization_plans pp ON pp.patient_id = m.patient_id
    WHERE m.provider_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.my_effective_care_endings() e
        WHERE e.kind = m.kind AND e.provider_id = m.provider_id
      )
    ORDER BY m.kind, m.provider_id, pp.created_at DESC
  )
  SELECT l.kind,
         l.provider_id,
         CASE WHEN l.status = 'completed' THEN NULL ELSE cur.name END,
         CASE WHEN l.status = 'completed' THEN NULL ELSE cur.pos END,
         tot.total,
         l.status = 'completed',
         CASE WHEN l.status = 'completed' THEN l.updated_at ELSE cur.marked_current_at END
  FROM latest l
  LEFT JOIN LATERAL (
    SELECT pc.name, pc.marked_current_at,
           (SELECT count(*)::int FROM public.periodization_cycles c2
             WHERE c2.plan_id = l.plan_id AND c2.level = 'macro' AND c2.sort_order <= pc.sort_order) AS pos
    FROM public.periodization_cycles pc
    WHERE pc.plan_id = l.plan_id AND pc.level = 'macro' AND pc.is_current = true
    ORDER BY pc.sort_order LIMIT 1
  ) cur ON true
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS total FROM public.periodization_cycles c3
    WHERE c3.plan_id = l.plan_id AND c3.level = 'macro'
  ) tot ON true
  WHERE l.status = 'completed' OR cur.name IS NOT NULL;
$fn$;

REVOKE ALL ON FUNCTION public.get_my_steps_phases() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_steps_phases() TO authenticated, service_role;