/** Old published clients expect JSON {ok,url}; use the existing revocable file relay, never signed storage. */
// deno-lint-ignore no-explicit-any
export async function legacyReportLink(caller: any, admin: any, fileId: string, userId: string, baseUrl: string): Promise<{ ok: true; url: string }> {
  const { data: file, error: readError } = await caller.from("patient_files").select("file_path").eq("id", fileId).single();
  if (readError || !file) throw new Error("forbidden");
  const slug = crypto.randomUUID().replace(/-/g, "");
  const { error } = await admin.from("short_links").insert({
    slug, bucket: "patient-files", file_path: file.file_path, created_by: userId,
    expires_at: new Date(Date.now() + 300_000).toISOString(),
  });
  if (error) throw new Error("pdf_unavailable");
  return { ok: true, url: `${baseUrl}/functions/v1/s/${slug}` };
}
