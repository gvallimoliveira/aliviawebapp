/**
 * Cálculo local e determinístico de volume/intensidade de um programa HEP.
 * Volume = repetições totais (séries × reps); intensidade = esforço escolhido
 * pelo profissional em cada exercício (padrão moderado), nunca inferido das
 * repetições nem do tempo de isometria. Nunca consome IA.
 */

export type Intensity = "light" | "moderate" | "high";
export type VolumeLevel = "low" | "moderate" | "high";

export interface HepLoadItem {
  name: string;
  region: string;
  sets: string;
  reps: string;
  frequency: string;
  loadKg?: number | null;
  loadType?: string | null; // "kg" | "bodyweight" | "band"
  /** Objetivo da biblioteca: strengthening | stabilization | proprioception | mobility | stretching */
  category?: string | null;
  /** Esforço escolhido pelo profissional. Sem escolha (registros antigos) = moderado. */
  effort?: Intensity | string | null;
}

export interface ParsedItem extends HepLoadItem {
  setsN: number;
  repsN: number | null;
  holdS: number | null;
  perWeek: number;
  totalReps: number;
  volumeLoad: number; // séries × reps × kg
  tut: number; // séries × segundos
  tutLoad: number; // séries × segundos × kg
  intensity: Intensity | null;
  volume: VolumeLevel | null;
  weeklySets: number; // séries semanais EFETIVAS (já ponderadas pelo objetivo)
  durationMin: number;
  loadWeight: number; // 1 força, 0,5 estabilização, 0 mobilidade/flexibilidade
  effectiveSets: number;
}

const num = (v: string) => {
  const nums = (v || "").replace(",", ".").match(/\d+(\.\d+)?/g)?.map(Number) || [];
  if (!nums.length) return null;
  // "8-12" → média
  return nums.length >= 2 ? (nums[0] + nums[1]) / 2 : nums[0];
};

export function parseSets(v: string): number {
  const n = num(v);
  return n && n > 0 ? Math.round(n) : 0;
}

/** Retorna { reps } ou { hold } (segundos) conforme a escrita. */
export function parseReps(v: string): { reps: number | null; hold: number | null } {
  const s = (v || "").toLowerCase();
  const n = num(s);
  if (n == null) return { reps: null, hold: null };
  if (/min/.test(s)) return { reps: null, hold: n * 60 };
  if (/(\d\s*s\b|seg|sec|''|")/.test(s)) return { reps: null, hold: n };
  return { reps: n, hold: null };
}

export function parseFrequency(v: string): number {
  const s = (v || "").toLowerCase();
  if (/di[aá]ri|todos os dias|daily|7x/.test(s)) return 7;
  const n = num(s);
  if (n == null) return 3;
  if (/dia|day/.test(s) && !/semana|week/.test(s)) return 7;
  return Math.max(1, Math.min(7, Math.round(n)));
}

/** Esforço do exercício: só o que o profissional escolheu; ausente ou inválido = moderado. */
export function effortOf(v?: string | null): Intensity {
  return v === "light" || v === "high" ? v : "moderate";
}

/** Volume por exercício: total de repetições (isometria: séries como equivalente). */
export function volumeOf(totalReps: number, sets: number, isHold: boolean): VolumeLevel | null {
  if (isHold) return sets <= 2 ? "low" : sets <= 4 ? "moderate" : "high";
  if (!totalReps) return null;
  return totalReps <= 20 ? "low" : totalReps <= 45 ? "moderate" : "high";
}

/** Séries semanais por região: leve até 15, moderada de 16 a 29, alta a partir de 30. */
export function weeklyRegionVolume(sets: number): VolumeLevel {
  return sets < 16 ? "low" : sets < 30 ? "moderate" : "high";
}

/** Peso do objetivo na conta de carga: mobilidade/flexibilidade não contam; estabilização vale 0,5. */
export function loadWeightOf(category?: string | null): number {
  const c = (category || "").toLowerCase();
  if (/mobil|stretch|flexib|along/.test(c)) return 0;
  if (/stabil|estabil|propriocep/.test(c)) return 0.5;
  return 1;
}

/** Esforço alvo (sRPE) na faixa 5–9: leve ≤6, moderada ≤7,5, intensa ≤9. */
export const RPE_BY_INTENSITY: Record<Intensity, number> = { light: 5.5, moderate: 7, high: 8.5 };

/** Nível do microciclo a partir do esforço alvo. */
export function loadLevelFromTargetRpe(rpe: number): "low" | "moderate" | "high" {
  return rpe <= 6 ? "low" : rpe <= 7.5 ? "moderate" : "high";
}

const REST_S: Record<Intensity, number> = { high: 120, moderate: 60, light: 45 };

export function parseItem(it: HepLoadItem): ParsedItem {
  const setsN = parseSets(it.sets);
  const { reps, hold } = parseReps(it.reps);
  const perWeek = parseFrequency(it.frequency);
  const kg = it.loadType === "kg" && it.loadKg ? Number(it.loadKg) : 0;
  const totalReps = reps != null ? Math.round(setsN * reps) : 0;
  const tut = hold != null ? Math.round(setsN * hold) : 0;
  const intensity = setsN > 0 ? effortOf(it.effort) : null;
  const work = reps != null ? setsN * reps * 3 : tut;
  const rest = intensity ? Math.max(0, setsN - 1) * REST_S[intensity] : 0;
  const loadWeight = loadWeightOf(it.category);
  const effectiveSets = setsN * loadWeight;
  return {
    ...it,
    setsN,
    repsN: reps,
    holdS: hold,
    perWeek,
    totalReps,
    volumeLoad: Math.round(totalReps * kg),
    tut,
    tutLoad: Math.round(tut * kg),
    intensity,
    volume: volumeOf(totalReps, setsN, hold != null),
    weeklySets: effectiveSets * perWeek,
    durationMin: (work + rest) / 60,
    loadWeight,
    effectiveSets,
  };
}

export interface HepLoadSummary {
  items: ParsedItem[];
  byRegion: Array<{ region: string; totalReps: number; volumeLoad: number; tut: number; weeklySets: number; volume: VolumeLevel }>;
  totalReps: number;
  volumeLoad: number;
  tut: number;
  weeklySets: number;
  predominant: Intensity | null;
  hasHigh: boolean;
  sessionsPerWeek: number;
  durationMin: number;
  targetRpe: number | null;
}

export function summarizeHep(items: HepLoadItem[]): HepLoadSummary {
  const parsed = items.map(parseItem).filter((p) => p.setsN > 0);
  const map = new Map<string, HepLoadSummary["byRegion"][number]>();
  const setsByInt: Record<Intensity, number> = { light: 0, moderate: 0, high: 0 };
  for (const p of parsed) {
    const r = map.get(p.region) || { region: p.region, totalReps: 0, volumeLoad: 0, tut: 0, weeklySets: 0, volume: "low" as VolumeLevel };
    r.totalReps += p.totalReps;
    r.volumeLoad += p.volumeLoad;
    r.tut += p.tut;
    r.weeklySets += p.weeklySets;
    map.set(p.region, r);
    if (p.intensity) setsByInt[p.intensity] += p.effectiveSets;
  }
  const byRegion = [...map.values()]
    .filter((r) => r.weeklySets > 0)
    .map((r) => ({ ...r, volume: weeklyRegionVolume(r.weeklySets) }))
    .sort((a, b) => b.weeklySets - a.weeklySets);
  const totalSets = setsByInt.light + setsByInt.moderate + setsByInt.high;
  let predominant: Intensity | null = null;
  let targetRpe: number | null = null;
  if (totalSets > 0) {
    predominant = (["high", "moderate", "light"] as Intensity[]).reduce((a, b) => (setsByInt[b] > setsByInt[a] ? b : a));
    const w = (setsByInt.light * RPE_BY_INTENSITY.light + setsByInt.moderate * RPE_BY_INTENSITY.moderate + setsByInt.high * RPE_BY_INTENSITY.high) / totalSets;
    targetRpe = Math.min(9, Math.max(5, Math.round(w * 2) / 2));
  }
  const sessionsPerWeek = parsed.length ? Math.max(...parsed.map((p) => p.perWeek)) : 0;
  const durationMin = parsed.length ? Math.max(5, Math.round(parsed.reduce((s, p) => s + p.durationMin, 0) + 5)) : 0;
  return {
    items: parsed,
    byRegion,
    totalReps: parsed.reduce((s, p) => s + p.totalReps, 0),
    volumeLoad: parsed.reduce((s, p) => s + p.volumeLoad, 0),
    tut: parsed.reduce((s, p) => s + p.tut, 0),
    weeklySets: parsed.reduce((s, p) => s + p.weeklySets, 0),
    predominant,
    hasHigh: setsByInt.high > 0,
    sessionsPerWeek,
    durationMin,
    targetRpe,
  };
}

/** Distribui N sessões nos próximos 7 dias (a partir de hoje). */
export function spreadSessionDates(n: number, from = new Date()): string[] {
  const k = Math.max(0, Math.min(7, n));
  const out: string[] = [];
  for (let i = 0; i < k; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + Math.floor((i * 7) / k));
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  return out;
}

/** Aviso de coerência com a fase marcada do macrociclo (só sugestão). */
export function phaseWarning(phaseName: string | null | undefined, s: HepLoadSummary): string | null {
  if (!phaseName || !s.predominant) return null;
  const p = phaseName.toLowerCase();
  if (/cicatriza/.test(p) && s.hasHigh) return `Há estímulo de intensidade alta na fase "${phaseName}". Confira se é intencional.`;
  if (/(pot[eê]ncia|retorno)/.test(p) && s.predominant === "light" && !s.hasHigh)
    return `Programa só com estímulo leve na fase "${phaseName}". Pode estar abaixo do exigido.`;
  return null;
}

export function weeklyJump(prevSets: number, nextSets: number): number | null {
  if (!prevSets || !nextSets) return null;
  const pct = ((nextSets - prevSets) / prevSets) * 100;
  return pct > 10 ? Math.round(pct) : null;
}

/** Teto de aumento por região entre programas. Valor padrão, pendente de validação clínica. */
export const REGION_PROGRESSION_CAP_PCT = 10;
/** Aumento mínimo, em séries semanais efetivas, para o alerta por região. Pendente de validação clínica. */
export const REGION_PROGRESSION_MIN_SETS = 3;

/** Número em PT-BR (vírgula decimal). */
export const fmtPt = (n: number, digits = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });

export interface HepRegionDelta {
  region: string;
  prev: number;
  cur: number;
  /** null quando a região não existia no programa anterior. */
  pct: number | null;
  overCap: boolean;
}

export interface HepComparison {
  regions: HepRegionDelta[];
  minutes: { prev: number; cur: number };
  targetRpe: { prev: number | null; cur: number | null };
  added: string[];
  removed: string[];
}

const nameKey = (s: string) => (s || "").trim().toLowerCase();

/** Compara o programa atual com o anterior do mesmo paciente. Só descreve; nunca altera o programa. */
export function compareHep(prev: HepLoadSummary, cur: HepLoadSummary, capPct = REGION_PROGRESSION_CAP_PCT, minSets = REGION_PROGRESSION_MIN_SETS): HepComparison {
  const prevMap = new Map(prev.byRegion.map((r) => [r.region, r.weeklySets]));
  const curMap = new Map(cur.byRegion.map((r) => [r.region, r.weeklySets]));
  const regions: HepRegionDelta[] = [...new Set([...curMap.keys(), ...prevMap.keys()])].map((region) => {
    const p = prevMap.get(region) || 0;
    const c = curMap.get(region) || 0;
    const pct = p > 0 ? Math.round(((c - p) / p) * 100) : null;
    return { region, prev: p, cur: c, pct, overCap: pct != null && pct > capPct && c - p >= minSets };
  });
  const prevNames = new Set(prev.items.map((i) => nameKey(i.name)).filter(Boolean));
  const curNames = new Set(cur.items.map((i) => nameKey(i.name)).filter(Boolean));
  return {
    regions,
    minutes: { prev: prev.durationMin, cur: cur.durationMin },
    targetRpe: { prev: prev.targetRpe, cur: cur.targetRpe },
    added: cur.items.filter((i) => i.name && !prevNames.has(nameKey(i.name))).map((i) => i.name),
    removed: prev.items.filter((i) => i.name && !curNames.has(nameKey(i.name))).map((i) => i.name),
  };
}

/** Texto da variação de uma região em relação ao programa anterior. */
export function regionDeltaLabel(d: HepRegionDelta | undefined, hasPrevious: boolean, since = "o programa anterior"): string | null {
  if (!hasPrevious || !d) return null;
  if (d.pct == null) return since === "o programa anterior" ? "nova neste programa" : "nova nesta versão";
  if (d.pct === 0) return "sem mudança";
  return `${d.pct > 0 ? "+" : "−"}${Math.abs(d.pct)}% desde ${since}`;
}

/** Há alguma diferença de dose entre as duas prescrições? */
export function hepChanged(c: HepComparison): boolean {
  return c.regions.some((r) => r.prev !== r.cur) || c.minutes.prev !== c.minutes.cur || c.targetRpe.prev !== c.targetRpe.cur || c.added.length > 0 || c.removed.length > 0;
}

/** Item gravado em uma versão do programa (exercise_program_versions.snapshot). */
export interface HepSnapshotItem {
  name?: string | null;
  region?: string | null;
  category?: string | null;
  sets?: string | null;
  reps?: string | null;
  frequency?: string | null;
  load_kg?: number | null;
  load_type?: string | null;
  effort?: string | null;
}

export function summarizeSnapshot(items: HepSnapshotItem[] | null | undefined): HepLoadSummary {
  return summarizeHep((items || []).map((i) => ({
    name: i.name || "",
    region: i.region || "general",
    sets: i.sets || "",
    reps: i.reps || "",
    frequency: i.frequency || "",
    loadKg: i.load_kg ?? null,
    loadType: i.load_type ?? null,
    category: i.category ?? null,
    effort: i.effort ?? null,
  })));
}

export interface HepBaseline {
  kind: "version" | "program";
  /** Número da versão (kind = version). */
  versionNo?: number;
  /** Data ISO em que a referência foi salva. */
  date?: string | null;
  summary: HepLoadSummary;
}

/**
 * Escolhe a referência da comparação. Candidatos vêm do mais recente para o mais antigo
 * (versões do mesmo programa, depois o programa anterior do mesmo paciente).
 * Se a prescrição atual é idêntica ao mais recente (nada foi alterado desde o último
 * salvamento), compara com o que veio antes dele.
 */
export function pickBaseline(cur: HepLoadSummary, candidates: HepBaseline[]): HepBaseline | null {
  const list = candidates.filter((c) => c.summary.items.length > 0);
  if (!list.length) return null;
  if (list.length > 1 && !hepChanged(compareHep(list[0].summary, cur))) return list[1];
  return list[0];
}
