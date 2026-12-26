/** Birth dates are calendar days, never instants that shift with the viewer's timezone. */
export function formatPatientBirthDate(value: string, locale: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return value;
  return date.toLocaleDateString(locale, { timeZone: "UTC" });
}

/** Registration wins; assessment data is a fallback only for missing registration data. */
export function registeredBirthDate(registration?: string | null, assessment?: string | null): string | null {
  return registration || assessment || null;
}
