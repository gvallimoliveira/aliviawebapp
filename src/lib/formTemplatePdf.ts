// Builds and delivers the PDF of an assessment filled with a form template.
import { supabase } from "@/integrations/supabase/client";
import { filledSections } from "@/lib/formTemplate";
import { signedFormTemplateFileUrl, type FormTemplate, type FormTemplateAssessment } from "@/lib/formTemplateData";

export async function buildFormTemplatePdf(opts: { template: FormTemplate; assessment: Pick<FormTemplateAssessment, "assessment_date" | "responses">; patientName: string; language: "pt" | "en" | "es" }): Promise<Blob> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("no_session");
  const [{ resolveResponsibleProfessional }, { generateFormTemplatePdfBlob }] = await Promise.all([
    import("@/lib/getResponsibleProfessional"),
    import("@/utils/generatePdf"),
  ]);
  const { data: own } = await supabase
    .from("professionals")
    .select("full_name, crefito, signature_image_url, is_student, active_profile_mode, student_institution, student_period, city")
    .eq("user_id", user.id)
    .maybeSingle();
  const professional = await resolveResponsibleProfessional({ userId: user.id, ownProfessional: own });
  const logoUrl = opts.template.logo_path ? await signedFormTemplateFileUrl(opts.template.logo_path) : null;
  return generateFormTemplatePdfBlob({
    documentTitle: opts.template.document_title || "",
    templateName: opts.template.name,
    patientName: opts.patientName,
    assessmentDate: opts.assessment.assessment_date,
    sections: filledSections(opts.template.schema, opts.assessment.responses, { assessmentDate: opts.assessment.assessment_date, lang: opts.language }),
    professional,
    logoUrl,
    language: opts.language,
  });
}

export function saveFormTemplatePdf(blob: Blob, patientName: string, day: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Avaliacao_${patientName.trim().replace(/\s+/g, "_")}_${day}.pdf`.replace(/[<>:"/\\|?*]/g, "_");
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
