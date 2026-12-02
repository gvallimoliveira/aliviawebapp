CREATE UNIQUE INDEX IF NOT EXISTS push_delivery_log_assessment_link_once
  ON public.push_delivery_log (ref) WHERE kind = 'assessment-link';