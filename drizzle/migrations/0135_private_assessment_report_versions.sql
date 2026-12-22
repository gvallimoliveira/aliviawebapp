ALTER TABLE public.private_assessments
  ADD COLUMN source_assessment_id uuid REFERENCES public.assessments(id) ON DELETE SET NULL,
  ADD COLUMN imports jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN report jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX private_assessments_source_idx ON public.private_assessments (source_assessment_id);

CREATE TABLE public.private_assessment_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.private_assessments(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  version integer NOT NULL CHECK (version > 0),
  file_path text NOT NULL,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, version)
);
CREATE INDEX private_assessment_reports_owner_idx ON public.private_assessment_reports (owner_id);
GRANT SELECT, INSERT, DELETE ON public.private_assessment_reports TO authenticated;
GRANT ALL ON public.private_assessment_reports TO service_role;
ALTER TABLE public.private_assessment_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner reads private report versions" ON public.private_assessment_reports FOR SELECT TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));
CREATE POLICY "Owner creates private report versions" ON public.private_assessment_reports FOR INSERT TO authenticated
WITH CHECK (
  owner_id = (select auth.uid()) AND (select public.can_use_private_templates())
  AND assessment_id IN (SELECT a.id FROM public.private_assessments a WHERE a.owner_id = (select auth.uid()))
  AND file_path LIKE (select auth.uid())::text || '/' || assessment_id::text || '/%'
);
CREATE POLICY "Owner deletes private report versions" ON public.private_assessment_reports FOR DELETE TO authenticated
USING (owner_id = (select auth.uid()) AND (select public.can_use_private_templates()));
COMMENT ON TABLE public.private_assessment_reports IS 'Issued versions of a private assessment report. Owner-only; rows are immutable (no UPDATE grant or policy).';