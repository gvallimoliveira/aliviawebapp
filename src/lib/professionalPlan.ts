/** An explicit assessment plan, separate from the authoritative STEPS step and AI exercise plans. */
export interface ProfessionalPlan {
  phase?: string;
  /** `ref` liga a meta ao campo medido que a originou (therapeuticGoals.ts); metas livres não têm. */
  goals: Array<{ goal: string; test: string; ref?: string }>;
  referrals?: string;
  reassessDate?: string;
}
/** Até cinco metas escolhidas pelo profissional; sugestões nunca entram automaticamente. */
export const PLAN_GOAL_LIMIT = 5;
export function readProfessionalPlan(raw: unknown): ProfessionalPlan {
  const r = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const text = (v: unknown, max = 2000) => typeof v === "string" ? v.trim().slice(0, max) : "";
  return {
    phase: ["1", "2", "3", "4", "5", "6", "maintenance"].includes(text(r.phase, 200)) ? text(r.phase, 200) : "",
    goals: (Array.isArray(r.goals) ? r.goals : []).slice(0, PLAN_GOAL_LIMIT).map(g => ({ goal: text(g?.goal, 500), test: text(g?.test, 200), ...(text(g?.ref, 160) ? { ref: text(g?.ref, 160) } : {}) })).filter(g => g.goal || g.test),
    referrals: text(r.referrals),
    reassessDate: /^\d{4}-\d{2}-\d{2}$/.test(text(r.reassessDate)) ? text(r.reassessDate) : "",
  };
}
export const hasProfessionalPlan = (raw: unknown): boolean => {
  const p = readProfessionalPlan(raw);
  return !!(p.phase || p.goals.length || p.referrals || p.reassessDate);
};
/** Filled professional goals take precedence, without deleting the saved impression's objectives.
 * A phase, referral, test-only row or empty draft is not a therapeutic goal. */
export function fallbackImpressionObjectives(plan: unknown, objectives: unknown): string[] {
  if (readProfessionalPlan(plan).goals.some(g => g.goal.trim())) return [];
  return Array.isArray(objectives) ? objectives
    .filter((o): o is string => typeof o === "string" && !!o.trim())
    .map(o => o.trim().charAt(0).toUpperCase() + o.trim().slice(1)) : [];
}
/** Names of what this assessment actually measured (questionnaires, mobility, strength), for goal/test suggestions; never invents a test. */
export function measuredTestNames(input: { questionnaires?: unknown; rom?: unknown; strength?: unknown; extra?: unknown[] }): string[] {
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const filled = (r: any) => [r?.leftValue, r?.rightValue, r?.singleValue].some(v => String(v ?? "").trim()) || list(r?.leftTrials).length > 0 || list(r?.rightTrials).length > 0;
  const names = [
    ...list(input.questionnaires).map((q: any) => q?.percentageScore != null || q?.totalScore != null ? q?.questionnaireName || q?.questionnaireId : ""),
    ...list(input.rom).filter(filled).map((r: any) => r?.joint),
    ...list(input.strength).filter(filled).map((r: any) => r?.movement),
    ...list(input.extra),
  ].map(n => (typeof n === "string" ? n.trim().slice(0, 200) : "")).filter(Boolean);
  return Array.from(new Set(names)).slice(0, 40);
}
