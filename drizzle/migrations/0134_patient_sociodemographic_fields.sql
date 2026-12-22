ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS schooling_years smallint,
  ADD COLUMN IF NOT EXISTS birthplace text,
  ADD COLUMN IF NOT EXISTS marital_status text,
  ADD COLUMN IF NOT EXISTS living_situation text;

COMMENT ON COLUMN public.patients.schooling_years IS 'Years of formal schooling (optional); also selects the cognitive screening reference.';
COMMENT ON COLUMN public.patients.birthplace IS 'Place of birth (optional, free text).';
COMMENT ON COLUMN public.patients.marital_status IS 'Optional: single, married, stable_union, divorced, widowed.';
COMMENT ON COLUMN public.patients.living_situation IS 'Who the patient lives with (optional, free text).';

CREATE OR REPLACE FUNCTION public.patients_validate_sociodemographic()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.schooling_years IS NOT NULL AND (NEW.schooling_years < 0 OR NEW.schooling_years > 40) THEN
    RAISE EXCEPTION 'schooling_years out of range';
  END IF;
  IF NEW.marital_status IS NOT NULL AND NEW.marital_status NOT IN ('single','married','stable_union','divorced','widowed') THEN
    RAISE EXCEPTION 'invalid marital_status';
  END IF;
  IF NEW.birthplace IS NOT NULL AND length(NEW.birthplace) > 120 THEN
    RAISE EXCEPTION 'birthplace too long';
  END IF;
  IF NEW.living_situation IS NOT NULL AND length(NEW.living_situation) > 200 THEN
    RAISE EXCEPTION 'living_situation too long';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS patients_validate_sociodemographic ON public.patients;
CREATE TRIGGER patients_validate_sociodemographic
  BEFORE INSERT OR UPDATE OF schooling_years, birthplace, marital_status, living_situation ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.patients_validate_sociodemographic();