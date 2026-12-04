/**
 * Diretriz da semana (prontuário do profissional) — leitura determinística dos
 * últimos 7 dias de check-ins e sessões. Sem IA e sem créditos.
 *
 * Papel: a Conduta do dia responde "o que fazer hoje"; esta diretriz responde
 * "como foi a semana e o que isso sugere para a próxima". Ela nunca contradiz
 * a conduta de hoje (sinal que não é verde veta a sugestão de progredir) e
 * nunca altera fase, microciclo ou plano: é sempre sugestão ao fisioterapeuta.
 *
 * As regras de dor vêm só de `painSignal`/`painPersistence`; a dose, de
 * `adherenceByTrack`; a tendência de carga, de `acwr`/`acwrZone`.
 */
import { painSignal, scaleConducts, painPersistence, type PainCheckin } from "./painSignal";
import { acwr, addIsoDays, adherenceByTrack, localISODate, MACRO_PHASES, type DoseVerdict } from "./periodization";
import { acwrZone } from "./cardioSafety";

/** Mesmo mínimo da revisão semanal do paciente: 3 check-ins com dor em 7 dias. */
export const GUIDE_MIN_CHECKINS = 3;
/** Dor em até 3/10 nos 3 últimos check-ins: mesma faixa "manejável" do sinal de dor. */
export const GUIDE_SAFE_PAIN = 3;
/** Dias da semana com sono ruim + estresse/cansaço altos que pedem investigar o contexto. */
export const GUIDE_SENSITIVE_DAYS = 3;

export type GuideTone = "stop" | "reduce" | "hold" | "go" | "info";
export type GuideKey =
  | "collecting" | "persistent" | "protect" | "flare" | "overload" | "single_flare" | "today_caution"
  | "sensitive" | "load_rising" | "overdose" | "underdose" | "progress" | "observe" | "discharged";

export interface WeeklyGuide {
  key: GuideKey;
  tone: GuideTone;
  action: string;
  why: string;
  /** Check-ins com dor nos últimos 7 dias. */
  answered: number;
  pain: { avg: number | null; prevAvg: number | null; delta: number | null; peak: number | null };
  pattern: { flareDays: number; domsDays: number; sensitiveDays: number };
  dose: { verdict: DoseVerdict | null; ratio: number | null; planned: number; real: number; unanswered: number };
  load: { ratio: number | null; zone: string | null };
  steps: { phase: string | null; weeks: number | null; reference: number | null; exitCriteria: string | null; discharged: boolean; discuss: boolean };
  /** Dias desde a última avaliação: inibição, fraqueza e incapacidade só mudam ali. */
  assessmentDays: number | null;
}

/** Motivos do sinal de dor que a Conduta do dia trata como cautela na região tratada (dor muscular tardia e contexto ficam fora, como lá). */
const CAUTION_REASONS = ["reduce", "not_settling", "hold"];

const day = (iso: string) => iso.slice(0, 10);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${day(to)}T12:00:00Z`) - Date.parse(`${day(from)}T12:00:00Z`)) / 86_400_000);
const br = (n: number) => String(n).replace(".", ",");

export function weeklyClinicalGuide(opts: {
  checkins: PainCheckin[];
  entries: any[];
  sessions: any[];
  cycles?: any[];
  planStatus?: string | null;
  profile?: string | null;
  lastAssessmentAt?: string | null;
  today?: string;
}): WeeklyGuide {
  const today = opts.today ?? localISODate();
  const from = addIsoDays(today, -6);
  const rows = opts.checkins
    .filter((c) => c && typeof c.checkin_date === "string" && num(c.pain) && day(c.checkin_date) <= today)
    .sort((a, b) => day(a.checkin_date).localeCompare(day(b.checkin_date)));
  const week = rows.filter((c) => day(c.checkin_date) >= from);
  const prev = rows.filter((c) => day(c.checkin_date) >= addIsoDays(today, -13) && day(c.checkin_date) < from);
  const pains = week.map((c) => c.pain as number);
  const painAvg = avg(pains);
  const prevAvg = prev.length >= 2 ? avg(prev.map((c) => c.pain as number)) : null;

  // Cada dia da semana é lido pela regra única do sinal de dor, com o histórico até ele.
  let flareDays = 0, domsDays = 0, sensitiveDays = 0;
  week.forEach((c) => {
    const s = painSignal(rows.filter((r) => day(r.checkin_date) <= day(c.checkin_date)));
    if (!s) return;
    if (s.flare) flareDays++;
    else if (s.reason === "doms") domsDays++;
    else if (s.reason === "systemic") sensitiveDays++;
  });

  const adherence = adherenceByTrack(opts.entries, opts.sessions, from, today);
  const dose = {
    verdict: adherence.total.verdict, ratio: adherence.total.ratio,
    planned: adherence.total.planned, real: adherence.total.real, unanswered: adherence.unanswered.length,
  };
  const ratio = acwr(opts.entries, new Date(`${today}T12:00:00`));
  const zone = acwrZone(ratio, opts.profile);

  const current = (opts.cycles ?? []).find((c) => c.level === "macro" && c.is_current) ?? null;
  const since = current?.marked_current_at ?? current?.start_date ?? null;
  const weeks = since ? Math.max(0, Math.floor(daysBetween(since, today) / 7)) : null;
  const reference = current ? MACRO_PHASES.find((p) => p.name.toLowerCase() === String(current.name).toLowerCase())?.weeks ?? null : null;

  const todaySignal = painSignal(rows, { today, maxAgeDays: 2 });
  const persistent = painPersistence(rows, { today, maxAgeDays: 2 });
  // Dor muscular e sono do check-in de hoje, nas mesmas faixas da Conduta do dia e do paciente.
  const todayRow = opts.checkins.find((c) => c && typeof c.checkin_date === "string" && day(c.checkin_date) === today) ?? null;
  const dayToday = scaleConducts(todayRow);
  const lastThreeSafe = pains.length >= GUIDE_MIN_CHECKINS && pains.slice(-3).every((p) => p <= GUIDE_SAFE_PAIN);
  const painText = painAvg === null ? "" : `Dor média ${br(painAvg)}/10 na semana`;

  let key: GuideKey, tone: GuideTone, action: string, why: string;
  const set = (k: GuideKey, t: GuideTone, a: string, w: string) => { key = k; tone = t; action = a; why = w; };

  if (week.length < GUIDE_MIN_CHECKINS) {
    set("collecting", "info", "Dados insuficientes para a leitura da semana",
      `${week.length} de ${GUIDE_MIN_CHECKINS} check-ins com dor nos últimos 7 dias. Peça o check-in diário para liberar a diretriz.`);
  } else if (persistent) {
    set("persistent", "stop", "Reavalie presencialmente antes de qualquer progressão",
      `Dor 7 ou mais em ${persistent.severeDays} dos últimos ${persistent.windowDays} dias, sem queda de 2 pontos.`);
  } else if (todaySignal?.level === "red") {
    set("protect", "stop", "Semana sem progressão: proteja a região tratada",
      `O último check-in marcou dor ${todaySignal.pain}/10 com sinal vermelho. A conduta do dia prevalece.`);
  } else if (flareDays >= 2) {
    set("flare", "reduce", "Não progrida na próxima semana; volte à última dose tolerada",
      `${flareDays} dias com agudização da região tratada nos últimos 7 dias. ${painText}.`);
  } else if (zone === "danger") {
    set("overload", "reduce", "Segure o volume na próxima semana",
      `A carga subiu muito acima do habitual (ACWR ${ratio!.toFixed(2)}).`);
  } else if (flareDays === 1) {
    set("single_flare", "hold", "Mantenha a dose na próxima semana, sem progredir",
      `1 dia com agudização da região tratada nos últimos 7 dias. ${painText}.`);
  } else if (todaySignal && CAUTION_REASONS.includes(todaySignal.reason)) {
    set("today_caution", "hold", "Mantenha a dose: a conduta de hoje pede cautela",
      `O último check-in não liberou progressão (dor ${todaySignal.pain}/10). A conduta do dia prevalece sobre a leitura da semana.`);
  } else if (dayToday.sleepConduct || dayToday.sorenessConduct) {
    set("today_caution", "hold", "Mantenha a dose: a conduta de hoje pede cautela",
      `O check-in de hoje não liberou progressão (${[dayToday.sleepConduct ? `sono ${todayRow?.sleep}/10` : "", dayToday.sorenessConduct ? `dor muscular tardia ${todayRow?.soreness}/10` : ""].filter(Boolean).join(" e ")}). A conduta do dia prevalece sobre a leitura da semana.`);
  } else if (sensitiveDays >= GUIDE_SENSITIVE_DAYS) {
    set("sensitive", "hold", "Mantenha a dose e investigue sono, estresse e cansaço",
      `${sensitiveDays} dias com sono ruim e estresse ou cansaço altos, sem agudização da região tratada.`);
  } else if (zone === "caution") {
    set("load_rising", "hold", "Não acrescente carga nova na próxima semana",
      `A carga está subindo rápido (ACWR ${ratio!.toFixed(2)}).`);
  } else if (dose.verdict === "over") {
    set("overdose", "hold", "Mantenha o planejado: a dose percebida ficou acima do alvo",
      `Nas sessões respondidas, a dose percebida foi ${Math.round((dose.ratio ?? 0) * 100)}% da planejada.`);
  } else if (dose.verdict === "under") {
    set("underdose", "hold", "Consolide a dose planejada antes de progredir",
      `Nas sessões respondidas, a dose percebida foi ${Math.round((dose.ratio ?? 0) * 100)}% da planejada.`);
  } else if (lastThreeSafe) {
    set("progress", "go", "Sinais favoráveis a progredir até 10% na próxima semana",
      `${painText}, com os 3 últimos check-ins em até ${GUIDE_SAFE_PAIN}/10 e sem agudização${dose.verdict === "on_target" ? "; dose percebida dentro do alvo" : ""}.`);
  } else {
    set("observe", "hold", "Mantenha a dose e observe mais uma semana",
      `${painText}; os 3 últimos check-ins ainda não ficaram em até ${GUIDE_SAFE_PAIN}/10.`);
  }

  // Plano encerrado com alta: os alertas continuam valendo, mas não há o que progredir.
  if (opts.planStatus === "completed" && key! === "progress") {
    set("discharged", "info", "Semana estável após a alta",
      `${painText}, sem agudização. Sem sugestão de progressão: o plano está encerrado.`);
  }

  return {
    key: key!, tone: tone!, action: action!, why: why!,
    answered: week.length,
    pain: {
      avg: painAvg, prevAvg,
      delta: painAvg !== null && prevAvg !== null ? round1(painAvg - prevAvg) : null,
      peak: pains.length ? Math.max(...pains) : null,
    },
    pattern: { flareDays, domsDays, sensitiveDays },
    dose,
    load: { ratio, zone },
    steps: {
      phase: current?.name ?? null, weeks, reference,
      exitCriteria: current?.exit_criteria ?? null,
      discharged: opts.planStatus === "completed",
      discuss: key! === "progress" && weeks !== null && reference !== null && weeks >= reference,
    },
    assessmentDays: opts.lastAssessmentAt ? Math.max(0, daysBetween(opts.lastAssessmentAt, today)) : null,
  };
}
