CREATE OR REPLACE FUNCTION public.patient_link_existing_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_email text; v_uid uuid; v_created timestamptz;
BEGIN
  v_email := lower(trim(CASE TG_TABLE_NAME WHEN 'patients' THEN to_jsonb(NEW) ->> 'email' ELSE to_jsonb(NEW) ->> 'patient_email' END));
  IF v_email IS NULL OR v_email = '' THEN RETURN NEW; END IF;
  BEGIN
    v_uid := public.benefit_account_for_email(v_email);
    IF v_uid IS NULL THEN RETURN NEW; END IF;
    SELECT u.created_at INTO v_created FROM auth.users u WHERE u.id = v_uid;
    -- Only an account older than every record of this e-mail is linked on the spot; an account
    -- created after a record existed must prove the link (received link or care-team confirmation).
    IF NOT EXISTS (SELECT 1 FROM public.patients pt
                    WHERE lower(trim(pt.email)) = v_email AND pt.created_at < v_created)
       AND NOT EXISTS (SELECT 1 FROM public.assessments a
                        WHERE a.user_id IS NULL AND (a.professional_id IS NOT NULL OR a.clinic_id IS NOT NULL)
                          AND lower(trim(a.patient_email)) = v_email AND a.created_at < v_created) THEN
      PERFORM public.patient_link_mark(v_uid, 'existing', NULL);
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL; -- never block a clinical save
  END;
  RETURN NEW;
END $$;