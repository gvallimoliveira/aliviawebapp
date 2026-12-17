-- Vínculo definitivo da avaliação com o cadastro do paciente.
-- A avaliação passa a guardar o cadastro (patients.id). O banco resolve e mantém esse vínculo em
-- todos os caminhos (link de pré-avaliação, avaliação manual, importação), para que nome abreviado,
-- apelido ou e-mail diferente nunca separem o que pertence ao mesmo paciente.
-- Sem chave estrangeira de propósito (a limpeza da clínica vitrine bloqueia em dependências não
-- rastreadas); a integridade é mantida pelos gatilhos abaixo.

ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS patient_id uuid;
COMMENT ON COLUMN public.assessments.patient_id IS 'Cadastro do paciente (patients.id) no mesmo escopo da avaliação. Mantido por assessments_link_patient; nulo em autoavaliações.';
CREATE INDEX IF NOT EXISTS idx_assessments_patient_id ON public.assessments (patient_id) WHERE patient_id IS NOT NULL;

-- Nome comparável: sem caixa, sem espaços nas pontas ou repetidos. Nunca abrevia.
CREATE OR REPLACE FUNCTION public.patient_name_key(_name text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT nullif(regexp_replace(lower(btrim(coalesce(_name, ''))), '\s+', ' ', 'g'), '')
$$;

-- O cadastro pertence ao mesmo escopo da avaliação? Clínica: mesma clínica. Autônomo: mesmo
-- profissional e cadastro fora de clínica.
CREATE OR REPLACE FUNCTION public.assessment_patient_in_scope(_patient uuid, _clinic uuid, _professional uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patients p
     WHERE p.id = _patient
       AND ((_clinic IS NOT NULL AND p.clinic_id = _clinic)
         OR (_clinic IS NULL AND _professional IS NOT NULL AND p.professional_id = _professional AND p.clinic_id IS NULL))
  )
$$;

-- Cadastro único que corresponde à avaliação: pelo e-mail; sem e-mail, pelo nome igual a um cadastro
-- também sem e-mail. Mais de um candidato (homônimos, e-mail repetido) não resolve: fica nulo.
CREATE OR REPLACE FUNCTION public.resolve_assessment_patient(_clinic uuid, _professional uuid, _email text, _name text)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_email text := nullif(lower(btrim(coalesce(_email, ''))), '');
  v_name text := public.patient_name_key(_name);
  v_ids uuid[];
BEGIN
  IF _clinic IS NULL AND _professional IS NULL THEN RETURN NULL; END IF;
  IF v_email IS NOT NULL THEN
    SELECT array_agg(s.id) INTO v_ids FROM (
      SELECT p.id FROM public.patients p
       WHERE ((_clinic IS NOT NULL AND p.clinic_id = _clinic)
           OR (_clinic IS NULL AND p.professional_id = _professional AND p.clinic_id IS NULL))
         AND lower(btrim(p.email)) = v_email
       LIMIT 2) s;
  ELSIF v_name IS NOT NULL THEN
    SELECT array_agg(s.id) INTO v_ids FROM (
      SELECT p.id FROM public.patients p
       WHERE ((_clinic IS NOT NULL AND p.clinic_id = _clinic)
           OR (_clinic IS NULL AND p.professional_id = _professional AND p.clinic_id IS NULL))
         AND nullif(btrim(coalesce(p.email, '')), '') IS NULL
         AND public.patient_name_key(p.full_name) = v_name
       LIMIT 2) s;
  END IF;
  IF coalesce(array_length(v_ids, 1), 0) = 1 THEN RETURN v_ids[1]; END IF;
  RETURN NULL;
END $$;

-- Preenche as avaliações já existentes com a mesma regra, sem disparar os gatilhos da tabela
-- (nenhuma data de atualização muda, nenhum aviso é enviado).
ALTER TABLE public.assessments DISABLE TRIGGER USER;
UPDATE public.assessments a
   SET patient_id = r.pid
  FROM (
    SELECT x.id, public.resolve_assessment_patient(x.clinic_id, x.professional_id, x.patient_email, x.patient_name) AS pid
      FROM public.assessments x
     WHERE x.patient_id IS NULL AND (x.clinic_id IS NOT NULL OR x.professional_id IS NOT NULL)
  ) r
 WHERE r.id = a.id AND r.pid IS NOT NULL;
ALTER TABLE public.assessments ENABLE TRIGGER USER;

-- Antes de gravar: valida o cadastro informado e, sem cadastro, procura o correspondente.
-- Quem responde um link (sem sessão da equipe) só informa o cadastro ao criar a avaliação; depois
-- disso só a equipe com acesso ao cadastro, o servidor ou os gatilhos deste arquivo o alteram.
CREATE OR REPLACE FUNCTION public.assessments_link_patient()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_trusted boolean := coalesce(auth.role(), '') NOT IN ('anon', 'authenticated')
                    OR coalesce(current_setting('alivia.patient_link', true), '') = 'on';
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

DROP TRIGGER IF EXISTS assessments_link_patient ON public.assessments;
CREATE TRIGGER assessments_link_patient
  BEFORE INSERT OR UPDATE OF patient_id, patient_email, patient_name, clinic_id, professional_id, status
  ON public.assessments FOR EACH ROW EXECUTE FUNCTION public.assessments_link_patient();

-- Depois de gravar: a avaliação concluída sempre tem cadastro. Com cadastro, completa só o que
-- estiver vazio nele (e-mail, nascimento, CPF); sem cadastro e sem candidato ambíguo, cria um.
-- Importações criam os próprios cadastros e ficam fora.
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
     OR NEW.status IS DISTINCT FROM 'completed' THEN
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

DROP TRIGGER IF EXISTS assessments_ensure_patient ON public.assessments;
CREATE TRIGGER assessments_ensure_patient
  AFTER INSERT OR UPDATE OF patient_id, patient_email, patient_name, status
  ON public.assessments FOR EACH ROW EXECUTE FUNCTION public.assessments_ensure_patient();

-- Cadastro novo (ou que ganhou e-mail) adota as avaliações soltas da mesma pessoa no mesmo escopo.
CREATE OR REPLACE FUNCTION public.patients_adopt_assessments()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_prev text := coalesce(current_setting('alivia.patient_link', true), '');
  v_email text := nullif(lower(btrim(coalesce(NEW.email, ''))), '');
  v_name text := public.patient_name_key(NEW.full_name);
BEGIN
  IF NEW.clinic_id IS NULL AND NEW.professional_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.email IS NOT DISTINCT FROM OLD.email THEN RETURN NEW; END IF;
  BEGIN
    PERFORM set_config('alivia.patient_link', 'on', true);
    IF v_email IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM public.patients o
                      WHERE o.id <> NEW.id AND lower(btrim(o.email)) = v_email
                        AND ((NEW.clinic_id IS NOT NULL AND o.clinic_id = NEW.clinic_id)
                          OR (NEW.clinic_id IS NULL AND o.clinic_id IS NULL AND o.professional_id = NEW.professional_id))) THEN
        UPDATE public.assessments a SET patient_id = NEW.id
         WHERE a.patient_id IS NULL
           AND ((NEW.clinic_id IS NOT NULL AND a.clinic_id = NEW.clinic_id)
             OR (NEW.clinic_id IS NULL AND a.clinic_id IS NULL AND a.professional_id = NEW.professional_id))
           AND lower(btrim(a.patient_email)) = v_email;
      END IF;
    ELSIF TG_OP = 'INSERT' AND v_name IS NOT NULL THEN
      IF NOT EXISTS (SELECT 1 FROM public.patients o
                      WHERE o.id <> NEW.id AND nullif(btrim(coalesce(o.email, '')), '') IS NULL
                        AND public.patient_name_key(o.full_name) = v_name
                        AND ((NEW.clinic_id IS NOT NULL AND o.clinic_id = NEW.clinic_id)
                          OR (NEW.clinic_id IS NULL AND o.clinic_id IS NULL AND o.professional_id = NEW.professional_id))) THEN
        UPDATE public.assessments a SET patient_id = NEW.id
         WHERE a.patient_id IS NULL
           AND ((NEW.clinic_id IS NOT NULL AND a.clinic_id = NEW.clinic_id)
             OR (NEW.clinic_id IS NULL AND a.clinic_id IS NULL AND a.professional_id = NEW.professional_id))
           AND nullif(btrim(coalesce(a.patient_email, '')), '') IS NULL
           AND public.patient_name_key(a.patient_name) = v_name;
      END IF;
    END IF;
    PERFORM set_config('alivia.patient_link', v_prev, true);
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('alivia.patient_link', v_prev, true); -- nunca bloquear o cadastro
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS patients_adopt_assessments ON public.patients;
CREATE TRIGGER patients_adopt_assessments
  AFTER INSERT OR UPDATE OF email ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.patients_adopt_assessments();

-- Cadastro excluído: as avaliações que restarem deixam de apontar para ele.
CREATE OR REPLACE FUNCTION public.patients_release_assessments()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_prev text := coalesce(current_setting('alivia.patient_link', true), '');
BEGIN
  PERFORM set_config('alivia.patient_link', 'on', true);
  UPDATE public.assessments SET patient_id = NULL WHERE patient_id = OLD.id;
  PERFORM set_config('alivia.patient_link', v_prev, true);
  RETURN OLD;
END $$;

DROP TRIGGER IF EXISTS patients_release_assessments ON public.patients;
CREATE TRIGGER patients_release_assessments
  AFTER DELETE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.patients_release_assessments();

REVOKE ALL ON FUNCTION public.patient_name_key(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assessment_patient_in_scope(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.resolve_assessment_patient(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assessments_link_patient() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assessments_ensure_patient() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.patients_adopt_assessments() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.patients_release_assessments() FROM PUBLIC, anon, authenticated;
