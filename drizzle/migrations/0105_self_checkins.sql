CREATE TABLE public.self_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  checkin_date date NOT NULL,
  pain smallint CHECK (pain BETWEEN 1 AND 10),
  soreness smallint CHECK (soreness BETWEEN 1 AND 10),
  sleep smallint CHECK (sleep BETWEEN 1 AND 10),
  stress smallint CHECK (stress BETWEEN 1 AND 10),
  fatigue smallint CHECK (fatigue BETWEEN 1 AND 10),
  readiness smallint CHECK (readiness BETWEEN 1 AND 10),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, checkin_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.self_checkins TO authenticated;
GRANT ALL ON public.self_checkins TO service_role;

ALTER TABLE public.self_checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own self check-ins: read" ON public.self_checkins
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own self check-ins: insert" ON public.self_checkins
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own self check-ins: update" ON public.self_checkins
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own self check-ins: delete" ON public.self_checkins
  FOR DELETE TO authenticated USING (auth.uid() = user_id);