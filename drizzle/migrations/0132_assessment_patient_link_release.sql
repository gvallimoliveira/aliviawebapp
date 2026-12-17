-- Excluir um cadastro só solta as avaliações que restarem: a exclusão nunca recria o cadastro.
-- O valor 'release' identifica essa operação para os gatilhos do vínculo.

CREATE OR REPLACE FUNCTION public.assessments_link_patient()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_trusted boolean := coalesce(auth.role(), '') NOT IN ('anon', 'authenticated')
                    OR coalesce(current_setting('alivia.patient_link', true), '') IN ('on', 'release');
BEGIN
  IF NEW.clinic_id IS NULL AND NEW.professional_id IS NULL THEN
    NEW.patient_id := NULL;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NOT v_trusted AND NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
    IF NEW.patient_id IS NULL OR auth.uid() IS NULL OR NOT public.can_access_patient(NEW.patient_id, auth.uid()) THEN
      NEW.patient_id := OLD.patient_id;
    END IF;
  END IF;
  IF NEW.patient_id IS NOT NULL
     AND NOT public.assessment_patient_in_scope(NEW.patient_id, NEW.clinic_id, NEW.professional_id) THEN
    NEW.patient_id := NULL;
  END IF;
  IF NEW.patient_id IS NULL THEN
    BEGIN
      NEW.patient_id := public.resolve_assessment_patient(NEW.clinic_id, NEW.professional_id, NEW.patient_email, NEW.patient_name);
    EXCEPTION WHEN OTHERS THEN
      NEW.patient_id := NULL; -- nunca bloquear um salvamento clínico
    END;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.assessments_ensure_patient()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_prev text := coalesce(current_setting('alivia.patient_link', true), '');
  v_email text := nullif(btrim(coalesce(NEW.patient_email, '')), '');
  v_name text := nullif(regexp_replace(btrim(coalesce(NEW.patient_name, '')), '\s+', ' ', 'g'), '');
  v_raw text;
  v_birth date;
  v_cpf text;
  v_new uuid;
BEGIN
  IF (NEW.clinic_id IS NULL AND NEW.professional_id IS NULL) OR NEW.import_batch_id IS NOT NULL
     OR NEW.status IS DISTINCT FROM 'completed' OR v_prev = 'release' THEN
    RETURN NEW;
  END IF;
  BEGIN
    v_raw := NEW.anamnesis_data ->> 'birthDate';
    IF v_raw ~ '^\d{4}-\d{2}-\d{2}$' THEN
      BEGIN v_birth := v_raw::date; EXCEPTION WHEN OTHERS THEN v_birth := NULL; END;
    END IF;
    v_cpf := regexp_replace(coalesce(NEW.anamnesis_data ->> 'cpf', ''), '\D', '', 'g');
    IF length(v_cpf) <> 11 THEN v_cpf := NULL; END IF;

    IF NEW.patient_id IS NOT NULL THEN
      PERFORM set_config('alivia.patient_link', 'on', true);
      UPDATE public.patients p
         SET email = CASE
               WHEN nullif(btrim(coalesce(p.email, '')), '') IS NULL AND v_email IS NOT NULL
                    AND NOT EXISTS (
                      SELECT 1 FROM public.patients o
                       WHERE o.id <> p.id AND lower(btrim(o.email)) = lower(v_email)
                         AND ((p.clinic_id IS NOT NULL AND o.clinic_id = p.clinic_id)
                           OR (p.clinic_id IS NULL AND o.clinic_id IS NULL AND o.professional_id = p.professional_id)))
               THEN v_email ELSE p.email END,
             birth_date = coalesce(p.birth_date, v_birth),
             cpf = coalesce(nullif(p.cpf, ''), v_cpf)
       WHERE p.id = NEW.patient_id
         AND ((nullif(btrim(coalesce(p.email, '')), '') IS NULL AND v_email IS NOT NULL)
           OR (p.birth_date IS NULL AND v_birth IS NOT NULL)
           OR (nullif(p.cpf, '') IS NULL AND v_cpf IS NOT NULL));
      PERFORM set_config('alivia.patient_link', v_prev, true);
      RETURN NEW;
    END IF;

    IF v_name IS NULL THEN RETURN NEW; END IF;
    -- Sem cadastro resolvido: se existe candidato, é ambíguo (homônimos, e-mail repetido); não cria.
    IF v_email IS NOT NULL THEN
      IF EXISTS (SELECT 1 FROM public.patients p
                  WHERE ((NEW.clinic_id IS NOT NULL AND p.clinic_id = NEW.clinic_id)
                      OR (NEW.clinic_id IS NULL AND p.professional_id = NEW.professional_id AND p.clinic_id IS NULL))
                    AND lower(btrim(p.email)) = lower(v_email)) THEN
        RETURN NEW;
      END IF;
    ELSIF EXISTS (SELECT 1 FROM public.patients p
                   WHERE ((NEW.clinic_id IS NOT NULL AND p.clinic_id = NEW.clinic_id)
                       OR (NEW.clinic_id IS NULL AND p.professional_id = NEW.professional_id AND p.clinic_id IS NULL))
                     AND nullif(btrim(coalesce(p.email, '')), '') IS NULL
                     AND public.patient_name_key(p.full_name) = public.patient_name_key(v_name)) THEN
      RETURN NEW;
    END IF;

    PERFORM set_config('alivia.patient_link', 'on', true);
    INSERT INTO public.patients (full_name, email, birth_date, cpf, clinic_id, professional_id)
    VALUES (v_name, v_email, v_birth, v_cpf, NEW.clinic_id,
            CASE WHEN NEW.clinic_id IS NULL THEN NEW.professional_id END)
    RETURNING id INTO v_new;
    -- O gatilho do cadastro já liga esta e as outras avaliações soltas da mesma pessoa; garante esta.
    UPDATE public.assessments SET patient_id = v_new WHERE id = NEW.id AND patient_id IS NULL;
    PERFORM set_config('alivia.patient_link', v_prev, true);
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('alivia.patient_link', v_prev, true); -- nunca bloquear um salvamento clínico
  END;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.patients_release_assessments()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_prev text := coalesce(current_setting('alivia.patient_link', true), '');
BEGIN
  PERFORM set_config('alivia.patient_link', 'release', true);
  UPDATE public.assessments SET patient_id = NULL WHERE patient_id = OLD.id;
  PERFORM set_config('alivia.patient_link', v_prev, true);
  RETURN OLD;
END $$;
