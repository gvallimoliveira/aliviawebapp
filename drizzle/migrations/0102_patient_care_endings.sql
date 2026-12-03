CREATE TABLE public.patient_care_endings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('clinic','professional')),
  provider_id uuid NOT NULL,
  ended_by text NOT NULL DEFAULT 'patient' CHECK (ended_by IN ('patient','professional')),
  ended_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, provider_id)
);
CREATE INDEX patient_care_endings_provider_idx ON public.patient_care_endings (kind, provider_id);

GRANT SELECT ON public.patient_care_endings TO authenticated;
GRANT ALL ON public.patient_care_endings TO service_role;
ALTER TABLE public.patient_care_endings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Patients read their own care endings" ON public.patient_care_endings
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Endings still in force for the caller: a newer assessment or exercise program from the same provider reactivates the link.
CREATE OR REPLACE FUNCTION public.my_effective_care_endings()
RETURNS TABLE(kind text, provider_id uuid, ended_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  WITH me AS (SELECT id, lower(email) AS email FROM auth.users WHERE id = auth.uid())
  SELECT e.kind, e.provider_id, e.ended_at
  FROM public.patient_care_endings e JOIN me ON me.id = e.user_id
  WHERE NOT EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.created_at > e.ended_at
        AND (a.user_id = me.id OR lower(trim(a.patient_email)) = me.email)
        AND ((e.kind = 'clinic' AND a.clinic_id = e.provider_id)
          OR (e.kind = 'professional' AND a.clinic_id IS NULL AND a.professional_id = e.provider_id))
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.exercise_programs ep
      WHERE ep.created_at > e.ended_at
        AND ((e.kind = 'clinic' AND ep.clinic_id = e.provider_id)
          OR (e.kind = 'professional' AND ep.clinic_id IS NULL AND ep.professional_id = e.provider_id))
        AND (
          EXISTS (SELECT 1 FROM public.assessments a2 WHERE a2.id = ep.assessment_id
                  AND (a2.user_id = me.id OR lower(trim(a2.patient_email)) = me.email))
          OR (ep.assessment_id IS NULL AND EXISTS (
                SELECT 1 FROM public.patients pt
                WHERE pt.email IS NOT NULL AND lower(trim(pt.email)) = me.email
                  AND pt.professional_id = ep.professional_id
                  AND pt.clinic_id IS NOT DISTINCT FROM ep.clinic_id
                  AND lower(trim(pt.full_name)) = lower(trim(ep.patient_name))))
        )
    )
$$;
REVOKE EXECUTE ON FUNCTION public.my_effective_care_endings() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_effective_care_endings() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_care_providers()
 RETURNS TABLE(kind text, provider_id uuid, name text, logo_url text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH me AS (SELECT id, lower(email) AS email FROM auth.users WHERE id = auth.uid()),
  ended AS (SELECT x.kind, x.provider_id FROM public.my_effective_care_endings() x),
  clin AS (
    SELECT pt.clinic_id AS cid FROM public.patients pt, me
      WHERE pt.clinic_id IS NOT NULL AND pt.email IS NOT NULL AND lower(trim(pt.email)) = me.email
    UNION SELECT a.clinic_id FROM public.assessments a, me
      WHERE a.clinic_id IS NOT NULL AND (a.user_id = me.id OR lower(trim(a.patient_email)) = me.email)
  ),
  pro AS (
    SELECT pt.professional_id AS pid FROM public.patients pt, me
      WHERE pt.clinic_id IS NULL AND pt.professional_id IS NOT NULL AND pt.email IS NOT NULL AND lower(trim(pt.email)) = me.email
    UNION SELECT a.professional_id FROM public.assessments a, me
      WHERE a.clinic_id IS NULL AND a.professional_id IS NOT NULL AND (a.user_id = me.id OR lower(trim(a.patient_email)) = me.email)
  )
  SELECT 'clinic'::text, c.id, c.name, c.logo_url FROM public.clinics c JOIN clin ON clin.cid = c.id
    WHERE NOT EXISTS (SELECT 1 FROM ended WHERE ended.kind = 'clinic' AND ended.provider_id = c.id)
  UNION ALL
  SELECT 'professional'::text, p.id, p.full_name, p.logo_url FROM public.professionals p JOIN pro ON pro.pid = p.id
    WHERE p.active = true
      AND NOT EXISTS (SELECT 1 FROM ended WHERE ended.kind = 'professional' AND ended.provider_id = p.id)
$function$;

CREATE OR REPLACE FUNCTION public.get_my_active_exercise_programs()
 RETURNS TABLE(program_id uuid, professional_id uuid, professional_name text, patient_name text, notes text, expires_at timestamp with time zone, created_at timestamp with time zone, assessment_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH me AS (
    SELECT auth.uid() AS uid, (SELECT email FROM auth.users WHERE id = auth.uid()) AS email
  ),
  ended AS (SELECT x.kind, x.provider_id FROM public.my_effective_care_endings() x),
  my_assessments AS (
    SELECT a.id FROM public.assessments a, me
    WHERE me.uid IS NOT NULL AND (a.user_id = me.uid OR (a.patient_email IS NOT NULL AND me.email IS NOT NULL AND LOWER(a.patient_email) = LOWER(me.email)))
  ),
  my_patient_records AS (
    SELECT pt.id, pt.full_name, pt.professional_id, pt.clinic_id FROM public.patients pt, me
    WHERE me.uid IS NOT NULL AND me.email IS NOT NULL AND pt.email IS NOT NULL AND LOWER(pt.email) = LOWER(me.email)
  )
  SELECT ep.id, ep.professional_id, pr.full_name, ep.patient_name, ep.notes, ep.expires_at, ep.created_at, ep.assessment_id
  FROM public.exercise_programs ep
  LEFT JOIN public.professionals pr ON pr.id = ep.professional_id
  WHERE auth.uid() IS NOT NULL AND ep.expires_at > now()
    AND NOT EXISTS (
      SELECT 1 FROM ended
      WHERE (ended.kind = 'clinic' AND ep.clinic_id = ended.provider_id)
         OR (ended.kind = 'professional' AND ep.clinic_id IS NULL AND ep.professional_id = ended.provider_id)
    )
    AND (
      ep.assessment_id IN (SELECT id FROM my_assessments)
      OR EXISTS (
        SELECT 1 FROM my_patient_records mpr
        WHERE mpr.professional_id = ep.professional_id
          AND mpr.clinic_id IS NOT DISTINCT FROM ep.clinic_id
          AND LOWER(TRIM(mpr.full_name)) = LOWER(TRIM(ep.patient_name))
          AND (ep.assessment_id IS NULL OR ep.assessment_id IN (SELECT id FROM my_assessments))
      )
    );
$function$;

CREATE OR REPLACE FUNCTION public.end_my_care_provider(_kind text, _provider_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.get_my_care_providers() g WHERE g.kind = _kind AND g.provider_id = _provider_id) THEN
    RAISE EXCEPTION 'care link not found';
  END IF;
  INSERT INTO public.patient_care_endings (user_id, kind, provider_id, ended_by, ended_at)
  VALUES (auth.uid(), _kind, _provider_id, 'patient', now())
  ON CONFLICT (user_id, kind, provider_id) DO UPDATE SET ended_at = now(), ended_by = 'patient';
END $$;

CREATE OR REPLACE FUNCTION public.resume_my_care_provider(_kind text, _provider_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.patient_care_endings
  WHERE user_id = auth.uid() AND kind = _kind AND provider_id = _provider_id;
END $$;

CREATE OR REPLACE FUNCTION public.get_my_ended_care_providers()
RETURNS TABLE(kind text, provider_id uuid, name text, ended_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT x.kind, x.provider_id, COALESCE(c.name, p.full_name), x.ended_at
  FROM public.my_effective_care_endings() x
  LEFT JOIN public.clinics c ON x.kind = 'clinic' AND c.id = x.provider_id
  LEFT JOIN public.professionals p ON x.kind = 'professional' AND p.id = x.provider_id
  WHERE COALESCE(c.name, p.full_name) IS NOT NULL
  ORDER BY x.ended_at DESC
$$;

REVOKE EXECUTE ON FUNCTION public.end_my_care_provider(text, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.resume_my_care_provider(text, uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.get_my_ended_care_providers() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.end_my_care_provider(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.resume_my_care_provider(text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_ended_care_providers() TO authenticated, service_role;