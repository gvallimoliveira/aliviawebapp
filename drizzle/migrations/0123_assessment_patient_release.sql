-- Care-team assessments reach the patient's own panel only after an explicit release.
-- Existing rows start unreleased, so publishing never reveals an old assessment by surprise.
ALTER TABLE public.assessments
  ADD COLUMN patient_released boolean NOT NULL DEFAULT false,
  ADD COLUMN patient_released_at timestamptz,
  ADD COLUMN patient_released_by uuid;

-- The flag changes only through set_assessment_patient_release (or privileged roles):
-- anonymous link flows and patients hold UPDATE/INSERT policies on some rows.
CREATE FUNCTION public.guard_assessment_patient_release()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('anon', 'authenticated')
     OR coalesce(current_setting('alivia.patient_release', true), '') = 'on' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.patient_released := false;
    NEW.patient_released_at := NULL;
    NEW.patient_released_by := NULL;
  ELSE
    NEW.patient_released := OLD.patient_released;
    NEW.patient_released_at := OLD.patient_released_at;
    NEW.patient_released_by := OLD.patient_released_by;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER guard_assessment_patient_release
BEFORE INSERT OR UPDATE ON public.assessments
FOR EACH ROW EXECUTE FUNCTION public.guard_assessment_patient_release();

CREATE FUNCTION public.set_assessment_patient_release(_assessment_id uuid, _released boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _a public.assessments;
BEGIN
  IF auth.uid() IS NULL OR _released IS NULL THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _a FROM public.assessments WHERE id = _assessment_id;
  IF NOT FOUND OR (_a.clinic_id IS NULL AND _a.professional_id IS NULL) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  IF _a.clinic_id IS NOT NULL THEN
    IF NOT public.is_clinic_clinician(auth.uid(), _a.clinic_id) THEN
      RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.professionals p
    WHERE p.id = _a.professional_id AND p.user_id = auth.uid()
      AND public.has_active_pro_subscription(p.id)
  ) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('alivia.patient_release', 'on', true);
  UPDATE public.assessments
     SET patient_released = _released,
         patient_released_at = CASE WHEN _released THEN now() ELSE NULL END,
         patient_released_by = CASE WHEN _released THEN auth.uid() ELSE NULL END
   WHERE id = _assessment_id;
  PERFORM set_config('alivia.patient_release', '', true);
  RETURN _released;
END $$;
REVOKE ALL ON FUNCTION public.set_assessment_patient_release(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_assessment_patient_release(uuid, boolean) TO authenticated, service_role;

-- Patient reads: own rows as before; rows inherited by e-mail from a professional or clinic
-- only when released. Self-assessments inherited by e-mail (no care team) need no release.
CREATE OR REPLACE FUNCTION public.get_my_assessments()
RETURNS SETOF public.assessments
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  WITH me AS (
    SELECT auth.uid() AS uid,
           public.patient_link_email(auth.uid()) AS email
  )
  SELECT a.*
  FROM public.assessments a, me
  WHERE me.uid IS NOT NULL
    AND (
      a.user_id = me.uid
      OR (
        a.user_id IS NULL
        AND a.patient_email IS NOT NULL
        AND me.email IS NOT NULL
        AND LOWER(TRIM(a.patient_email)) = LOWER(TRIM(me.email))
        AND (a.patient_released OR (a.professional_id IS NULL AND a.clinic_id IS NULL))
      )
    )
  ORDER BY a.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.get_my_assessment(_assessment_id uuid)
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
        AND (a.patient_released OR (a.professional_id IS NULL AND a.clinic_id IS NULL))
      )
    )
$$;