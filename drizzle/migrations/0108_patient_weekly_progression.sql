CREATE TABLE public.patient_progression_suggestions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'generating' CHECK (status IN ('generating','ready','failed')),
 language text NOT NULL DEFAULT 'pt' CHECK (language IN ('pt','en','es')),
 suggestion jsonb,
 evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz,
 lease_until timestamptz NOT NULL DEFAULT now() + interval '5 minutes'
);
GRANT SELECT ON public.patient_progression_suggestions TO authenticated;
GRANT ALL ON public.patient_progression_suggestions TO service_role;
ALTER TABLE public.patient_progression_suggestions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Patient reads own weekly reviews" ON public.patient_progression_suggestions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX patient_progression_user_date ON public.patient_progression_suggestions(user_id, created_at DESC);
CREATE INDEX patient_progression_assessment ON public.patient_progression_suggestions(assessment_id);
CREATE FUNCTION public.claim_patient_progression(p_user_id uuid, p_assessment_id uuid, p_single boolean, p_language text, p_evidence jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE last_ready timestamptz; attempt_id uuid; checkins integer; a public.assessments; today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 4917));
 SELECT * INTO a FROM public.assessments WHERE id=p_assessment_id AND user_id=p_user_id AND type='premium' AND status='completed' AND professional_id IS NULL AND clinic_id IS NULL;
 IF a.id IS NULL OR a.treatment_plan IS NULL OR coalesce((a.red_flags->>'any_positive')::boolean,false) THEN RETURN jsonb_build_object('reason','ineligible'); END IF;
 SELECT max(completed_at) INTO last_ready FROM public.patient_progression_suggestions WHERE user_id=p_user_id AND status='ready';
 IF last_ready > now()-interval '7 days' THEN RETURN jsonb_build_object('reason','cooldown','next_at',last_ready+interval '7 days'); END IF;
 IF p_single THEN
  IF EXISTS(SELECT 1 FROM public.patient_progression_suggestions WHERE user_id=p_user_id AND assessment_id=p_assessment_id AND status='ready') THEN RETURN jsonb_build_object('reason','single_used'); END IF;
  IF a.payment_status <> 'paid' OR coalesce(a.paid_at,a.created_at)>now()-interval '14 days' THEN RETURN jsonb_build_object('reason','single_wait'); END IF;
 END IF;
 SELECT count(DISTINCT checkin_date) INTO checkins FROM public.self_checkins WHERE user_id=p_user_id AND checkin_date BETWEEN today-6 AND today AND pain IS NOT NULL;
 IF checkins<3 THEN RETURN jsonb_build_object('reason','checkins'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.self_checkins WHERE user_id=p_user_id AND checkin_date=today AND pain IS NOT NULL) THEN RETURN jsonb_build_object('reason','today'); END IF;
 IF EXISTS(SELECT 1 FROM public.patient_progression_suggestions WHERE user_id=p_user_id AND status='generating' AND lease_until>now()) THEN RETURN jsonb_build_object('reason','generating'); END IF;
 IF (SELECT count(*) FROM public.patient_progression_suggestions WHERE user_id=p_user_id AND created_at>now()-interval '1 day')>=3 THEN RETURN jsonb_build_object('reason','retry_later'); END IF;
 INSERT INTO public.patient_progression_suggestions(user_id,assessment_id,language,evidence) VALUES(p_user_id,p_assessment_id,p_language,p_evidence) RETURNING id INTO attempt_id;
 RETURN jsonb_build_object('id',attempt_id);
END $$;
REVOKE ALL ON FUNCTION public.claim_patient_progression(uuid,uuid,boolean,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_patient_progression(uuid,uuid,boolean,text,jsonb) TO service_role;