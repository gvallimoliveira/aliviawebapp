/** Complete SARC-F only; the falls answer is the fifth item. */
export function sarcfTotal(a: Record<string, unknown>): number | null {
  const points: Record<string, number> = { none: 0, some: 1, a_lot: 2 };
  const falls: Record<string, number> = { none: 0, "1_3": 1, "4_plus": 2 };
  const values = [a.sarcfStrength, a.sarcfAssist, a.sarcfRise, a.sarcfClimb].map(v => points[String(v)]);
  const f = falls[String(a.falls12m)];
  return values.some(v => v == null) || f == null ? null : values.reduce((sum, n) => sum + n, 0) + f;
}