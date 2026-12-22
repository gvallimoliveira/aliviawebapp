// Data access for private form templates. Everything here runs as the signed-in user:
// the database returns rows only to their owner with the feature enabled, so other accounts get nothing.
import { supabase } from "@/integrations/supabase/client";
import { normalizeSchema, type TemplateAttachment, type TemplateResponses, type TemplateSchema } from "@/lib/formTemplate";
import type { FactAssessment, FactPatient, ImportOrigins } from "@/lib/assessmentFactCatalog";
import type { ReportState } from "@/lib/formTemplateReport";

export const FORM_TEMPLATE_BUCKET = "private-assessment-files";

export interface FormTemplate {
  id: string;
  name: string;
  badge_label: string | null;
  document_title: string | null;
  logo_path: string | null;
  schema: TemplateSchema;
}
export interface FormTemplateInsights { summary: string; attention_points: string[]; missing_data: string[] }
export interface FormTemplateAssessment {
  id: string;
  template_id: string;
  patient_id: string;
  owner_id: string;
  assessment_date: string;
  responses: TemplateResponses;
  ai_enabled: boolean;
  ai_suggestions: FormTemplateInsights | null;
  ai_generated_at: string | null;
  updated_at: string;
  /** Aliv.iA assessment the imported answers were copied from. */
  source_assessment_id: string | null;
  imports: ImportOrigins;
  /** Text and visibility the professional set per report block. */
  report: ReportState;
}
export interface FormTemplateReportVersion { id: string; version: number; file_path: string; created_at: string }

const ASSESSMENT_COLUMNS = "id, template_id, patient_id, owner_id, assessment_date, responses, ai_enabled, ai_suggestions, ai_generated_at, updated_at, source_assessment_id, imports, report";

export async function canUseFormTemplates(): Promise<boolean> {
  const { data, error } = await supabase.rpc("can_use_private_templates");
  return !error && data === true;
}

export async function listFormTemplates(): Promise<FormTemplate[]> {
  const { data, error } = await supabase
    .from("private_assessment_templates")
    .select("id, name, badge_label, document_title, logo_path, schema")
    .eq("is_active", true)
    .order("created_at");
  if (error) throw error;
  return (data || []).map((t) => ({ ...t, schema: normalizeSchema(t.schema) }));
}

export async function listFormTemplateAssessments(patientId: string): Promise<FormTemplateAssessment[]> {
  const { data, error } = await supabase
    .from("private_assessments")
    .select(ASSESSMENT_COLUMNS)
    .eq("patient_id", patientId)
    .order("assessment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data || []) as unknown as FormTemplateAssessment[];
}

export async function createFormTemplateAssessment(input: { templateId: string; patientId: string; assessmentDate: string; responses: TemplateResponses }): Promise<FormTemplateAssessment> {
  const { data, error } = await supabase
    .from("private_assessments")
    .insert({ template_id: input.templateId, patient_id: input.patientId, assessment_date: input.assessmentDate, responses: input.responses as never })
    .select(ASSESSMENT_COLUMNS)
    .single();
  if (error) throw error;
  return data as unknown as FormTemplateAssessment;
}

export async function saveFormTemplateAssessment(id: string, patch: { responses?: TemplateResponses; assessment_date?: string; ai_enabled?: boolean; source_assessment_id?: string | null; imports?: ImportOrigins; report?: ReportState }): Promise<void> {
  const { data, error } = await supabase.from("private_assessments").update(patch as never).eq("id", id).select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("not_saved");
}

export async function deleteFormTemplateAssessment(assessment: Pick<FormTemplateAssessment, "id" | "owner_id">): Promise<void> {
  const folder = `${assessment.owner_id}/${assessment.id}`;
  const { data: files } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).list(folder, { limit: 200 });
  if (files && files.length > 0) await supabase.storage.from(FORM_TEMPLATE_BUCKET).remove(files.map((f) => `${folder}/${f.name}`));
  const { data, error } = await supabase.from("private_assessments").delete().eq("id", assessment.id).select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new Error("not_deleted");
}

const safeName = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_").slice(-80) || "arquivo";

export async function uploadFormTemplateFile(assessment: Pick<FormTemplateAssessment, "id" | "owner_id">, file: File): Promise<TemplateAttachment> {
  const path = `${assessment.owner_id}/${assessment.id}/${crypto.randomUUID()}-${safeName(file.name)}`;
  const { error } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).upload(path, file, { contentType: file.type || undefined });
  if (error) throw error;
  return { path, name: file.name, size: file.size, type: file.type };
}

export async function removeFormTemplateFile(path: string): Promise<void> {
  const { error } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).remove([path]);
  if (error) throw error;
}

export async function signedFormTemplateFileUrl(path: string, seconds = 120): Promise<string | null> {
  const { data } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).createSignedUrl(path, seconds);
  return data?.signedUrl || null;
}

export async function setFormTemplateLogo(template: Pick<FormTemplate, "id" | "logo_path">, ownerId: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const path = `${ownerId}/templates/${template.id}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).upload(path, file, { contentType: file.type || undefined });
  if (error) throw error;
  const { data, error: saveError } = await supabase.from("private_assessment_templates").update({ logo_path: path }).eq("id", template.id).select("id");
  if (saveError || !data?.length) throw saveError || new Error("not_saved");
  if (template.logo_path) await supabase.storage.from(FORM_TEMPLATE_BUCKET).remove([template.logo_path]);
  return path;
}

export async function requestFormTemplateInsights(assessmentId: string): Promise<{ suggestions: FormTemplateInsights; generated_at: string }> {
  const { data, error } = await supabase.functions.invoke("form-template-insights", { body: { assessmentId } });
  if (error) throw error;
  if (!data?.suggestions) throw new Error(data?.error || "ai_failed");
  return data;
}

/** The patient's own assessments, newest first, read under the caller's access rules. */
export async function listSourceAssessments(patientId: string): Promise<FactAssessment[]> {
  const { data, error } = await supabase
    .from("assessments")
    .select("id, created_at, pain_score, anamnesis_data")
    .eq("patient_id", patientId)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(20);
  if (error) throw error;
  return (data || []) as FactAssessment[];
}

export async function readFactPatient(patientId: string): Promise<FactPatient | null> {
  const { data, error } = await supabase.from("patients").select("occupation, schooling_years, marital_status, birthplace, living_situation").eq("id", patientId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function listReportVersions(assessmentId: string): Promise<FormTemplateReportVersion[]> {
  const { data, error } = await supabase.from("private_assessment_reports").select("id, version, file_path, created_at").eq("assessment_id", assessmentId).order("version", { ascending: false });
  if (error) throw error;
  return data || [];
}

/** Stores the issued PDF and records it as the next version; a failed record removes the orphan file. */
export async function saveReportVersion(assessment: Pick<FormTemplateAssessment, "id" | "owner_id">, blob: Blob, content: unknown): Promise<FormTemplateReportVersion> {
  const { data: last, error: readError } = await supabase.from("private_assessment_reports").select("version").eq("assessment_id", assessment.id).order("version", { ascending: false }).limit(1);
  if (readError) throw readError;
  const version = (last?.[0]?.version || 0) + 1;
  const path = `${assessment.owner_id}/${assessment.id}/relatorio-v${version}-${crypto.randomUUID().slice(0, 8)}.pdf`;
  const { error: uploadError } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).upload(path, blob, { contentType: "application/pdf" });
  if (uploadError) throw uploadError;
  const { data, error } = await supabase.from("private_assessment_reports").insert({ assessment_id: assessment.id, version, file_path: path, content: content as never }).select("id, version, file_path, created_at").single();
  if (error) { await supabase.storage.from(FORM_TEMPLATE_BUCKET).remove([path]); throw error; }
  return data;
}

export async function downloadFormTemplateFile(path: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(FORM_TEMPLATE_BUCKET).download(path);
  if (error || !data) throw error || new Error("not_found");
  return data;
}

export async function requestReportDraft(assessmentId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase.functions.invoke("form-template-report-draft", { body: { assessmentId } });
  if (error) throw error;
  if (!data?.drafts) throw new Error(data?.error || "ai_failed");
  return data.drafts;
}
