CREATE TABLE public.inclinometer_pending_imports (
  user_id uuid PRIMARY KEY,
  rows jsonb NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inclinometer_pending_rows_shape CHECK (jsonb_typeof(rows) = 'array' AND jsonb_array_length(rows) BETWEEN 1 AND 4 AND pg_column_size(rows) < 4000)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inclinometer_pending_imports TO authenticated;
GRANT ALL ON public.inclinometer_pending_imports TO service_role;
ALTER TABLE public.inclinometer_pending_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own inclinometer package" ON public.inclinometer_pending_imports
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());