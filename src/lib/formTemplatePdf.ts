import { signatureForDisplay } from "@/lib/cleanSignature";
// Builds and delivers the PDF of an assessment filled with a form template.
import { supabase } from "@/integrations/supabase/client";
import { filledSections } from "@/lib/formTemplate";
import type { ReportBlock, ReportFontRole, ReportLayout } from "@/lib/formTemplateReport";
import { downloadFormTemplateFile, signedFormTemplateFileUrl, type FormTemplate, type FormTemplateAssessment } from "@/lib/formTemplateData";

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

const asDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});
const measured = (dataUrl: string) => new Promise<{ dataUrl: string; w: number; h: number } | null>((resolve) => {
  const img = new Image();
  img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? { dataUrl, w: img.naturalWidth, h: img.naturalHeight } : null);
  img.onerror = () => resolve(null);
  img.src = dataUrl;
});
/** The council line follows the template's wording but always carries the issuing account's own registration. */
const issuerLine = (pattern: string, council: string) => (!council ? "" : pattern.includes("{conselho}") ? pattern.replace("{conselho}", council) : council);
const fontCache = new Map<string, Promise<string | null>>();
const fontData = (path: string) => {
  if (!fontCache.has(path)) fontCache.set(path, downloadFormTemplateFile(path).then(asDataUrl).then((url) => url.slice(url.indexOf(",") + 1)).catch(() => null));
  return fontCache.get(path)!;
};

/** The issued report in the template's own layout, signed by the account that issues it. Fonts and logo are read from the owner's private files. */
export async function buildFormTemplateReportPdf(opts: { template: FormTemplate; layout: ReportLayout; blocks: ReportBlock[]; language: "pt" | "en" | "es" }): Promise<Blob> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("no_session");
  const [{ resolveResponsibleProfessional }, { generateBrandedReportBlob }, { councilLabel }] = await Promise.all([
    import("@/lib/getResponsibleProfessional"),
    import("@/utils/formTemplateBrandedReport"),
    import("@/utils/professionalAssessmentReport"),
  ]);
  const { data: own } = await supabase
    .from("professionals")
    .select("full_name, crefito, signature_image_url, is_student, active_profile_mode, student_institution, student_period, city")
    .eq("user_id", user.id)
    .maybeSingle();
  const professional = await resolveResponsibleProfessional({ userId: user.id, ownProfessional: own });
  const roles = Object.entries(opts.layout.theme.fonts) as Array<[ReportFontRole, string]>;
  const [logo, signature, ...fontFiles] = await Promise.all([
    opts.template.logo_path ? downloadFormTemplateFile(opts.template.logo_path).then(asDataUrl).then(measured).catch(() => null) : null,
    professional?.signatureImageDataUrl ? measured(await signatureForDisplay(professional.signatureImageDataUrl)) : null,
    ...roles.map(([, path]) => fontData(path)),
  ]);
  const fonts: Partial<Record<ReportFontRole, string>> = {};
  roles.forEach(([role], i) => { if (fontFiles[i]) fonts[role] = fontFiles[i] as string; });
  return generateBrandedReportBlob({
    layout: opts.layout,
    blocks: opts.blocks.filter((b) => b.printed),
    issuer: professional?.name ? { name: professional.name, council: issuerLine(opts.layout.issuerLine, councilLabel(professional, opts.language)), city: professional.city } : null,
    signature,
    logo,
    fonts,
    language: opts.language,
  });
}

export function saveFormTemplatePdf(blob: Blob, patientName: string, day: string, prefix = "Avaliacao") {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${prefix}_${patientName.trim().replace(/\s+/g, "_")}_${day}.pdf`.replace(/[<>:"/\\|?*]/g, "_");
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
