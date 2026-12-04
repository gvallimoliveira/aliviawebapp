ALTER TABLE public.patient_progression_suggestions
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'ai',
  ADD COLUMN IF NOT EXISTS reject_reason text;
ALTER TABLE public.patient_progression_suggestions
  ADD CONSTRAINT patient_progression_suggestions_source_check CHECK (source IN ('ai','fallback'));

CREATE TABLE public.weekly_review_samples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start date NOT NULL,
  created_on date NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Sao_Paulo')::date),
  language text NOT NULL,
  source text NOT NULL CHECK (source IN ('ai','fallback')),
  reject_reason text,
  phase_id text,
  single boolean NOT NULL DEFAULT false,
  narrative jsonb NOT NULL,
  rejected_narrative jsonb,
  verdict text CHECK (verdict IN ('ok','adjust')),
  review_note text,
  reviewed_at timestamptz
);
COMMENT ON TABLE public.weekly_review_samples IS 'Anonymized weekly sample of patient weekly reviews for admin tone review. Never stores user, assessment, e-mail, name or a timestamp.';
CREATE INDEX weekly_review_samples_week_idx ON public.weekly_review_samples (week_start DESC, created_on DESC);

GRANT SELECT, UPDATE ON public.weekly_review_samples TO authenticated;
GRANT ALL ON public.weekly_review_samples TO service_role;
ALTER TABLE public.weekly_review_samples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read weekly review samples" ON public.weekly_review_samples
  FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admins mark weekly review samples" ON public.weekly_review_samples
  FOR UPDATE TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.record_weekly_review_sample(
  p_language text, p_source text, p_reject_reason text, p_phase_id text, p_single boolean, p_narrative jsonb, p_rejected jsonb
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; wk date;
BEGIN
  wk := today - ((extract(isodow FROM today)::int) - 1);
  PERFORM pg_advisory_xact_lock(hashtextextended('weekly_review_samples', 4918));
  IF (SELECT count(*) FROM public.weekly_review_samples WHERE week_start = wk) >= 20 THEN RETURN false; END IF;
  INSERT INTO public.weekly_review_samples(week_start, created_on, language, source, reject_reason, phase_id, single, narrative, rejected_narrative)
  VALUES (wk, today, p_language, p_source, p_reject_reason, left(p_phase_id, 80), coalesce(p_single,false), p_narrative, p_rejected);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_weekly_review_sample(text,text,text,text,boolean,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_weekly_review_sample(text,text,text,text,boolean,jsonb,jsonb) TO service_role;