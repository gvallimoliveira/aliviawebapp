export interface ReadinessScores {
  checkin_date?: string;
  soreness?: number | null;
  sleep?: number | null;
  stress?: number | null;
  fatigue?: number | null;
  readiness?: number | null;
  pain?: number | null;
}

/** Platform policy, not a validated clinical probability or clearance. */
const PAIN_FACTORS = [0.60, 0.35, 0.15, 0.05] as const;

/** Answered scores only; treated-area pain modulates the base at 7–10. */
export function readinessScore(c: ReadinessScores): number | null {
  const clamp = (v: number) => Math.min(10, Math.max(1, v));
  const answered = (v: number | null | undefined): v is number =>
    typeof v === "number" && Number.isFinite(v);
  const values = [c.readiness, c.sleep].filter(answered).map(clamp);
  values.push(...[c.soreness, c.stress, c.fatigue, c.pain]
    .filter(answered).map(v => 11 - clamp(v)));
  if (values.length === 0) return null;
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const base = Math.min(100, Math.max(0, ((avg - 1) / 9) * 100));
  if (!answered(c.pain) || c.pain < 7) return Math.round(base);
  const pain = Math.min(10, c.pain);
  const lower = Math.floor(pain);
  const factor = PAIN_FACTORS[lower - 7];
  if (factor === undefined) return Math.round(base);
  // Integer scales use the exact policy; decimals interpolate conservatively.
  const next = PAIN_FACTORS[Math.min(3, lower - 6)] ?? factor;
  return Math.round(base * (factor + (next - factor) * (pain - lower)));
}