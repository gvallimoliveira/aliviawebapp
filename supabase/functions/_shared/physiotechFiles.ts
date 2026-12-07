export const MAX_REPORT_BYTES = 20 * 1024 * 1024;
const SOURCE_HOST = "ofjtgoobymkuujimtxoy.supabase.co";

export function reportSource(url: string): string {
  const u = new URL(url);
  if (u.protocol !== "https:" || u.hostname !== SOURCE_HOST || !u.pathname.startsWith("/storage/v1/object/")) {
    throw new Error("invalid_pdf_source");
  }
  return u.pathname.replace(/^\/storage\/v1\/object\/(sign|public|authenticated)\//, "");
}

export function patientFileKey(patient: { id: string; email?: string | null }) {
  return patient.email?.trim() || `patient:${patient.id}`;
}

export async function fetchReportPdf(url: string, fetcher: typeof fetch = fetch): Promise<Uint8Array> {
  reportSource(url);
  const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
  if (!response.ok || !response.body) throw new Error("pdf_unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_REPORT_BYTES) { await reader.cancel(); throw new Error("pdf_too_large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("invalid_pdf");
  return bytes;
}

export async function persistReportPdf(admin: any, patient: any, sender: string, url: string, examType: string, examDate: string, title: string | null) {
  const bytes = await fetchReportPdf(url);
  const prefix = patient.clinic_id ? `clinic/${patient.clinic_id}` : `pro/${patient.professional_id}`;
  const path = `${prefix}/${patient.id}/physiotech_${crypto.randomUUID()}.pdf`;
  const { error: uploadError } = await admin.storage.from("patient-files").upload(path, bytes, { contentType: "application/pdf" });
  if (uploadError) throw new Error("pdf_upload_failed");
  const { data, error } = await admin.from("patient_files").insert({
    patient_id: patient.id, patient_email: patientFileKey(patient), patient_name: patient.full_name,
    clinic_id: patient.clinic_id, professional_id: patient.clinic_id ? null : patient.professional_id,
    file_name: `PhysioTech_${examType}_${examDate.slice(0, 10)}.pdf`, file_path: path,
    file_size_bytes: bytes.length, mime_type: "application/pdf", uploaded_by: sender,
    description: `Laudo PhysioTech — ${title || examType}`,
  }).select("id").single();
  if (error || !data) {
    await admin.storage.from("patient-files").remove([path]);
    throw new Error("pdf_record_failed");
  }
  return { fileId: data.id as string, path };
}
/** Matches only this integration's persisted PDFs; other shared files keep their existing flow. */
export const isPhysiotechFilePath = (path: string) => /(?:^|\/)physiotech_[0-9a-f-]+\.pdf$/i.test(path);

/** Revocable compatibility links mirror both report and file read policies on every open. */
// deno-lint-ignore no-explicit-any
export async function physiotechSharerCanRead(admin: any, userId: string | null, filePath: string): Promise<boolean> {
  if (!userId) return false;
  const { data: account, error: authError } = await admin.auth.admin.getUserById(userId);
  if (authError || !account?.user || (account.user.banned_until && new Date(account.user.banned_until).getTime() > Date.now())) return false;
  const { data: file, error } = await admin.from("patient_files").select("id,clinic_id,professional_id").eq("file_path", filePath).maybeSingle();
  if (error || !file) return false;
  const { data: report, error: reportError } = await admin.from("physiotech_reports").select("patient_id").eq("file_id", file.id).maybeSingle();
  if (reportError || !report) return false;
  const { data: reportAllowed, error: reportAccessError } = await admin.rpc("can_access_patient", { _patient_id: report.patient_id, _user_id: userId });
  if (reportAccessError || reportAllowed !== true) return false;
  if (file.clinic_id) {
    const { data, error: accessError } = await admin.rpc("is_clinic_member", { _user_id: userId, _clinic_id: file.clinic_id });
    return !accessError && data === true;
  }
  if (!file.professional_id) return false;
  const { data: pro, error: proError } = await admin.from("professionals").select("user_id").eq("id", file.professional_id).maybeSingle();
  if (proError || pro?.user_id !== userId) return false;
  const { data: active, error: activeError } = await admin.rpc("has_active_pro_subscription", { _professional_id: file.professional_id });
  return !activeError && active === true;
}
