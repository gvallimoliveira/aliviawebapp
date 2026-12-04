import { dayGuidance, painPersistence, type PainCheckin } from './painSignal.ts';

export const WEEKLY_INTERVAL_MS = 7 * 86_400_000;
export const WEEKLY_MIN_CHECKINS = 3;
export type ReviewInput = { phaseId: string; tolerance: 'yes' | 'no' | 'unknown'; activity: string };
export type PlanExercise = { key: string; name: string; sets: string; reps: string; category: string; description: string };
export type PlanPhase = { id: string; title: string; exercises: PlanExercise[] };
export interface WeeklyReview {
 summary: string;
 difi: { pain: string; inhibition: string; weakness: string; disability: string };
 steps: { context: string; criteria: string; nextObservation: string };
 pattern: string;
 focusKey: string | null;
 rationale: string;
}
export function planPhases(plan: unknown): PlanPhase[] {
 if (!plan || typeof plan !== 'object') return [];
 const phases = (plan as { phases?: unknown }).phases;
 if (!Array.isArray(phases)) return [];
 return phases.filter(p => p && typeof p.id === 'string').slice(0, 6).map(p => ({
  id: p.id, title: String(p.title ?? p.name ?? p.id),
  exercises: (Array.isArray(p.exercises) ? p.exercises : []).slice(0, 20).map((e: Record<string, unknown>, i: number) => ({
   key: `${p.id}:${i}`, name: String(e.name ?? ''), sets: String(e.sets ?? ''), reps: String(e.reps ?? ''),
   category: String(e.category ?? ''), description: String(e.description ?? ''),
  })),
 }));
}
const shift = (date: string, days: number) => {
 const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
};
export function weeklyEligibility(rows: PainCheckin[], today: string, lastAt: string | null, single: boolean, used: boolean, paidAt: string | null, now = Date.now()) {
 const count = new Set(rows.filter(r => r.checkin_date >= shift(today,-6) && r.checkin_date <= today && typeof r.pain === 'number').map(r => r.checkin_date)).size;
 const nextAt = lastAt ? new Date(Date.parse(lastAt) + WEEKLY_INTERVAL_MS).toISOString() : null;
 const singleAt = paidAt ? new Date(Date.parse(paidAt) + 14 * 86_400_000).toISOString() : null;
 const reason = single && used ? 'single_used' : nextAt && now < Date.parse(nextAt) ? 'cooldown'
  : single && (!singleAt || now < Date.parse(singleAt)) ? 'single_wait'
  : count < WEEKLY_MIN_CHECKINS ? 'checkins' : !rows.some(r => r.checkin_date === today && typeof r.pain === 'number') ? 'today' : 'available';
 return { reason, count, nextAt, singleAt };
}
/** Recomputed on every view, not just when the AI generated a report. No AI text decides safety. */
export function weeklyGuard(rows: PainCheckin[], today: string, tolerance: ReviewInput['tolerance']) {
 const history = rows.filter(r => r.checkin_date <= today).sort((a,b)=>a.checkin_date.localeCompare(b.checkin_date));
 const signal = dayGuidance(history, { today, maxAgeDays: 0 });
 const persistent = painPersistence(history, { today, maxAgeDays: 0 });
 const week = history.filter(r => r.checkin_date >= shift(today,-6) && typeof r.pain === 'number');
 const recentSafe = week.length >= 3 && week.slice(-3).every(r => typeof r.pain === 'number' && r.pain <= 3);
 const reason = !signal ? 'today' : persistent ? 'persistent' : signal.conduct !== 'go' ? signal.conduct
  : tolerance === 'no' ? 'tolerance' : tolerance === 'unknown' ? 'unknown' : !recentSafe ? 'observe' : 'eligible';
 return { signal, reason, canProgress: reason === 'eligible' };
}
/**
 * One modest step on one existing strengthening exercise, never a phase change.
 * Without gym access: one more set, same repetitions. With gym access: fewer repetitions (8-10)
 * so the load can go up when the saved dose is in a higher repetition range; a dose already at
 * 8-10 or lower gets one more set instead.
 */
const REPS = /^(\d{1,2})(?:\s*(?:-|–|a|to)\s*(\d{1,2}))?(?:\s*(?:repetições|repeticiones|reps|repetitions))?$/i;
const SETS = /^(\d)(?:\s*(?:-|–|a|to)\s*(\d))?(?:\s*(?:séries|series|sets))?$/i;
export const LOAD_REPS = '8-10';
export function weeklyDose(exercises: PlanExercise[], focusKey: string | null, allowed: boolean, hasGym = false) {
 const e = exercises.find(e => e.key === focusKey);
 if (!e) return null;
 const keep = { exercise: e.name, sets: e.sets, before: e.reps, after: e.reps, setsAfter: e.sets, changed: false, mode: null as 'sets' | 'load' | null, key: e.key };
 const reps = e.reps.trim().match(REPS);
 const low = reps ? Number(reps[1]) : null;
 const strength = /^(strength|strengthening|resistance|functional_strength)$/i.test(e.category);
 if (!allowed || !strength || low === null || low < 5 || low > 30) return keep;
 if (hasGym && low >= 11) return { ...keep, after: LOAD_REPS, changed: true, mode: 'load' as const };
 const sets = e.sets.trim().match(SETS);
 if (!sets) return keep;
 const from = Number(sets[1]); const to = sets[2] ? Number(sets[2]) : null;
 if (from < 1 || (to ?? from) > 4) return keep;
 return { ...keep, setsAfter: to ? `${from + 1}-${to + 1}` : String(from + 1), changed: true, mode: 'sets' as const };
}

/** Four extraction paths; never completes a truncated clinical answer by inventing content. */
export function decodeWeeklyResponse(raw: unknown): unknown {
 const envelope = raw as { choices?: Array<{message?: {tool_calls?: Array<{function?:{arguments?:unknown}}>;content?:unknown}}> };
 const message=envelope?.choices?.[0]?.message;
 const candidate=message?.tool_calls?.[0]?.function?.arguments ?? message?.content ?? raw;
 if(candidate && typeof candidate==='object') return candidate; // structured object
 if(typeof candidate!=='string') throw new Error('empty_review');
 try {return JSON.parse(candidate);} catch { /* plain JSON */ }
 const fenced=candidate.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
 if(fenced) {try {return JSON.parse(fenced);} catch { /* markdown JSON */ }}
 let depth=0;let start=-1;let quoted=false;let escaped=false;
 for(let i=0;i<candidate.length;i++){
  const ch=candidate[i];
  if(start<0){if(ch!=='{')continue;start=i;depth=1;continue;}
  if(escaped){escaped=false;continue;}
  if(ch==='\\' && quoted){escaped=true;continue;}
  if(ch==='"'){quoted=!quoted;continue;}
  if(quoted)continue;
  if(ch==='{')depth++;
  if(ch==='}' && --depth===0) return JSON.parse(candidate.slice(start,i+1)); // balanced embedded JSON
 }
 throw new Error('invalid_review');
}

/** Narrative never carries dose commands: only the deterministic dosing block can prescribe a change. */
export function hasWeeklyDoseDirective(review: WeeklyReview): boolean {
 const text=[review.summary,...Object.values(review.difi),...Object.values(review.steps),review.pattern,review.rationale].join(' ');
 return /\b(?:aumente|aumentar|adicione|acrescente|increase|add|raise|aumenta|añade|incrementa)\b[^.!?]{0,60}\b(?:carga|dose|dosagem|repetiç|repeticion|repetitions|reps|sets|séries|series|load|weight|intensidade|intensity|intensidad)/i.test(text)
  || /(?:pode|podes|puedes|you can)\s+(?:progredir|avançar|progress|advance|progresar|avanzar)/i.test(text)
  || /(?:continuar com segurança|safe to continue|continuar con seguridad|resposta normal de adapta|normal adaptation response)/i.test(text);
}
