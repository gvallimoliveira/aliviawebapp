CREATE TABLE public.private_template_access (
  user_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.private_template_access TO service_role;
ALTER TABLE public.private_template_access ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.private_template_access IS 'Accounts allowed to use private assessment templates. Service-only: no policy on purpose.';

CREATE OR REPLACE FUNCTION public.can_use_private_templates()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.private_template_access a WHERE a.user_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.can_use_private_templates() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_use_private_templates() TO authenticated, service_role;

CREATE TABLE public.private_assessment_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  badge_label text,
  document_title text,
  schema jsonb NOT NULL DEFAULT '{"sections":[]}'::jsonb,
  logo_path text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX private_assessment_templates_owner_idx ON public.private_assessment_templates (owner_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.private_assessment_templates TO authenticated;
GRANT ALL ON public.private_assessment_templates TO service_role;
ALTER TABLE public.private_assessment_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner reads private templates" ON public.private_assessment_templates FOR SELECT TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));
CREATE POLICY "Owner creates private templates" ON public.private_assessment_templates FOR INSERT TO authenticated
WITH CHECK (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));
CREATE POLICY "Owner updates private templates" ON public.private_assessment_templates FOR UPDATE TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()))
WITH CHECK (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));
CREATE POLICY "Owner deletes private templates" ON public.private_assessment_templates FOR DELETE TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));

CREATE TRIGGER private_assessment_templates_updated BEFORE UPDATE ON public.private_assessment_templates
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.private_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.private_assessment_templates(id) ON DELETE RESTRICT,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  assessment_date date NOT NULL,
  responses jsonb NOT NULL DEFAULT '{}'::jsonb,
  ai_enabled boolean NOT NULL DEFAULT false,
  ai_suggestions jsonb,
  ai_generated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX private_assessments_owner_patient_idx ON public.private_assessments (owner_id, patient_id, assessment_date DESC);
CREATE INDEX private_assessments_patient_idx ON public.private_assessments (patient_id);
CREATE INDEX private_assessments_template_idx ON public.private_assessments (template_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.private_assessments TO authenticated;
GRANT ALL ON public.private_assessments TO service_role;
ALTER TABLE public.private_assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner reads private assessments" ON public.private_assessments FOR SELECT TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));
CREATE POLICY "Owner creates private assessments" ON public.private_assessments FOR INSERT TO authenticated
WITH CHECK (
  owner_id = (select auth.uid()) AND (select public.can_use_private_templates())
  AND public.can_access_patient(patient_id, (select auth.uid()))
  AND template_id IN (SELECT t.id FROM public.private_assessment_templates t WHERE t.owner_id = (select auth.uid()))
);
CREATE POLICY "Owner updates private assessments" ON public.private_assessments FOR UPDATE TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()))
WITH CHECK (
  owner_id = (select auth.uid()) AND (select public.can_use_private_templates())
  AND public.can_access_patient(patient_id, (select auth.uid()))
  AND template_id IN (SELECT t.id FROM public.private_assessment_templates t WHERE t.owner_id = (select auth.uid()))
);
CREATE POLICY "Owner deletes private assessments" ON public.private_assessments FOR DELETE TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));

CREATE TRIGGER private_assessments_updated BEFORE UPDATE ON public.private_assessments
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Private assessment files owner read" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'private-assessment-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.can_use_private_templates()));
CREATE POLICY "Private assessment files owner insert" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'private-assessment-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.can_use_private_templates()));
CREATE POLICY "Private assessment files owner update" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'private-assessment-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.can_use_private_templates()))
WITH CHECK (bucket_id = 'private-assessment-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.can_use_private_templates()));
CREATE POLICY "Private assessment files owner delete" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'private-assessment-files' AND (storage.foldername(name))[1] = (select auth.uid())::text AND (select public.can_use_private_templates()));