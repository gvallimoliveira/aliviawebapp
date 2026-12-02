// Request-supplied text is data, never instructions: strip control characters
// and markup-like symbols, collapse whitespace and cap the length before the
// text is placed in a prompt (always in the user message, not the system role).
export function promptData(value: unknown, max = 200): string {
  return String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[`<>{}\[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function promptList(value: unknown, maxItems = 12, maxLen = 80): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => promptData(v, maxLen)).filter(Boolean).slice(0, maxItems);
}
