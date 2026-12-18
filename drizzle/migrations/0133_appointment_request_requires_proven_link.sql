CREATE OR REPLACE FUNCTION public.create_appointment_request(_kind text, _provider_id uuid, _date date, _time text, _period text, _notes text, _phone text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_id uuid; v_name text; v_email text; v_pending int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.get_my_care_providers() g WHERE g.kind = _kind AND g.provider_id = _provider_id) THEN
    RAISE EXCEPTION 'provider not linked';
  END IF;
  -- A booking request is a write the care team acts on: a matching e-mail alone never authorizes it,
  -- even with the account-confirmation switch off. Require a proven link or an assessment answered by this account.
  IF NOT public.patient_link_proven(auth.uid()) AND NOT EXISTS (
    SELECT 1 FROM public.assessments a
    WHERE a.user_id = auth.uid()
      AND ((_kind = 'clinic' AND a.clinic_id = _provider_id)
        OR (_kind = 'professional' AND a.clinic_id IS NULL AND a.professional_id = _provider_id))
  ) THEN
    RAISE EXCEPTION 'provider not linked';
  END IF;
  IF _date IS NULL OR _date < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'invalid date'; END IF;
  IF _time IS NOT NULL AND _time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN RAISE EXCEPTION 'invalid time'; END IF;
  SELECT count(*) INTO v_pending FROM public.appointment_requests WHERE patient_user_id = auth.uid() AND status = 'pending';
  IF v_pending >= 5 THEN RAISE EXCEPTION 'too many pending requests'; END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = auth.uid();
  SELECT COALESCE(NULLIF(trim(full_name),''), split_part(v_email,'@',1)) INTO v_name FROM public.profiles WHERE user_id = auth.uid();
  INSERT INTO public.appointment_requests (patient_user_id, patient_name, patient_email, patient_phone, clinic_id, professional_id,
    requested_date, requested_time, requested_period, notes)
  VALUES (auth.uid(), COALESCE(v_name, split_part(v_email,'@',1)), v_email, NULLIF(left(trim(_phone),30),''),
    CASE WHEN _kind = 'clinic' THEN _provider_id END, CASE WHEN _kind = 'professional' THEN _provider_id END,
    _date, _time, _period, NULLIF(left(trim(_notes),500),''))
  RETURNING id INTO v_id;
  RETURN v_id;
END $function$;