/**
 * One CSV cell, safe to open in a spreadsheet: quotes are escaped and a value
 * that starts with a formula character (= + - @, tab or carriage return) gets
 * a leading apostrophe so it is shown as text instead of being executed.
 */
export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
