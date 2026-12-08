-- The patient dashboard lists linked assessments through get_my_assessments, but opening one read the
-- table directly, where only user_id = auth.uid() is visible. Same rule as the list, for a single id.
CREATE FUNCTION public.get_my_assessment(_assessment_id uuid)
RETURNS SETOF public.assessments
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH me AS (
    SELECT auth.uid() AS uid,
           public.patient_link_email(auth.uid()) AS email
  )
  SELECT a.*
  FROM public.assessments a, me
  WHERE a.id = _assessment_id
    AND me.uid IS NOT NULL
    AND (
      a.user_id = me.uid
      OR (
        a.user_id IS NULL
        AND a.patient_email IS NOT NULL
        AND me.email IS NOT NULL
        AND LOWER(TRIM(a.patient_email)) = LOWER(TRIM(me.email))
      )
    )
$$;
REVOKE ALL ON FUNCTION public.get_my_assessment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_assessment(uuid) TO authenticated, service_role;