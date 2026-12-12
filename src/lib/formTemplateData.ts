// Data access for private form templates. Everything here runs as the signed-in user:
// the database returns rows only to their owner with the feature enabled, so other accounts get nothing.
import { supabase } from "@/integrations/supabase/client";
import { normalizeSchema, type TemplateAttachment, type TemplateResponses, type TemplateSchema } from "@/lib/formTemplate";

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
}

const ASSESSMENT_COLUMNS = "id, template_id, patient_id, owner_id, assessment_date, responses, ai_enabled, ai_suggestions, ai_generated_at, updated_at";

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

export async function saveFormTemplateAssessment(id: string, patch: { responses?: TemplateResponses; assessment_date?: string; ai_enabled?: boolean }): Promise<void> {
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
