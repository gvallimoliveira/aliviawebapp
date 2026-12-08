-- Degrau do STEPS (6 degraus + acompanhamento e prevenção) separado do macrociclo.
ALTER TABLE public.periodization_plans
  ADD COLUMN IF NOT EXISTS steps_step text,
  ADD COLUMN IF NOT EXISTS steps_step_at timestamptz,
  ADD COLUMN IF NOT EXISTS steps_step_by uuid,
  ADD COLUMN IF NOT EXISTS steps_step_review boolean NOT NULL DEFAULT false;

ALTER TABLE public.periodization_plans
  ADD CONSTRAINT periodization_plans_steps_step_check
  CHECK (steps_step IS NULL OR steps_step IN ('1','2','3','4','5','6','maintenance'));

COMMENT ON COLUMN public.periodization_plans.steps_step IS 'Degrau do STEPS escolhido pelo profissional (1-6 ou maintenance); independente das fases do macrociclo.';
COMMENT ON COLUMN public.periodization_plans.steps_step_review IS 'Degrau migrado automaticamente do macrociclo, aguardando confirmação do profissional.';

-- Histórico de mudanças de degrau (sem FK de propósito: a limpeza de demos barra filhos não rastreados).
CREATE TABLE public.steps_step_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  step text NOT NULL,
  previous_step text,
  source text NOT NULL DEFAULT 'manual',
  changed_by uuid,
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX steps_step_history_plan_idx ON public.steps_step_history (plan_id, changed_at DESC);
CREATE INDEX steps_step_history_patient_idx ON public.steps_step_history (patient_id);

GRANT SELECT ON public.steps_step_history TO authenticated;
GRANT ALL ON public.steps_step_history TO service_role;

ALTER TABLE public.steps_step_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Care team reads steps step history"
  ON public.steps_step_history FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id, auth.uid()));

-- Migração dos planos que já tinham fase do macrociclo marcada (antes dos gatilhos, para não gravar autor).
WITH cur AS (
  SELECT pp.id, pc.marked_current_at,
         CASE lower(trim(pc.name))
           WHEN lower('Controle de dor e inflamação') THEN '1'
           WHEN lower('Cicatrização tecidual') THEN '2'
           WHEN lower('Hipertrofia e força') THEN '4'
           WHEN lower('Potência e transição') THEN '5'
           WHEN lower('Retorno ao esporte') THEN '6'
           WHEN lower('Acompanhamento e prevenção') THEN 'maintenance'
         END AS step
  FROM public.periodization_plans pp
  JOIN LATERAL (
    SELECT c.name, c.marked_current_at FROM public.periodization_cycles c
    WHERE c.plan_id = pp.id AND c.level = 'macro' AND c.is_current = true
    ORDER BY c.sort_order LIMIT 1
  ) pc ON true
  WHERE pp.status = 'active' AND pp.steps_step IS NULL
)
UPDATE public.periodization_plans pp
SET steps_step = cur.step,
    steps_step_at = COALESCE(cur.marked_current_at, now()),
    -- Acompanhamento e prevenção já era uma marcação explícita com o mesmo sentido.
    steps_step_review = cur.step <> 'maintenance'
FROM cur
WHERE cur.id = pp.id AND cur.step IS NOT NULL;

INSERT INTO public.steps_step_history (plan_id, patient_id, step, source)
SELECT id, patient_id, steps_step, 'migration'
FROM public.periodization_plans WHERE steps_step IS NOT NULL;

-- Só quem atende muda ou confirma o degrau; data e autor são do servidor.
CREATE OR REPLACE FUNCTION public.guard_steps_step()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  uid uuid := auth.uid();
  step_changed boolean;
  review_changed boolean;
  p_clinic uuid;
  p_pro uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    step_changed := NEW.steps_step IS NOT NULL;
    review_changed := NEW.steps_step_review;
  ELSE
    step_changed := NEW.steps_step IS DISTINCT FROM OLD.steps_step;
    review_changed := NEW.steps_step_review IS DISTINCT FROM OLD.steps_step_review;
  END IF;

  IF NOT step_changed AND NOT review_changed THEN
    IF TG_OP = 'UPDATE' THEN
      NEW.steps_step_at := OLD.steps_step_at;
      NEW.steps_step_by := OLD.steps_step_by;
    END IF;
    RETURN NEW;
  END IF;

  IF uid IS NOT NULL THEN
    SELECT pt.clinic_id, pt.professional_id INTO p_clinic, p_pro FROM public.patients pt WHERE pt.id = NEW.patient_id;
    IF p_clinic IS NOT NULL THEN
      IF NOT public.is_clinic_clinician(uid, p_clinic) THEN
        RAISE EXCEPTION 'Only the clinical team can change the STEPS step' USING ERRCODE = '42501';
      END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.professionals p WHERE p.id = p_pro AND p.user_id = uid) THEN
      RAISE EXCEPTION 'Only the treating professional can change the STEPS step' USING ERRCODE = '42501';
    END IF;
    -- A marca "revise" só nasce na migração; quem atende apenas a limpa.
    NEW.steps_step_review := false;
  END IF;

  IF step_changed THEN
    IF uid IS NOT NULL OR NEW.steps_step_at IS NULL OR (TG_OP = 'UPDATE' AND NEW.steps_step_at IS NOT DISTINCT FROM OLD.steps_step_at) THEN
      NEW.steps_step_at := now();
    END IF;
    NEW.steps_step_by := uid;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.steps_step_at := OLD.steps_step_at;
    NEW.steps_step_by := OLD.steps_step_by;
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_guard_steps_step
  BEFORE INSERT OR UPDATE ON public.periodization_plans
  FOR EACH ROW EXECUTE FUNCTION public.guard_steps_step();

CREATE OR REPLACE FUNCTION public.log_steps_step()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.steps_step_history WHERE plan_id = OLD.id;
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.steps_step IS NOT NULL THEN
      INSERT INTO public.steps_step_history (plan_id, patient_id, step, source, changed_by)
      VALUES (NEW.id, NEW.patient_id, NEW.steps_step, 'manual', uid);
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed' THEN
    INSERT INTO public.steps_step_history (plan_id, patient_id, step, previous_step, source, changed_by)
    VALUES (NEW.id, NEW.patient_id, 'discharge', OLD.steps_step, 'discharge', uid);
  ELSIF NEW.steps_step IS DISTINCT FROM OLD.steps_step AND NEW.steps_step IS NOT NULL THEN
    INSERT INTO public.steps_step_history (plan_id, patient_id, step, previous_step, source, changed_by)
    VALUES (NEW.id, NEW.patient_id, NEW.steps_step,
            CASE WHEN OLD.status = 'completed' THEN 'discharge' ELSE OLD.steps_step END, 'manual', uid);
  ELSIF OLD.status = 'completed' AND NEW.status <> 'completed' AND NEW.steps_step IS NOT NULL THEN
    INSERT INTO public.steps_step_history (plan_id, patient_id, step, previous_step, source, changed_by)
    VALUES (NEW.id, NEW.patient_id, NEW.steps_step, 'discharge', 'reopen', uid);
  ELSIF OLD.steps_step_review AND NOT NEW.steps_step_review AND NEW.steps_step IS NOT NULL THEN
    INSERT INTO public.steps_step_history (plan_id, patient_id, step, previous_step, source, changed_by)
    VALUES (NEW.id, NEW.patient_id, NEW.steps_step, NEW.steps_step, 'confirmed', uid);
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER trg_log_steps_step
  AFTER INSERT OR UPDATE OR DELETE ON public.periodization_plans
  FOR EACH ROW EXECUTE FUNCTION public.log_steps_step();

REVOKE ALL ON FUNCTION public.guard_steps_step() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_steps_step() FROM PUBLIC, anon, authenticated;

-- Paciente: lê só o degrau do STEPS escolhido pelo profissional; as fases do macrociclo ficam internas.
DROP FUNCTION IF EXISTS public.get_my_steps_phases();

CREATE FUNCTION public.get_my_steps_phases()
RETURNS TABLE(kind text, provider_id uuid, phase_name text, phase_position integer, total_phases integer, discharged boolean, marked_at timestamptz, step text)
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
           m.kind, m.provider_id, pp.status, pp.updated_at, pp.steps_step, pp.steps_step_at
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
         CASE WHEN l.status = 'completed' THEN NULL ELSE
           CASE l.steps_step
             WHEN '1' THEN 'Controle de dor e inflamação'
             WHEN '2' THEN 'Reparo e cicatrização tecidual'
             WHEN '3' THEN 'Mobilidade e flexibilidade'
             WHEN '4' THEN 'Força e controle motor geral'
             WHEN '5' THEN 'Força e controle específico'
             WHEN '6' THEN 'Retorno à atividade e alta'
             WHEN 'maintenance' THEN 'Acompanhamento e prevenção'
           END
         END,
         CASE WHEN l.status <> 'completed' AND l.steps_step ~ '^[1-6]$' THEN l.steps_step::int END,
         6,
         l.status = 'completed',
         CASE WHEN l.status = 'completed' THEN l.updated_at ELSE l.steps_step_at END,
         CASE WHEN l.status = 'completed' THEN NULL ELSE l.steps_step END
  FROM latest l
  WHERE l.status = 'completed' OR l.steps_step IS NOT NULL;
$fn$;

REVOKE ALL ON FUNCTION public.get_my_steps_phases() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_steps_phases() TO authenticated, service_role;

-- Insight "Degrau do STEPS": tempo no degrau escolhido, não mais na fase do macrociclo.
CREATE FUNCTION public.get_steps_step_overview(_clinic_id uuid DEFAULT NULL::uuid, _professional_id uuid DEFAULT NULL::uuid)
RETURNS TABLE(patient_id uuid, patient_name text, plan_id uuid, step text, weeks_in_step integer, needs_review boolean)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF _clinic_id IS NOT NULL THEN
    IF NOT public.is_clinic_member(auth.uid(), _clinic_id) THEN
      RAISE EXCEPTION 'Not authorized for this clinic';
    END IF;
  ELSIF _professional_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.professionals p
      WHERE p.id = _professional_id AND p.user_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'Not authorized for this professional';
    END IF;
  ELSE
    RAISE EXCEPTION 'clinic_id or professional_id required';
  END IF;

  RETURN QUERY
  SELECT pp.patient_id,
         pt.full_name,
         pp.id,
         pp.steps_step,
         GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (now() - COALESCE(pp.steps_step_at, pp.created_at))) / 604800))::int,
         pp.steps_step_review
  FROM public.periodization_plans pp
  JOIN public.patients pt ON pt.id = pp.patient_id
  WHERE pp.status = 'active'
    AND pp.steps_step IS NOT NULL
    AND (
      (_clinic_id IS NOT NULL AND pp.clinic_id = _clinic_id)
      OR (_professional_id IS NOT NULL AND pp.professional_id = _professional_id AND pp.clinic_id IS NULL)
    )
  ORDER BY 5 DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_steps_step_overview(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_steps_step_overview(uuid, uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.get_steps_phase_overview(uuid, uuid) IS 'DEPRECATED: replaced by get_steps_step_overview (degrau do STEPS em vez da fase do macrociclo).';

-- Previsão de alta: o componente de fase passa a ler o degrau do STEPS (acompanhamento e prevenção fica sem peso).
CREATE OR REPLACE FUNCTION public.get_discharge_predictions(_clinic_id uuid DEFAULT NULL::uuid, _professional_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(patient_email text, patient_name text, professional_id uuid, sessions_done integer, current_pain numeric, initial_pain numeric, sessions_remaining integer, weeks_estimate integer, confidence text, progress_pct integer, factors jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF _clinic_id IS NOT NULL THEN
    IF NOT public.is_clinic_member(auth.uid(), _clinic_id) THEN
      RAISE EXCEPTION 'Not authorized for this clinic';
    END IF;
  ELSIF _professional_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.professionals p
      WHERE p.id = _professional_id AND p.user_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'Not authorized for this professional';
    END IF;
  ELSE
    RAISE EXCEPTION 'clinic_id or professional_id required';
  END IF;

  RETURN QUERY
  WITH pset AS (
    SELECT pt.id AS pid, pt.full_name AS pname, LOWER(pt.email) AS email_key
    FROM public.patients pt
    WHERE pt.email IS NOT NULL AND pt.email <> ''
      AND ((_clinic_id IS NOT NULL AND pt.clinic_id = _clinic_id)
        OR (_professional_id IS NOT NULL AND pt.professional_id = _professional_id AND pt.clinic_id IS NULL))
  ),
  realized_days AS (
    SELECT LOWER(pa.patient_email) AS email_key, pa.appointment_date AS d
    FROM (SELECT * FROM public.professional_appointments WHERE COALESCE(service_type, '') <> 'compromisso') pa
    WHERE pa.status = 'completed'
      AND pa.appointment_date <= CURRENT_DATE
      AND pa.appointment_date >= CURRENT_DATE - 180
      AND pa.patient_email IS NOT NULL AND pa.patient_email <> ''
      AND ((_clinic_id IS NOT NULL AND pa.clinic_id = _clinic_id)
        OR (_professional_id IS NOT NULL AND pa.professional_id = _professional_id AND pa.clinic_id IS NULL))
    UNION
    SELECT LOWER(sn.patient_email), sn.session_date
    FROM (SELECT care_note.* FROM public.session_notes care_note WHERE NOT EXISTS (SELECT 1 FROM public.professional_appointments commitment WHERE commitment.id = care_note.appointment_id AND commitment.clinic_id IS NOT DISTINCT FROM care_note.clinic_id AND commitment.professional_id IS NOT DISTINCT FROM care_note.professional_id AND commitment.service_type = 'compromisso')) sn
    WHERE sn.patient_email IS NOT NULL AND sn.patient_email <> ''
      AND sn.session_date <= CURRENT_DATE
      AND sn.session_date >= CURRENT_DATE - 180
      AND ((_clinic_id IS NOT NULL AND sn.clinic_id = _clinic_id)
        OR (_professional_id IS NOT NULL AND sn.professional_id = _professional_id AND sn.clinic_id IS NULL))
  ),
  realized AS (
    SELECT rd.email_key,
           COUNT(*)::int AS n_sessions,
           COUNT(*) FILTER (WHERE rd.d >= CURRENT_DATE - 28)::int AS last28
    FROM realized_days rd
    GROUP BY rd.email_key
  ),
  pain_points AS (
    SELECT rc.patient_id AS pid, rc.pain, rc.checkin_date,
           ROW_NUMBER() OVER (PARTITION BY rc.patient_id ORDER BY rc.checkin_date ASC) AS rn_asc,
           ROW_NUMBER() OVER (PARTITION BY rc.patient_id ORDER BY rc.checkin_date DESC) AS rn_desc
    FROM public.readiness_checkins rc
    JOIN pset ON pset.pid = rc.patient_id
    WHERE rc.pain IS NOT NULL
      AND rc.checkin_date >= CURRENT_DATE - 120
  ),
  pain AS (
    SELECT pp.pid,
           AVG(CASE WHEN pp.rn_asc <= 2 THEN pp.pain END) AS initial_pain,
           AVG(CASE WHEN pp.rn_desc <= 2 THEN pp.pain END) AS current_pain,
           COUNT(*) AS entries
    FROM pain_points pp
    GROUP BY pp.pid
  ),
  steps AS (
    SELECT pl.patient_id AS pid,
           CASE WHEN pl.steps_step ~ '^[1-6]$' THEN pl.steps_step::int - 1 END AS cur_order,
           6 AS total_phases
    FROM public.periodization_plans pl
    JOIN pset ON pset.pid = pl.patient_id
    WHERE pl.status = 'active'
  ),
  loads AS (
    SELECT s.patient_id AS pid,
           SUM(CASE WHEN s.session_date > CURRENT_DATE - 28 THEN s.training_load ELSE 0 END) AS recent28,
           SUM(CASE WHEN s.session_date <= CURRENT_DATE - 28
                     AND s.session_date > CURRENT_DATE - 56 THEN s.training_load ELSE 0 END) AS prev28
    FROM public.srpe_entries s
    JOIN pset ON pset.pid = s.patient_id
    WHERE s.session_date > CURRENT_DATE - 56
    GROUP BY s.patient_id
  ),
  scored AS (
    SELECT c.patient_id AS pid,
           c.checkin_date AS cdate,
           ROUND(
             (((
               COALESCE(c.readiness, 0) + COALESCE(c.sleep, 0)
               + CASE WHEN c.soreness IS NULL THEN 0 ELSE 11 - c.soreness END
               + CASE WHEN c.stress   IS NULL THEN 0 ELSE 11 - c.stress   END
               + CASE WHEN c.fatigue  IS NULL THEN 0 ELSE 11 - c.fatigue  END
               + CASE WHEN c.pain     IS NULL THEN 0 ELSE 11 - c.pain     END
             )::numeric / NULLIF(
               (c.readiness IS NOT NULL)::int + (c.sleep IS NOT NULL)::int
               + (c.soreness IS NOT NULL)::int + (c.stress IS NOT NULL)::int
               + (c.fatigue IS NOT NULL)::int + (c.pain IS NOT NULL)::int, 0)
             ) - 1) / 9.0 * 100
           )::int AS score
    FROM public.readiness_checkins c
    JOIN pset ON pset.pid = c.patient_id
    WHERE c.checkin_date > CURRENT_DATE - 28
  ),
  latest_ready AS (
    SELECT t.pid, t.score
    FROM (SELECT sc.pid, sc.score,
                 ROW_NUMBER() OVER (PARTITION BY sc.pid ORDER BY sc.cdate DESC) AS rn
          FROM scored sc WHERE sc.score IS NOT NULL) t
    WHERE t.rn = 1
  ),
  comp AS (
    SELECT pset.email_key,
           pset.pname,
           COALESCE(r.n_sessions, 0) AS n_sessions,
           COALESCE(r.last28, 0) AS last28,
           p.initial_pain,
           p.current_pain,
           CASE WHEN p.initial_pain IS NOT NULL AND p.initial_pain > 0
                 AND p.current_pain IS NOT NULL AND p.entries >= 2
                THEN GREATEST(0, LEAST(1, (p.initial_pain - p.current_pain) / p.initial_pain)) END AS pain_c,
           CASE WHEN st.total_phases > 0 AND st.cur_order IS NOT NULL
                THEN LEAST(1, st.cur_order::numeric / st.total_phases) END AS steps_c,
           CASE WHEN l.prev28 > 0 THEN LEAST(1.5, l.recent28 / l.prev28) / 1.5 END AS load_c,
           CASE WHEN lr.score IS NOT NULL THEN lr.score / 100.0 END AS ready_c
    FROM pset
    LEFT JOIN realized r ON r.email_key = pset.email_key
    LEFT JOIN pain p ON p.pid = pset.pid
    LEFT JOIN steps st ON st.pid = pset.pid
    LEFT JOIN loads l ON l.pid = pset.pid
    LEFT JOIN latest_ready lr ON lr.pid = pset.pid
    WHERE COALESCE(r.n_sessions, 0) >= 2 OR st.pid IS NOT NULL
  ),
  calc AS (
    SELECT c.*,
           ((c.pain_c IS NOT NULL)::int * 40 + (c.steps_c IS NOT NULL)::int * 30
            + (c.load_c IS NOT NULL)::int * 15 + (c.ready_c IS NOT NULL)::int * 15) AS wsum,
           (COALESCE(c.pain_c, 0) * 40 + COALESCE(c.steps_c, 0) * 30
            + COALESCE(c.load_c, 0) * 15 + COALESCE(c.ready_c, 0) * 15) AS wval,
           ((c.pain_c IS NOT NULL)::int + (c.steps_c IS NOT NULL)::int
            + (c.load_c IS NOT NULL)::int + (c.ready_c IS NOT NULL)::int) AS ncomp
    FROM comp c
  )
  SELECT
    x.email_key,
    x.pname,
    NULL::uuid,
    x.n_sessions,
    ROUND(x.current_pain, 1),
    ROUND(x.initial_pain, 1),
    GREATEST(0, CEIL((1 - COALESCE(x.wval / NULLIF(x.wsum, 0), 0)) * GREATEST(4, x.n_sessions)))::int AS sessions_remaining,
    CEIL(GREATEST(0, CEIL((1 - COALESCE(x.wval / NULLIF(x.wsum, 0), 0)) * GREATEST(4, x.n_sessions)))
         / GREATEST(x.last28 / 4.0, 1))::int AS weeks_estimate,
    CASE WHEN x.ncomp >= 3 AND x.n_sessions >= 6 THEN 'high'
         WHEN x.ncomp >= 2 THEN 'medium'
         ELSE 'low' END,
    ROUND(100 * COALESCE(x.wval / NULLIF(x.wsum, 0), 0))::int AS progress_pct,
    jsonb_build_object(
      'pain', CASE WHEN x.pain_c IS NULL THEN NULL ELSE ROUND(x.pain_c * 100)::int END,
      'steps', CASE WHEN x.steps_c IS NULL THEN NULL ELSE ROUND(x.steps_c * 100)::int END,
      'load', CASE WHEN x.load_c IS NULL THEN NULL ELSE ROUND(x.load_c * 100)::int END,
      'readiness', CASE WHEN x.ready_c IS NULL THEN NULL ELSE ROUND(x.ready_c * 100)::int END
    )
  FROM calc x
  ORDER BY progress_pct DESC, x.n_sessions DESC
  LIMIT 30;
END;
$function$;