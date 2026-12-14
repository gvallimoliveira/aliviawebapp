CREATE TABLE public.senior_reference_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  professional_id uuid REFERENCES public.professionals(id) ON DELETE CASCADE,
  clinic_id uuid REFERENCES public.clinics(id) ON DELETE CASCADE,
  overrides jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT senior_reference_settings_scope CHECK (
    (clinic_id IS NOT NULL AND professional_id IS NULL) OR (clinic_id IS NULL AND professional_id IS NOT NULL)
  ),
  CONSTRAINT senior_reference_settings_overrides_object CHECK (
    jsonb_typeof(overrides) = 'object' AND pg_column_size(overrides) < 8000
  ),
  CONSTRAINT senior_reference_settings_clinic_key UNIQUE (clinic_id),
  CONSTRAINT senior_reference_settings_professional_key UNIQUE (professional_id)
);

COMMENT ON TABLE public.senior_reference_settings IS 'Módulo 60+: ajustes dos valores de referência por clínica ou por profissional autônomo. Guarda só o que difere do padrão do aplicativo.';

GRANT SELECT, INSERT, UPDATE ON public.senior_reference_settings TO authenticated;
GRANT ALL ON public.senior_reference_settings TO service_role;

ALTER TABLE public.senior_reference_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Care team reads 60+ reference values"
ON public.senior_reference_settings FOR SELECT TO authenticated
USING (
  (clinic_id IS NOT NULL AND (public.is_clinic_clinician(auth.uid(), clinic_id) OR public.can_manage_clinic(auth.uid(), clinic_id)))
  OR (clinic_id IS NULL AND EXISTS (
    SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid()
  ))
);

CREATE POLICY "Clinical team creates 60+ reference values"
ON public.senior_reference_settings FOR INSERT TO authenticated
WITH CHECK (
  updated_by = auth.uid() AND (
    (clinic_id IS NOT NULL AND public.is_clinic_clinician(auth.uid(), clinic_id))
    OR (clinic_id IS NULL AND EXISTS (
      SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid()
    ))
  )
);

CREATE POLICY "Clinical team updates 60+ reference values"
ON public.senior_reference_settings FOR UPDATE TO authenticated
USING (
  (clinic_id IS NOT NULL AND public.is_clinic_clinician(auth.uid(), clinic_id))
  OR (clinic_id IS NULL AND EXISTS (
    SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid()
  ))
)
WITH CHECK (
  updated_by = auth.uid() AND (
    (clinic_id IS NOT NULL AND public.is_clinic_clinician(auth.uid(), clinic_id))
    OR (clinic_id IS NULL AND EXISTS (
      SELECT 1 FROM public.professionals p WHERE p.id = professional_id AND p.user_id = auth.uid()
    ))
  )
);

CREATE TRIGGER senior_reference_settings_touch
BEFORE UPDATE ON public.senior_reference_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();