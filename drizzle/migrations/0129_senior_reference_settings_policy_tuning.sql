DROP POLICY "Care team reads 60+ reference values" ON public.senior_reference_settings;
DROP POLICY "Clinical team creates 60+ reference values" ON public.senior_reference_settings;
DROP POLICY "Clinical team updates 60+ reference values" ON public.senior_reference_settings;

CREATE POLICY "Care team reads 60+ reference values"
ON public.senior_reference_settings FOR SELECT TO authenticated
USING (
  (clinic_id IS NOT NULL AND (public.is_clinic_clinician((select auth.uid()), clinic_id) OR public.can_manage_clinic((select auth.uid()), clinic_id)))
  OR (clinic_id IS NULL AND professional_id IN (
    SELECT p.id FROM public.professionals p WHERE p.user_id = (select auth.uid())
  ))
);

CREATE POLICY "Clinical team creates 60+ reference values"
ON public.senior_reference_settings FOR INSERT TO authenticated
WITH CHECK (
  updated_by = (select auth.uid()) AND (
    (clinic_id IS NOT NULL AND public.is_clinic_clinician((select auth.uid()), clinic_id))
    OR (clinic_id IS NULL AND professional_id IN (
      SELECT p.id FROM public.professionals p WHERE p.user_id = (select auth.uid())
    ))
  )
);

CREATE POLICY "Clinical team updates 60+ reference values"
ON public.senior_reference_settings FOR UPDATE TO authenticated
USING (
  (clinic_id IS NOT NULL AND public.is_clinic_clinician((select auth.uid()), clinic_id))
  OR (clinic_id IS NULL AND professional_id IN (
    SELECT p.id FROM public.professionals p WHERE p.user_id = (select auth.uid())
  ))
)
WITH CHECK (
  updated_by = (select auth.uid()) AND (
    (clinic_id IS NOT NULL AND public.is_clinic_clinician((select auth.uid()), clinic_id))
    OR (clinic_id IS NULL AND professional_id IN (
      SELECT p.id FROM public.professionals p WHERE p.user_id = (select auth.uid())
    ))
  )
);