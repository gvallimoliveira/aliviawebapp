/**
 * Scored instruments and structured exam descriptors of the 60+ module.
 * Pure and shared by screen, report and server. An instrument is data (items,
 * points per level, reading bands), so another definition can be supplied
 * without new code. Nothing here is required: unanswered stays blank and a
 * total exists only when every item was answered.
 */
export interface InstrumentLevel { value: string; points: number; label?: string }
export interface InstrumentItem { id: string; levels: InstrumentLevel[]; label?: string }
export interface InstrumentBand { id: string; min: number; max: number; label?: string }
export interface InstrumentDef { id: string; version: string; source: string; items: InstrumentItem[]; bands: InstrumentBand[] }
export type InstrumentAnswers = Record<string, string>;

const levels = (pairs: Array<[string, number]>): InstrumentLevel[] => pairs.map(([value, points]) => ({ value, points }));

/** Katz index of basic activities of daily living: 6 items, 1 point per independent activity. */
export const KATZ_DEF: InstrumentDef = {
  id: "katz",
  version: "katz-6",
  source: "Katz et al., 1963 · Lino et al., 2008",
  items: ["bath", "dress", "toilet", "transfer", "continence", "feed"].map((id) => ({ id, levels: levels([["independent", 1], ["dependent", 0]]) })),
  bands: [{ id: "independent", min: 6, max: 6 }, { id: "moderate", min: 3, max: 5 }, { id: "severe", min: 0, max: 2 }],
};

/** Lawton instrumental activities, Brazilian 7-item version: 3 points per independent activity (7 to 21). */
export const LAWTON_DEF: InstrumentDef = {
  id: "lawton",
  version: "lawton-br-7",
  source: "Lawton & Brody, 1969 · Santos & Virtuoso Jr., 2008",
  items: ["phone", "transport", "shopping", "meals", "housework", "meds", "money"].map((id) => ({ id, levels: levels([["independent", 3], ["partial", 2], ["dependent", 1]]) })),
  bands: [{ id: "independent", min: 21, max: 21 }, { id: "partial", min: 8, max: 20 }, { id: "dependent", min: 7, max: 7 }],
};

export interface InstrumentResult {
  answered: number;
  items: number;
  /** Only with every item answered. */
  total: number | null;
  min: number;
  max: number;
  band: string | null;
}

const pointsOf = (item: InstrumentItem, value: unknown): number | null => {
  const level = item.levels.find((l) => l.value === value);
  return level ? level.points : null;
};

export function instrumentScore(def: InstrumentDef, answers: InstrumentAnswers | null | undefined): InstrumentResult {
  const points = def.items.map((item) => pointsOf(item, answers?.[item.id]));
  const answered = points.filter((p) => p != null).length;
  const complete = answered === def.items.length && answered > 0;
  const total = complete ? points.reduce<number>((sum, p) => sum + (p as number), 0) : null;
  const range = (pick: (...n: number[]) => number) => def.items.reduce((sum, item) => sum + pick(...item.levels.map((l) => l.points)), 0);
  const band = total == null ? null : def.bands.find((b) => total >= b.min && total <= b.max)?.id ?? null;
  return { answered, items: def.items.length, total, min: range(Math.min), max: range(Math.max), band };
}

/** Keeps only answers that exist in the definition. */
export function cleanInstrument(def: InstrumentDef, answers: unknown): InstrumentAnswers {
  const out: InstrumentAnswers = {};
  if (!answers || typeof answers !== "object") return out;
  for (const item of def.items) {
    const value = (answers as Record<string, unknown>)[item.id];
    if (pointsOf(item, value) != null) out[item.id] = value as string;
  }
  return out;
}

// ── MEEM: domain scores only. The questions are copyrighted and never enter the app. ──
export const MEEM_DOMAINS = [
  { id: "timeOrientation", max: 5 },
  { id: "placeOrientation", max: 5 },
  { id: "registration", max: 3 },
  { id: "attention", max: 5 },
  { id: "recall", max: 3 },
  { id: "language", max: 8 },
  { id: "praxis", max: 1 },
] as const;
export type MeemDomainId = (typeof MEEM_DOMAINS)[number]["id"];
export type MeemDomains = Partial<Record<MeemDomainId, number | null>>;

const whole = (v: unknown, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.round(v)) : null;

export function cleanMeemDomains(domains: unknown): Partial<Record<MeemDomainId, number>> {
  const out: Partial<Record<MeemDomainId, number>> = {};
  if (!domains || typeof domains !== "object") return out;
  for (const d of MEEM_DOMAINS) {
    const v = whole((domains as Record<string, unknown>)[d.id], d.max);
    if (v != null) out[d.id] = v;
  }
  return out;
}

/** Sum of the seven domains (0 to 30); null while any domain is blank. */
export function meemTotal(domains: unknown): { filled: number; total: number | null } {
  const clean = cleanMeemDomains(domains);
  const filled = Object.keys(clean).length;
  return { filled, total: filled === MEEM_DOMAINS.length ? Object.values(clean).reduce((s, n) => s + (n as number), 0) : null };
}

export type MeemSchoolingBand = "illiterate" | "y1_4" | "y5_8" | "y9_11" | "y12_plus";
/** Schooling bands of Brucki et al., 2003. Unknown schooling gives no band, so no reading. */
export function meemSchoolingBand(years: unknown): MeemSchoolingBand | null {
  if (typeof years !== "number" || !Number.isFinite(years) || years < 0) return null;
  if (years < 1) return "illiterate";
  if (years <= 4) return "y1_4";
  if (years <= 8) return "y5_8";
  if (years <= 11) return "y9_11";
  return "y12_plus";
}
export const MEEM_REFERENCE_ID: Record<MeemSchoolingBand, "meem_illiterate" | "meem_1_4" | "meem_5_8" | "meem_9_11" | "meem_12_plus"> = {
  illiterate: "meem_illiterate", y1_4: "meem_1_4", y5_8: "meem_5_8", y9_11: "meem_9_11", y12_plus: "meem_12_plus",
};

// ── General state (quick cards) ──
export interface GeneralState {
  lucid?: boolean;
  verbal?: boolean;
  acyanotic?: boolean;
  anicteric?: boolean;
  ventilation?: "room_air" | "o2";
  breathing?: "eupneic" | "dyspneic";
  color?: "normal" | "pale";
  cough?: "yes" | "no";
  secretion?: "yes" | "no";
}
export const GENERAL_FLAGS = ["lucid", "verbal", "acyanotic", "anicteric"] as const;
export const GENERAL_CHOICES = {
  ventilation: ["room_air", "o2"],
  breathing: ["eupneic", "dyspneic"],
  color: ["normal", "pale"],
  cough: ["no", "yes"],
  secretion: ["no", "yes"],
} as const;
export type GeneralChoiceId = keyof typeof GENERAL_CHOICES;

export function cleanGeneralState(g: unknown): GeneralState {
  const out: GeneralState = {};
  if (!g || typeof g !== "object") return out;
  const src = g as Record<string, unknown>;
  for (const flag of GENERAL_FLAGS) if (src[flag] === true) out[flag] = true;
  for (const key of Object.keys(GENERAL_CHOICES) as GeneralChoiceId[]) {
    if ((GENERAL_CHOICES[key] as readonly string[]).includes(src[key] as string)) (out as Record<string, unknown>)[key] = src[key];
  }
  return out;
}

// ── Home description by room (free text, all optional) ──
export const ROOM_IDS = ["bedroom", "bathroom", "living", "stairs", "other"] as const;
export type RoomId = (typeof ROOM_IDS)[number];
export const ROOM_NOTE_MAX = 600;
export function cleanRooms(rooms: unknown): Partial<Record<RoomId, string>> {
  const out: Partial<Record<RoomId, string>> = {};
  if (!rooms || typeof rooms !== "object") return out;
  for (const id of ROOM_IDS) {
    const text = (rooms as Record<string, unknown>)[id];
    if (typeof text === "string" && text.trim()) out[id] = text.trim().slice(0, ROOM_NOTE_MAX);
  }
  return out;
}

/**
 * Resting blood pressure against the configured range. One reading describes
 * that moment only: "within" never means a diagnosis-free patient and "outside"
 * never names a condition.
 */
export function bpReading(
  bp: { sys?: number | null; dia?: number | null } | null | undefined,
  range: { sysMin: number; sysMax: number; diaMax: number },
): "within" | "outside" | null {
  const sys = bp?.sys;
  const dia = bp?.dia;
  if (typeof sys !== "number" || typeof dia !== "number" || !Number.isFinite(sys) || !Number.isFinite(dia)) return null;
  return sys >= range.sysMin && sys < range.sysMax && dia < range.diaMax ? "within" : "outside";
}
