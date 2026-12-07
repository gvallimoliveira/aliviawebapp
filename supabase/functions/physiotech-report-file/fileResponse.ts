/** Each request rechecks the clinical file under the caller's session. No bearer URL escapes. */
// deno-lint-ignore no-explicit-any
export async function authorizedReportFileResponse(caller: any, fileId: string, cors: Record<string, string>): Promise<Response> {
  const jsonError = (error: string, status: number) => new Response(JSON.stringify({ error }), {
    status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "private, no-store" },
  });
  const { data: file, error: readError } = await caller.from("patient_files").select("file_path").eq("id", fileId).single();
  if (readError || !file) return jsonError("forbidden", 403);
  // Storage download also evaluates the current caller's access, instead of minting a signed capability.
  const { data: blob, error } = await caller.storage.from("patient-files").download(file.file_path);
  if (error || !blob) return jsonError("pdf_unavailable", 403);
  const name = file.file_path.split("/").pop()?.replace(/[^\w.\-]+/g, "_") || "laudo.pdf";
  return new Response(blob.stream(), { headers: {
    ...cors, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`,
    "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  } });
}
