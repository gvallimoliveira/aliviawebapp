/** Shared numerical facts only: no AI, patient writes or inferred measurement protocol. */
export const factNumber = (raw: unknown): number | null => {
  if (raw == null || raw === "") return null;
  const text = String(raw).trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};
export function strengthFacts(value: unknown, trials: unknown) {
  const values = (Array.isArray(trials) ? trials : []).slice(0, 10)
    .map(t => factNumber(t?.value ?? t)).filter((v): v is number => v != null && v > 0);
  const registered = factNumber(value);
  const round = (v: number) => Math.round(v * 10) / 10;
  return {
    values, count: values.length || null,
    mean: values.length ? round(values.reduce((a, b) => a + b, 0) / values.length) : null,
    best: values.length ? round(Math.max(...values)) : registered != null && registered > 0 ? registered : null,
    registered: registered != null && registered > 0 ? registered : null,
  };
}
export function gripFacts(rows: unknown) {
  const matches = (Array.isArray(rows) ? rows : []).filter(r => /preens|handgrip|hand grip|\bgrip\b|prensi[oó]n|aperto de m[aã]o/i.test(r?.movement || ""));
  return matches.map(r => ({ movement: r.movement, left: strengthFacts(r.leftValue, r.leftTrials), right: strengthFacts(r.rightValue, r.rightTrials) }));
}
export function bestGrip(rows: unknown): number | null {
  const values = gripFacts(rows).flatMap(r => [r.left.best, r.right.best]).filter((v): v is number => v != null);
  return values.length ? Math.max(...values) : null;
}
export function balanceReading(balance: Record<string, unknown> | undefined, threshold = 10): "attention" | "clear" | "incomplete" {
  const stages = ["feetTogether", "semiTandem", "tandem"];
  if (stages.some(s => { const v = factNumber(balance?.[s]); return v != null && v < threshold; })) return "attention";
  return factNumber(balance?.tandem) != null && factNumber(balance?.tandem)! >= threshold ? "clear" : "incomplete";
}
/** Only explicit list separators; decimal commas in dosages do not become medicines. */
export function medicationList(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  return raw.split(/;|\n|,(?!\d)/).map(s => s.trim()).filter(Boolean);
}
/** Completed years at assessment day, using calendar dates rather than UTC birthdays. */
export function assessmentAge(birth: unknown, day: string): number | null {
  if (typeof birth !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birth) || !/^\d{4}-\d{2}-\d{2}/.test(day)) return null;
  const [y, m, d] = birth.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  const [ay, am, ad] = day.slice(0, 10).split("-").map(Number);
  const age = ay - y - (am < m || am === m && ad < d ? 1 : 0);
  return age >= 0 && age <= 120 ? age : null;
}