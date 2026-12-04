/**
 * Sinal de dor da região tratada — regra única e determinística (sem IA) para
 * o semáforo do paciente, a conduta do dia do fisioterapeuta e o aviso de
 * agudização. Escala do check-in: 1 (sem dor) a 10.
 *
 * Ordem de decisão (a primeira que vale decide):
 *  1. dor >= 7                         → vermelho, sempre, com qualquer histórico
 *  2. subiu >= 3 e chegou em >= 5      → vermelho (salto)
 *  3. subiu ontem e hoje não cedeu     → vermelho se >= 5, amarelo (reduzir) se 4
 *  4. subiu >= 2 e chegou em >= 5      → amarelo (reduzir)
 *  5. subiu >= 2 e chegou em 4         → amarelo (manter, sem progredir)
 *  6. dor muscular tardia >= 6, dor <= 4 → amarelo (adaptação muscular)
 *  7. sono ruim com estresse/fadiga altos → amarelo (corpo mais sensível)
 *  8. dor >= 6 sem referência recente  → amarelo (manter, sem progredir)
 *  9. caso contrário                   → verde
 * A referência é a média da dor nos 7 dias anteriores ao check-in avaliado.
 * O valor de chegada pesa junto com a subida: 2→4 fica na faixa manejável,
 * 5→7 entra na faixa severa.
 */
export interface PainCheckin {
  checkin_date: string;
  pain?: number | null;
  soreness?: number | null;
  sleep?: number | null;
  stress?: number | null;
  fatigue?: number | null;
  readiness?: number | null;
}

export type PainLevel = "green" | "yellow" | "red";
export type PainReason = "severe" | "jump" | "not_settling" | "reduce" | "hold" | "doms" | "systemic" | "stable";
export type PainConduct = "protect" | "reduce" | "hold" | "go";
export type PainBand = "safe" | "moderate" | "severe";

export interface PainSignal {
  level: PainLevel;
  reason: PainReason;
  conduct: PainConduct;
  /** Dor da região tratada no check-in avaliado. */
  pain: number;
  /** Média dos 7 dias anteriores (1 casa); null sem histórico. */
  baseline: number | null;
  delta: number | null;
  band: PainBand;
  date: string;
  /** Dor muscular tardia alta com a região tratada na faixa manejável. */
  doms: boolean;
  /** Agudização a sinalizar ao profissional (vermelho ou amarelo de redução). */
  flare: boolean;
  /** Sem check-in com dor nos 21 dias anteriores: não há registro válido para comparar. */
  first: boolean;
  /** `first` por retomada: existem registros antigos, de antes da pausa, que não entram na comparação. */
  resumed: boolean;
}

export const PAIN_SEVERE = 7;
export const PAIN_MODERATE = 4;
const BASELINE_DAYS = 7;
/** Pausa que torna os registros anteriores irrelevantes: o próximo check-in volta a ser "primeiro registro". */
export const RESTART_GAP_DAYS = 21;

export const painBand = (pain: number): PainBand => (pain >= PAIN_SEVERE ? "severe" : pain >= PAIN_MODERATE ? "moderate" : "safe");

const day = (iso: string) => iso.slice(0, 10);
const shift = (iso: string, n: number): string => {
  const d = new Date(`${day(iso)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function baselineBefore(rows: PainCheckin[], date: string): number | null {
  const from = shift(date, -BASELINE_DAYS);
  const prior = rows.filter((c) => day(c.checkin_date) >= from && day(c.checkin_date) < date);
  if (!prior.length) return null;
  return Math.round((prior.reduce((s, c) => s + (c.pain as number), 0) / prior.length) * 10) / 10;
}

export function painSignal(checkins: PainCheckin[], opts: { today?: string; maxAgeDays?: number } = {}): PainSignal | null {
  const rows = checkins.filter((c) => c && typeof c.checkin_date === "string" && num(c.pain))
    .sort((a, b) => day(a.checkin_date).localeCompare(day(b.checkin_date)));
  const last = rows[rows.length - 1];
  if (!last) return null;
  const date = day(last.checkin_date);
  if (opts.today && typeof opts.maxAgeDays === "number" && date < shift(opts.today, -opts.maxAgeDays)) return null;

  const pain = last.pain as number;
  const baseline = baselineBefore(rows, date);
  const delta = baseline === null ? null : Math.round((pain - baseline) * 10) / 10;
  const band = painBand(pain);
  const doms = num(last.soreness) && last.soreness >= 6 && pain <= PAIN_MODERATE;

  const recentPrior = rows.some((c) => day(c.checkin_date) < date && day(c.checkin_date) >= shift(date, -RESTART_GAP_DAYS));
  const out = (level: PainLevel, reason: PainReason, conduct: PainConduct, ref = baseline): PainSignal => ({
    level, reason, conduct, pain, baseline: ref,
    delta: ref === null ? null : Math.round((pain - ref) * 10) / 10,
    band, date, doms, first: !recentPrior, resumed: !recentPrior && rows.length > 1,
    flare: level === "red" || reason === "reduce" || reason === "not_settling",
  });

  if (pain >= PAIN_SEVERE) return out("red", "severe", "protect");
  if (delta !== null && delta >= 3 && pain >= 5) return out("red", "jump", "protect");

  // Regra das 24 h: a dor subiu no check-in de ontem e hoje não cedeu.
  const prev = rows.find((c) => day(c.checkin_date) === shift(date, -1));
  if (prev) {
    const prevPain = prev.pain as number;
    const prevBase = baselineBefore(rows, day(prev.checkin_date));
    const raised = prevBase !== null && prevPain - prevBase >= 2 && prevPain >= PAIN_MODERATE;
    if (raised && pain >= prevPain) {
      return pain >= 5 ? out("red", "not_settling", "protect", prevBase) : out("yellow", "not_settling", "reduce", prevBase);
    }
  }

  if (delta !== null && delta >= 2 && pain >= 5) return out("yellow", "reduce", "reduce");
  if (delta !== null && delta >= 2 && pain >= PAIN_MODERATE) return out("yellow", "hold", "hold");
  if (doms) return out("yellow", "doms", "hold");
  const tired = (num(last.stress) && last.stress >= 7) || (num(last.fatigue) && last.fatigue >= 7);
  if (num(last.sleep) && last.sleep <= 4 && tired) return out("yellow", "systemic", "reduce");
  if (baseline === null && pain >= 6) return out("yellow", "hold", "hold");
  return out("green", "stable", "go");
}

/**
 * Dor alta que não cede — limite da orientação à distância. Vale quando, nos
 * 7 dias que terminam no último check-in, há 4+ dias com dor >= 7, os 3
 * check-ins mais recentes seguem em 7+ e a dor não caiu ao menos 2 pontos
 * desde o primeiro check-in da janela. Com queda em curso, ainda não se aplica.
 */
export interface PainPersistence { severeDays: number; answeredDays: number; windowDays: number }
export const PERSIST_WINDOW_DAYS = 7;
export const PERSIST_MIN_SEVERE_DAYS = 4;
const PERSIST_MIN_DROP = 2;

export function painPersistence(checkins: PainCheckin[], opts: { today?: string; maxAgeDays?: number } = {}): PainPersistence | null {
  const all = checkins.filter((c) => c && typeof c.checkin_date === "string" && num(c.pain))
    .sort((a, b) => day(a.checkin_date).localeCompare(day(b.checkin_date)));
  const last = all[all.length - 1];
  if (!last) return null;
  const date = day(last.checkin_date);
  if (opts.today && typeof opts.maxAgeDays === "number" && date < shift(opts.today, -opts.maxAgeDays)) return null;
  const from = shift(date, -(PERSIST_WINDOW_DAYS - 1));
  const rows = all.filter((c) => day(c.checkin_date) >= from);
  const pains = rows.map((c) => c.pain as number);
  const severeDays = pains.filter((p) => p >= PAIN_SEVERE).length;
  if (severeDays < PERSIST_MIN_SEVERE_DAYS) return null;
  if (pains.slice(-3).some((p) => p < PAIN_SEVERE)) return null;
  if (pains[0] - pains[pains.length - 1] >= PERSIST_MIN_DROP) return null;
  return { severeDays, answeredDays: rows.length, windowDays: PERSIST_WINDOW_DAYS };
}

/**
 * Orientação do dia para o paciente: o sinal de dor acima mais as regras de
 * dor muscular e de sono (decisão do Guilherme, 04/12). Vale a mais cautelosa;
 * no empate, a dor da região tratada decide, e o vermelho é sempre soberano.
 *  - dor muscular acima de 7 → só movimentação; 6 a 7 → mantém com menos séries; abaixo de 6 → liberado
 *  - sono abaixo de 4 → dia de recuperação; 4 ou 5 → só movimento leve; 6 ou mais → liberado
 * A Conduta do dia e a Diretriz da semana do profissional leem estas mesmas faixas de dor muscular
 * e sono (check-in de hoje), para não divergir do paciente; alertas e agudização seguem só em `painSignal`.
 */
export type DayReason = PainReason | "soreness_move" | "soreness_reduce" | "sleep_rest" | "sleep_light";
export type DayConduct = PainConduct | "rest" | "move";
export interface DayGuidance extends Omit<PainSignal, "reason" | "conduct"> {
  reason: DayReason;
  conduct: DayConduct;
  /** O que a dor muscular e o sono pediriam sozinhos (para explicar a leitura). */
  sorenessConduct: "move" | "reduce" | null;
  sleepConduct: "rest" | "move" | null;
}
export const SORENESS_MOVE_ABOVE = 7;
export const SORENESS_REDUCE_FROM = 6;
export const SLEEP_REST_BELOW = 4;
export const SLEEP_LIGHT_BELOW = 6;
/** O que a dor muscular e o sono de um check-in pedem sozinhos; não depende da dor da região tratada. */
export function scaleConducts(checkin?: PainCheckin | null): { sorenessConduct: "move" | "reduce" | null; sleepConduct: "rest" | "move" | null } {
  return {
    sorenessConduct: !num(checkin?.soreness) ? null : checkin.soreness > SORENESS_MOVE_ABOVE ? "move" : checkin.soreness >= SORENESS_REDUCE_FROM ? "reduce" : null,
    sleepConduct: !num(checkin?.sleep) ? null : checkin.sleep < SLEEP_REST_BELOW ? "rest" : checkin.sleep < SLEEP_LIGHT_BELOW ? "move" : null,
  };
}
const CONDUCT_RANK: Record<DayConduct, number> = { protect: 5, rest: 4, move: 3, reduce: 2, hold: 1, go: 0 };

export function dayGuidance(checkins: PainCheckin[], opts: { today?: string; maxAgeDays?: number } = {}): DayGuidance | null {
  const base = painSignal(checkins, opts);
  if (!base) return null;
  const last = checkins.filter((c) => c && typeof c.checkin_date === "string" && num(c.pain) && day(c.checkin_date) === base.date).pop();
  const { sorenessConduct, sleepConduct } = scaleConducts(last);
  // Os motivos antigos de dor muscular e de sono com estresse ficam cobertos pelas regras novas.
  const painOnly = base.reason === "doms" || base.reason === "systemic";
  let reason: DayReason = painOnly ? "stable" : base.reason;
  let conduct: DayConduct = painOnly ? "go" : base.conduct;
  let level: PainLevel = painOnly ? "green" : base.level;
  if (level !== "red") {
    const options: Array<[DayReason, DayConduct]> = [];
    if (sleepConduct) options.push([sleepConduct === "rest" ? "sleep_rest" : "sleep_light", sleepConduct]);
    if (sorenessConduct) options.push([sorenessConduct === "move" ? "soreness_move" : "soreness_reduce", sorenessConduct]);
    for (const [r, c] of options) {
      if (CONDUCT_RANK[c] > CONDUCT_RANK[conduct]) { reason = r; conduct = c; level = "yellow"; }
    }
  }
  return { ...base, reason, conduct, level, sorenessConduct, sleepConduct };
}
