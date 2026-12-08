CREATE OR REPLACE FUNCTION public.verify_patient_link_by_email()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_at timestamptz; v_amr jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  SELECT r.requested_at INTO v_at FROM public.patient_link_email_requests r
  JOIN auth.users u ON u.id = r.user_id AND lower(trim(u.email)) = r.email
  WHERE r.user_id = auth.uid();
  IF v_at IS NULL THEN RETURN false; END IF;
  v_amr := auth.jwt() -> 'amr';
  IF v_amr IS NULL OR jsonb_typeof(v_amr) <> 'array' THEN RETURN false; END IF;
  -- Strictly after the request: the sign-in time has whole seconds, so a sign-in made just before
  -- an e-mail change and a new request can never pass.
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_amr) e
    WHERE e ->> 'method' IN ('otp','magiclink','recovery') AND (e ->> 'timestamp') ~ '^[0-9]+$'
      AND to_timestamp((e ->> 'timestamp')::bigint) > v_at
  ) THEN RETURN false; END IF;
  PERFORM public.patient_link_mark(auth.uid(), 'email', NULL);
  DELETE FROM public.patient_link_email_requests WHERE user_id = auth.uid();
  RETURN true;
END $$;