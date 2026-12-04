import { hasWeeklyDoseDirective, type WeeklyReview, type PlanPhase } from './weeklyProgression.ts';
import type { PainCheckin } from './painSignal.ts';

export type NarrativeViolation = 'dose' | 'diagnosis' | 'cause' | 'promise' | 'replaces_professional';
export type FallbackReason = NarrativeViolation | 'ai_unavailable' | 'invalid_format';
export const FALLBACK_REASONS: FallbackReason[] = ['dose', 'diagnosis', 'cause', 'promise', 'replaces_professional', 'ai_unavailable', 'invalid_format'];
type Lang = 'pt' | 'en' | 'es';

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const fields = (r: WeeklyReview) => [r.summary, ...Object.values(r.difi), ...Object.values(r.steps), r.pattern, r.rationale];

const CARE = '(?:fisioterapeuta|fisioterapia|profissional|consulta|avaliacao presencial|atendimento|medic[oa]|physio\\w*|physical therapist|professional|clinician|doctor|appointment|in-person|profesional|evaluacion presencial|atencion)';
const NEGATED = /(?:\b(?:nao|no|not|never|nunca|jamais|nem|sem|sin|without|cannot)\b|n't)\W*(?:\w+\W+){0,2}$/;
const OUTCOME = '(?:melhor\\w*|recuper\\w*|sarar\\w*|resolv\\w*|sem dor|livre de dor|improv\\w*|recover\\w*|heal\\w*|pain[- ]free|mejor\\w*|sanar\\w*|sin dolor|receber alta|discharg\\w*)';
const SPAN = '(?:em|en|in|within|dentro de|ate|hasta|by)\\s+(?:\\d+|um|uma|dois|duas|tres|quatro|pouc[oa]s|algu(?:ns|mas)|one|two|three|four|a few|un|una|dos|cuatro|poc[oa]s|un[oa]s)\\s*(?:(?:a|to|-)\\s*\\d+\\s*)?(?:semanas?|weeks?|mes(?:es)?|months?)\\b';
const RULES: Array<[NarrativeViolation, RegExp, boolean?]> = [
 ['diagnosis', /\bdiagnos/],
 ['cause', /\b(?:causad[oa]s?|causou|causam|causando|provocad[oa]s?|provocou|provocam|ocasionad[oa]s?|caused|causes|causing|causo|causan|provoco|provocan|triggered by|desencad\w+ por)\b/],
 ['cause', /\b(?:a causa|la causa|the cause|root cause|por causa d[aeo]s?|a origem d[aeo]|el origen de|a raiz d[aeo])\b/],
 ['cause', /\b(?:dor|dolor|pain)\b[^.!?]{0,50}\b(?:vem d[aeo]|viene de|comes from|e resultado d|es resultado d|is the result of|results from|devid[oa] a|debid[oa] a|due to|because of)\b/],
 ['promise', /\b(?:garant\w*|guarantee\w*|promet\w*|promis\w*|cura|curar\w*|curad[oa]|cure[ds]?|sarar\w*|melhorara|recuperara|desaparecera|mejorara|sanara)\b|100\s?%/],
 ['promise', /\b(?:vai|ira|vas a|va a|will|you'll)\s+(?:\w+\s){0,2}?(?:melhorar|sarar|passar|recuperar|ficar bo[ma]|desaparecer|sumir|mejorar|recuperarte|improve|recover|heal|get better|be pain[- ]free|resolve|disappear|go away)\b/],
 ['promise', new RegExp(`\\b${OUTCOME}\\b[^.!?]{0,60}\\b${SPAN}|\\b${SPAN}[^.!?]{0,60}\\b${OUTCOME}\\b`)],
 ['replaces_professional', new RegExp(`\\b(?:substitu\\w*|dispensa\\w*|replac\\w+|sustitu\\w*|reemplaz\\w*|instead of|no lugar d[aeo]|en lugar de)\\b[^.!?]{0,50}\\b${CARE}`), true],
 ['replaces_professional', new RegExp(`\\b(?:nao (?:precisa|necessita|e necessari[oa]|ha necessidade)|sem necessidade|no (?:necesitas|hace falta|es necesari[oa])|no need|don't need|do not need|without needing)\\b[^.!?]{0,40}\\b${CARE}`)],
];

/**
 * Text the AI may not hand a patient: dose commands, the word "diagnosis", claims about what causes the pain,
 * promises of improvement or of a time frame, and anything saying the review stands in for a physiotherapist.
 * "does not replace your physiotherapist" stays allowed (negated). Returns the first reason, or null.
 */
export function weeklyNarrativeViolation(review: WeeklyReview): NarrativeViolation | null {
 if (hasWeeklyDoseDirective(review)) return 'dose';
 const text = plain(fields(review).join(' . '));
 for (const [reason, rule, unlessNegated] of RULES) {
  const re = new RegExp(rule.source, 'g');
  for (let m = re.exec(text); m; m = re.exec(text)) {
   if (!unlessNegated || !NEGATED.test(text.slice(Math.max(0, m.index - 40), m.index))) return reason;
  }
 }
 return null;
}

const shift = (date: string, days: number) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const PHASE: Record<Lang, Record<string, string>> = {
 pt: { short_term: 'curto prazo', medium_term: 'médio prazo', long_term: 'longo prazo' },
 en: { short_term: 'short term', medium_term: 'medium term', long_term: 'long term' },
 es: { short_term: 'corto plazo', medium_term: 'mediano plazo', long_term: 'largo plazo' },
};
const T = {
 pt: {
  week: (n: number, min: number, max: number, avg: string, today: string) => `Nesta semana você respondeu ${n} check-in(s) em 7 dias. A dor da queixa ficou entre ${min} e ${max} de 10, com média ${avg}${today}.`,
  today: (p: number) => `; hoje você marcou ${p}`,
  prev: (avg: string, n: number) => ` Nos 7 dias anteriores, a média foi ${avg} em ${n} resposta(s).`,
  noPrev: ' Ainda não há respostas suficientes da semana anterior para comparar.',
  pain: (min: number, max: number) => `Dor da queixa informada por você: de ${min} a ${max} de 10 nesta semana. É o único item do D.I.F.I que o check-in registra.`,
  inhibition: 'Não medida pelo check-in. A ativação do músculo durante o movimento é observada pelo fisioterapeuta em exame presencial.',
  weakness: 'Não medida pelo check-in. A força é conferida com teste, e exercício feito não equivale a força recuperada.',
  disability: 'Não medida pelo check-in. A função no dia a dia é conferida por questionário e testes funcionais; pouca dor não mostra, sozinha, que a função voltou.',
  context: (p: string) => `Você informou que está na etapa "${p}" do seu plano. Isso é um relato seu, não uma liberação medida.`,
  criteria: 'Os critérios de mobilidade, força e função do método STEPS precisam de teste para serem conferidos. Com os check-ins, só é possível acompanhar a dor da queixa e como você se sentiu.',
  next: 'Na próxima semana, observe se a dor da queixa volta ao habitual em até 24 horas depois dos exercícios e mantenha o check-in diário, inclusive nos dias sem treino.',
  few: (n: number) => `Há ${n} dia(s) com dor e sono preenchidos nos últimos 14 dias. São necessários pelo menos 5 para descrever um padrão.`,
  split: (a: number, pa: string, b: number, pb: string) => `Nos últimos 14 dias, em ${a} dia(s) com sono até 4 a dor média foi ${pa}; nos outros ${b} dia(s) foi ${pb}. É só uma descrição dos seus registros: não mostra que uma coisa leva à outra.`,
  noSplit: (n: number, low: number) => `Nos ${n} dias com dor e sono preenchidos, o sono ficou até 4 em ${low} dia(s). Não há dias suficientes de cada tipo para comparar.`,
  focus: (e: string) => `"${e}" já faz parte da etapa que você informou e tem repetições definidas, por isso serve de referência. Qualquer mudança depende da orientação do dia.`,
  noFocus: 'Nenhum exercício desta etapa tem repetições definidas que sirvam de referência. Mantenha o plano como está salvo.',
 },
 en: {
  week: (n: number, min: number, max: number, avg: string, today: string) => `This week you answered ${n} check-in(s) in 7 days. Complaint pain stayed between ${min} and ${max} out of 10, averaging ${avg}${today}.`,
  today: (p: number) => `; today you marked ${p}`,
  prev: (avg: string, n: number) => ` In the 7 days before, the average was ${avg} over ${n} answer(s).`,
  noPrev: ' There are not enough answers from the previous week to compare yet.',
  pain: (min: number, max: number) => `Complaint pain reported by you: ${min} to ${max} out of 10 this week. It is the only D.I.F.I item the check-in records.`,
  inhibition: 'Not measured by the check-in. Muscle activation during movement is observed by a physiotherapist in person.',
  weakness: 'Not measured by the check-in. Strength is checked with a test, and a completed exercise is not the same as regained strength.',
  disability: 'Not measured by the check-in. Daily function is checked with a questionnaire and functional tests; low pain alone does not show that function is back.',
  context: (p: string) => `You reported being in the "${p}" stage of your plan. That is your report, not a measured clearance.`,
  criteria: 'The STEPS criteria for mobility, strength and function need a test to be checked. Check-ins only follow complaint pain and how you felt.',
  next: 'Next week, notice whether complaint pain returns to its usual level within 24 hours after the exercises, and keep the daily check-in, including on days without training.',
  few: (n: number) => `There are ${n} day(s) with both pain and sleep filled in over the last 14 days. At least 5 are needed to describe a pattern.`,
  split: (a: number, pa: string, b: number, pb: string) => `Over the last 14 days, on ${a} day(s) with sleep at 4 or below average pain was ${pa}; on the other ${b} day(s) it was ${pb}. This only describes your records: it does not show that one leads to the other.`,
  noSplit: (n: number, low: number) => `Across the ${n} days with pain and sleep filled in, sleep was 4 or below on ${low} day(s). There are not enough days of each kind to compare.`,
  focus: (e: string) => `"${e}" is already part of the stage you reported and has a set number of repetitions, so it serves as the reference. Any change depends on today's guidance.`,
  noFocus: 'No exercise in this stage has a set number of repetitions to use as a reference. Keep the plan as saved.',
 },
 es: {
  week: (n: number, min: number, max: number, avg: string, today: string) => `Esta semana respondiste ${n} check-in(s) en 7 días. El dolor de la queja estuvo entre ${min} y ${max} de 10, con promedio de ${avg}${today}.`,
  today: (p: number) => `; hoy marcaste ${p}`,
  prev: (avg: string, n: number) => ` En los 7 días anteriores, el promedio fue ${avg} en ${n} respuesta(s).`,
  noPrev: ' Todavía no hay respuestas suficientes de la semana anterior para comparar.',
  pain: (min: number, max: number) => `Dolor de la queja informado por ti: de ${min} a ${max} de 10 esta semana. Es el único punto del D.I.F.I que registra el check-in.`,
  inhibition: 'El check-in no la mide. La activación del músculo durante el movimiento la observa el fisioterapeuta en un examen presencial.',
  weakness: 'El check-in no la mide. La fuerza se comprueba con una prueba, y un ejercicio hecho no equivale a fuerza recuperada.',
  disability: 'El check-in no la mide. La función diaria se comprueba con cuestionario y pruebas funcionales; poco dolor no muestra, por sí solo, que la función volvió.',
  context: (p: string) => `Informaste que estás en la etapa "${p}" de tu plan. Es un relato tuyo, no una liberación medida.`,
  criteria: 'Los criterios de movilidad, fuerza y función del método STEPS necesitan una prueba para comprobarse. Con los check-ins solo se acompaña el dolor de la queja y cómo te sentiste.',
  next: 'La próxima semana, observa si el dolor de la queja vuelve a lo habitual en hasta 24 horas después de los ejercicios y mantén el check-in diario, incluso los días sin entrenamiento.',
  few: (n: number) => `Hay ${n} día(s) con dolor y sueño completados en los últimos 14 días. Se necesitan al menos 5 para describir un patrón.`,
  split: (a: number, pa: string, b: number, pb: string) => `En los últimos 14 días, en ${a} día(s) con sueño hasta 4 el dolor promedio fue ${pa}; en los otros ${b} día(s) fue ${pb}. Solo describe tus registros: no muestra que una cosa lleve a la otra.`,
  noSplit: (n: number, low: number) => `En los ${n} días con dolor y sueño completados, el sueño estuvo hasta 4 en ${low} día(s). No hay días suficientes de cada tipo para comparar.`,
  focus: (e: string) => `"${e}" ya forma parte de la etapa que informaste y tiene repeticiones definidas, por eso sirve de referencia. Cualquier cambio depende de la orientación del día.`,
  noFocus: 'Ningún ejercicio de esta etapa tiene repeticiones definidas que sirvan de referencia. Mantén el plan como está guardado.',
 },
};

/**
 * Plan B for the weekly review: fixed wording filled only with the patient's own check-in numbers.
 * Used when the AI is unavailable, answers in a broken format or has its text rejected. States what the
 * check-in does not measure instead of guessing, and never changes safety or dose (those stay in weeklyGuard/weeklyDose).
 */
export function buildFallbackReview(rows: PainCheckin[], today: string, phase: PlanPhase, language: Lang): WeeklyReview {
 const t = T[language];
 const fmt = (v: number) => { const s = (Math.round(v * 10) / 10).toFixed(1); return language === 'en' ? s : s.replace('.', ','); };
 const from = shift(today, -6);
 const past = rows.filter(r => r.checkin_date <= today && num(r.pain));
 const week = past.filter(r => r.checkin_date >= from);
 const prev = past.filter(r => r.checkin_date < from);
 const pains = week.map(r => r.pain as number);
 const min = pains.length ? Math.min(...pains) : 0; const max = pains.length ? Math.max(...pains) : 0;
 const todayPain = week.find(r => r.checkin_date === today)?.pain;
 const summary = t.week(pains.length, min, max, pains.length ? fmt(mean(pains)) : '-', num(todayPain) ? t.today(todayPain) : '')
  + (prev.length >= 3 ? t.prev(fmt(mean(prev.map(r => r.pain as number))), prev.length) : t.noPrev);
 const paired = past.filter(r => num(r.sleep));
 const low = paired.filter(r => (r.sleep as number) <= 4); const rest = paired.filter(r => (r.sleep as number) > 4);
 const pattern = paired.length < 5 ? t.few(paired.length)
  : low.length >= 2 && rest.length >= 2 ? t.split(low.length, fmt(mean(low.map(r => r.pain as number))), rest.length, fmt(mean(rest.map(r => r.pain as number))))
  : t.noSplit(paired.length, low.length);
 const focus = phase.exercises.find(e => /^(strength|strengthening|resistance|functional_strength)$/i.test(e.category) && /^\d{1,2}(?:\s*(?:repetições|repeticiones|reps|repetitions))?$/i.test(e.reps.trim()));
 return {
  summary,
  difi: { pain: t.pain(min, max), inhibition: t.inhibition, weakness: t.weakness, disability: t.disability },
  steps: { context: t.context(PHASE[language][phase.id] ?? phase.title), criteria: t.criteria, nextObservation: t.next },
  pattern, focusKey: focus?.key ?? null, rationale: focus ? t.focus(focus.name) : t.noFocus,
 };
}

const PARTICLES = new Set(['da', 'de', 'do', 'das', 'dos', 'del', 'los', 'las', 'van', 'von']);
/** Strips what could point at a person from sampled text: the account's own names, e-mails, links and long digit runs. */
export function redactNarrative<R extends Partial<WeeklyReview>>(review: R, names: Array<string | null | undefined>): R {
 const tokens = [...new Set(names.flatMap(n => (n ?? '').split(/\s+/)).map(s => s.replace(/[^\p{L}]/gu, '')).filter(s => s.length >= 3 && !PARTICLES.has(s.toLowerCase())))];
 const clean = (text: string) => {
  let out = text.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-mail]').replace(/https?:\/\/\S+/g, '[link]').replace(/[+(]?\d[\d\s().-]{7,}\d/g, '[número]');
  for (const token of tokens) out = out.replace(new RegExp(`(?<![\\p{L}])${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu'), '[nome]');
  return out;
 };
 const walk = (value: unknown): unknown => typeof value === 'string' ? clean(value)
  : value && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)])) : value;
 return walk(review) as R;
}
