ALTER TABLE public.exercise_programs ADD COLUMN IF NOT EXISTS patient_id uuid;
CREATE INDEX IF NOT EXISTS exercise_programs_patient_id_idx ON public.exercise_programs(patient_id);
COMMENT ON COLUMN public.exercise_programs.patient_id IS 'Patient record that owns the program; identity never comes from patient_name when this is set.';

ALTER TABLE public.exercise_program_items ADD COLUMN IF NOT EXISTS effort text;
ALTER TABLE public.exercise_program_items ADD CONSTRAINT exercise_program_items_effort_check CHECK (effort IS NULL OR effort IN ('light','moderate','high'));

-- One-time link of existing programs: only when exactly one patient record matches in the same scope.
UPDATE public.exercise_programs ep SET patient_id = m.pid
FROM (
  SELECT ep2.id, (array_agg(pt.id))[1] AS pid
  FROM public.exercise_programs ep2
  JOIN public.assessments a ON a.id = ep2.assessment_id
  LEFT JOIN auth.users u ON u.id = a.user_id
  JOIN public.patients pt ON pt.email IS NOT NULL
    AND lower(trim(pt.email)) = lower(trim(COALESCE(NULLIF(trim(a.patient_email), ''), u.email)))
    AND pt.clinic_id IS NOT DISTINCT FROM COALESCE(ep2.clinic_id, a.clinic_id)
    AND (COALESCE(ep2.clinic_id, a.clinic_id) IS NOT NULL OR pt.professional_id = ep2.professional_id)
  GROUP BY ep2.id HAVING count(*) = 1
) m
WHERE m.id = ep.id AND ep.patient_id IS NULL;

UPDATE public.exercise_programs ep SET patient_id = m.pid
FROM (
  SELECT ep2.id, (array_agg(pt.id))[1] AS pid
  FROM public.exercise_programs ep2
  JOIN public.patients pt ON lower(trim(pt.full_name)) = lower(trim(ep2.patient_name))
    AND pt.clinic_id IS NOT DISTINCT FROM ep2.clinic_id
    AND (ep2.clinic_id IS NOT NULL OR pt.professional_id = ep2.professional_id)
  WHERE ep2.patient_id IS NULL
  GROUP BY ep2.id HAVING count(*) = 1
) m
WHERE m.id = ep.id AND ep.patient_id IS NULL;

CREATE TABLE public.exercise_program_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL,
  version_no integer NOT NULL,
  snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (program_id, version_no)
);
GRANT SELECT ON public.exercise_program_versions TO authenticated;
GRANT ALL ON public.exercise_program_versions TO service_role;
ALTER TABLE public.exercise_program_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Scoped clinicians read program versions" ON public.exercise_program_versions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.exercise_programs ep WHERE ep.id = exercise_program_versions.program_id AND public.can_manage_hep(ep.professional_id, ep.clinic_id)));

-- No FK on program_id on purpose: demo cleanup blocks on untracked FK children. A trigger removes versions with the program.
CREATE OR REPLACE FUNCTION public.delete_exercise_program_versions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  DELETE FROM public.exercise_program_versions WHERE program_id = OLD.id;
  RETURN OLD;
END $$;
REVOKE EXECUTE ON FUNCTION public.delete_exercise_program_versions() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER exercise_programs_delete_versions AFTER DELETE ON public.exercise_programs
  FOR EACH ROW EXECUTE FUNCTION public.delete_exercise_program_versions();

CREATE OR REPLACE FUNCTION public.hep_program_snapshot(_program_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'item_id', i.id, 'exercise_id', i.exercise_id,
    'name', COALESCE(i.custom_name, el.name_pt, ''),
    'region', COALESCE(i.body_region, el.body_region, 'general'),
    'category', el.category,
    'sets', i.sets, 'reps', i.reps, 'frequency', i.frequency,
    'load_kg', i.load_kg, 'load_type', i.load_type, 'effort', i.effort
  ) ORDER BY i.sort_order, i.id), '[]'::jsonb)
  FROM public.exercise_program_items i
  LEFT JOIN public.exercise_library el ON el.id = i.exercise_id
  WHERE i.program_id = _program_id;
$$;
REVOKE EXECUTE ON FUNCTION public.hep_program_snapshot(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.snapshot_hep_version(_program_id uuid, _only_if_missing boolean DEFAULT false)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_last public.exercise_program_versions;
  v_snap jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.exercise_programs ep WHERE ep.id = _program_id AND public.can_manage_hep(ep.professional_id, ep.clinic_id)) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_last FROM public.exercise_program_versions WHERE program_id = _program_id ORDER BY version_no DESC LIMIT 1;
  IF FOUND AND _only_if_missing THEN RETURN v_last.version_no; END IF;
  v_snap := public.hep_program_snapshot(_program_id);
  IF v_last.id IS NOT NULL AND v_last.snapshot = v_snap THEN RETURN v_last.version_no; END IF;
  INSERT INTO public.exercise_program_versions (program_id, version_no, snapshot, created_by)
  VALUES (_program_id, COALESCE(v_last.version_no, 0) + 1, v_snap, auth.uid());
  RETURN COALESCE(v_last.version_no, 0) + 1;
END $$;
REVOKE EXECUTE ON FUNCTION public.snapshot_hep_version(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.snapshot_hep_version(uuid, boolean) TO authenticated, service_role;

-- Every existing program starts at version 1 with what is saved today.
INSERT INTO public.exercise_program_versions (program_id, version_no, snapshot, created_at)
SELECT ep.id, 1, public.hep_program_snapshot(ep.id), ep.created_at
FROM public.exercise_programs ep
WHERE EXISTS (SELECT 1 FROM public.exercise_program_items i WHERE i.program_id = ep.id);

-- Checklist marks remember the version and the exercise name they were made on.
ALTER TABLE public.exercise_completions ADD COLUMN IF NOT EXISTS version_id uuid;
ALTER TABLE public.exercise_completions ADD COLUMN IF NOT EXISTS exercise_name text;

CREATE OR REPLACE FUNCTION public.set_exercise_completion_version()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  NEW.version_id := (SELECT v.id FROM public.exercise_program_versions v WHERE v.program_id = NEW.program_id ORDER BY v.version_no DESC LIMIT 1);
  NEW.exercise_name := (SELECT COALESCE(i.custom_name, el.name_pt) FROM public.exercise_program_items i
    LEFT JOIN public.exercise_library el ON el.id = i.exercise_id WHERE i.id = NEW.exercise_item_id);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_exercise_completion_version() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER exercise_completions_set_version BEFORE INSERT ON public.exercise_completions
  FOR EACH ROW EXECUTE FUNCTION public.set_exercise_completion_version();

UPDATE public.exercise_completions c SET
  version_id = (SELECT v.id FROM public.exercise_program_versions v WHERE v.program_id = c.program_id ORDER BY v.version_no DESC LIMIT 1),
  exercise_name = (SELECT COALESCE(i.custom_name, el.name_pt) FROM public.exercise_program_items i
    LEFT JOIN public.exercise_library el ON el.id = i.exercise_id WHERE i.id = c.exercise_item_id)
WHERE c.version_id IS NULL;

-- Patient side: the linked record decides; the name is only a fallback for older programs without a link.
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
      OR (ep.patient_id IS NOT NULL AND ep.patient_id IN (SELECT id FROM my_patient_records))
      OR (ep.patient_id IS NULL AND EXISTS (
        SELECT 1 FROM my_patient_records mpr
        WHERE mpr.professional_id = ep.professional_id
          AND mpr.clinic_id IS NOT DISTINCT FROM ep.clinic_id
          AND LOWER(TRIM(mpr.full_name)) = LOWER(TRIM(ep.patient_name))
          AND (ep.assessment_id IS NULL OR ep.assessment_id IN (SELECT id FROM my_assessments))
      ))
    );
$function$;

CREATE OR REPLACE FUNCTION public.get_hep_patient_context(_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  IF ep.patient_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.patients pt WHERE pt.id = ep.patient_id) THEN
    -- The linked patient record owns the identity; the name is never consulted.
    v_ids := ARRAY[ep.patient_id];
    SELECT NULLIF(lower(trim(pt.email)), '') INTO v_email FROM public.patients pt WHERE pt.id = ep.patient_id;
    IF v_email IS NULL AND ep.assessment_id IS NOT NULL THEN
      SELECT lower(trim(COALESCE(NULLIF(trim(a.patient_email), ''), u.email))) INTO v_email
      FROM public.assessments a LEFT JOIN auth.users u ON u.id = a.user_id
      WHERE a.id = ep.assessment_id;
    END IF;
  ELSIF ep.assessment_id IS NOT NULL THEN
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
    -- Older program without link or assessment: same solo/clinic scope and one single record with that name, never a namesake.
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
$function$;