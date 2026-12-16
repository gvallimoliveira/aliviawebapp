/** An explicit assessment plan, separate from the authoritative STEPS step and AI exercise plans. */
export interface ProfessionalPlan {
  phase?: string;
  goals: Array<{ goal: string; test: string }>;
  referrals?: string;
  reassessDate?: string;
}
export function readProfessionalPlan(raw: unknown): ProfessionalPlan {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const text = (v: unknown, max = 2000) => typeof v === "string" ? v.trim().slice(0, max) : "";
  return {
    phase: ["1", "2", "3", "4", "5", "6", "maintenance"].includes(text(r.phase, 200)) ? text(r.phase, 200) : "",
    goals: (Array.isArray(r.goals) ? r.goals : []).slice(0, 3).map(g => ({ goal: text(g?.goal, 500), test: text(g?.test, 200) })).filter(g => g.goal || g.test),
    referrals: text(r.referrals),
    reassessDate: /^\d{4}-\d{2}-\d{2}$/.test(text(r.reassessDate)) ? text(r.reassessDate) : "",
  };
}
export const hasProfessionalPlan = (raw: unknown): boolean => {
  const p = readProfessionalPlan(raw);
  return !!(p.phase || p.goals.length || p.referrals || p.reassessDate);
};