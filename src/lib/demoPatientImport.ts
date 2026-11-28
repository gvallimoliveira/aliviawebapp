/** Keep the uploaded specification intact; never rewrite its clinic or clinical fields. */
export async function readDemoPatientSpec(file: File, clinicId: string): Promise<unknown> {
  if (!file.name.toLowerCase().endsWith('.json')) throw new Error('showcase.import_format');
  if (file.size > 2_000_000) throw new Error('showcase.import_size');
  const body: unknown = JSON.parse(await file.text());
  if (!body || typeof body !== 'object' || Array.isArray(body) || !('clinic_id' in body) || body.clinic_id !== clinicId) {
    throw new Error('showcase.import_scope');
  }
  return body;
}

/** Function errors carry the complete server validation response, not just an HTTP summary. */
export async function demoPatientImportError(error: unknown): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error && error.context instanceof Response) {
    const response = error.context;
    try {
      const text = await response.clone().text();
      let detail = text;
      try { detail = JSON.stringify(JSON.parse(text), null, 2); } catch { /* retain raw response */ }
      if (detail) return `HTTP ${response.status}\n${detail}`;
    } catch { /* fall back to the original error */ }
  }
  return error instanceof Error ? error.message : typeof error === 'string' ? error : JSON.stringify(error, null, 2) ?? String(error);
}