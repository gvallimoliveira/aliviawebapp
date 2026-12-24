/**
 * Pure readings behind the professional assessment report (PDF): the unified mobility table,
 * the page-1 indicators and small text rules. No jsPDF, no network, so the rules are testable
 * and the screen can reuse them later.
 */
import { shoulderRotationKind, shoulderTromFromReadings, shoulderTromFromRows, type ShoulderTrom } from "@/lib/shoulderTrom";
import { readEntries } from "@/lib/measurementHistory";
import { readRomRow, readStrengthRow } from "@/lib/measurementEvolution";
import { normalizeMovementKey } from "@/lib/movementNormalize";
import { ROM_KIND, STRENGTH_KIND } from "@/components/dashboard/patient-evolution/measurementKinds";

/** "12,5" outside English, "12.5" in English; whole numbers lose the decimal. */
export function reportNumber(n: number, lang: string, decimals = 1): string {
  const f = 10 ** decimals;
  const r = Math.round(n * f) / f;
  const text = Number.isInteger(r) ? String(r) : r.toFixed(decimals);
  return lang === "en" ? text : text.replace(".", ",");
}

/** Degrees are whole and always carry the sign; other units keep one decimal with the locale separator. */
export function reportMeasure(n: number | null | undefined, unit: string, lang: string): string | null {
  if (n == null || !Number.isFinite(n)) return null;
  return unit === "°" ? `${Math.round(n)}°` : `${reportNumber(n, lang)}${unit}`;
}

/** Signed change with an ASCII sign (the embedded font has no U+2212). */
export function reportSigned(n: number | null, unit: string, lang: string): string {
  if (n == null) return "";
  const body = reportMeasure(Math.abs(n), unit, lang) ?? "";
  const zero = unit === "°" ? Math.round(n) === 0 : Math.round(n * 10) === 0;
  return `${zero ? "" : n > 0 ? "+" : "-"}${body}`;
}

/** Side difference relative to the larger side, as on screen (romAsymmetry). */
export function sidePercent(left: number | null, right: number | null): number | null {
  if (left == null || right == null || left < 0 || right < 0) return null;
  const larger = Math.max(left, right);
  return larger <= 0 ? null : Math.round((Math.abs(left - right) / larger) * 100);
}

export interface AdmReading {
  left: number | null;
  right: number | null;
  single: number | null;
  /** What to print in each cell: the formatted number, else the text as typed, else "". */
  leftText: string;
  rightText: string;
  singleText: string;
}

export interface AdmReportRow {
  label: string;
  /** One value for both sides (e.g. KEPT): printed across the side columns. */
  single: boolean;
  unit: string;
  /** As measured on the assessment day; null for a movement first measured later. */
  base: AdmReading | null;
  /** Latest later measurement of this movement; null when it was not measured again. */
  last: (AdmReading & { day: string }) | null;
  /** Side with the smaller value on the first reading that has both sides. */
  affected: "left" | "right" | null;
  /** Change of the affected side (or of the single value) from the assessment to the latest measurement. */
  gain: number | null;
  /** Side difference today (latest value known for each side). */
  asymmetry: number | null;
  /** Side difference on the assessment day, when a later measurement exists. */
  previousAsymmetry: number | null;
  /** True when one side was not measured again and today's difference uses its assessment value. */
  carried: boolean;
  /** Assessment-day difference in the row's unit, for the table without re-measurements. */
  difference: number | null;
}

export interface AdmReport {
  rows: AdmReportRow[];
  hasFollowUp: boolean;
  /** Number of dated re-measurements saved in this assessment. */
  followUpCount: number;
  /** Day shared by every latest re-measurement; null when movements were last measured on different days. */
  lastDay: string | null;
  carried: boolean;
  /** Shoulder total rotation arc on the assessment day and, when a rotation was measured again, today. */
  trom: { base: ShoulderTrom | null; current: ShoulderTrom | null };
}

const LONE_NUMBER = /^-?\d+(?:[.,]\d+)?\s*(°|º|graus?|grados?|degrees?|deg|cm|mm)?$/i;
/** A lone number is printed in the report format; anything typed with words ("90° com dor") is kept as typed. */
const cell = (n: number | null, raw: unknown, unit: string, lang: string): string => {
  const typed = String(raw ?? "").trim();
  return LONE_NUMBER.test(typed) ? reportMeasure(n, unit, lang) ?? typed : typed;
};

function reading(row: any, lang: string): AdmReading & { name: string; isSingle: boolean; unit: string } {
  const r = readRomRow(row);
  return {
    name: r.name, isSingle: r.isSingle, unit: r.unit,
    left: r.left, right: r.right, single: r.single,
    leftText: r.isSingle ? "" : cell(r.left, row?.leftValue, r.unit, lang),
    rightText: r.isSingle ? "" : cell(r.right, row?.rightValue, r.unit, lang),
    singleText: r.isSingle ? cell(r.single, row?.singleValue, r.unit, lang) : "",
  };
}

const hasContent = (r: AdmReading) => !!(r.leftText || r.rightText || r.singleText);

/**
 * One row per movement: the assessment-day table as the starting point and, when the record holds
 * dated re-measurements, the latest one of each movement. The assessment table itself is never changed.
 */
export function buildAdmReport(anamnesis: Record<string, unknown> | null | undefined, lang: string): AdmReport {
  const order: string[] = [];
  const map = new Map<string, AdmReportRow>();
  const rowFor = (name: string, isSingle: boolean, unit: string) => {
    const key = normalizeMovementKey(name) || name.toLowerCase();
    let row = map.get(key);
    if (!row) {
      row = { label: name, single: isSingle, unit, base: null, last: null, affected: null, gain: null, asymmetry: null, previousAsymmetry: null, carried: false, difference: null };
      map.set(key, row);
      order.push(key);
    }
    return row;
  };

  for (const raw of ROM_KIND.sanitize(anamnesis?.[ROM_KIND.tableKey]) as any[]) {
    const r = reading(raw, lang);
    if (!r.name && !hasContent(r)) continue;
    const row = rowFor(r.name || "—", r.isSingle, r.unit);
    if (!row.base) row.base = r;
  }

  const entries = [...readEntries<any>(anamnesis, ROM_KIND)].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const entry of entries) {
    for (const raw of entry.rows || []) {
      const r = reading(raw, lang);
      if (!r.name || (r.left == null && r.right == null && r.single == null)) continue;
      const row = rowFor(r.name, r.isSingle, r.unit);
      row.last = { ...r, day: entry.date };
    }
  }

  const rows = order.map((key) => map.get(key)!);
  for (const row of rows) {
    // Differences and gains in degrees are taken from the whole degrees printed, so the row adds up (113° − 68° = 45°).
    const shown = (n: number) => (row.unit === "°" ? Math.round(n) : n);
    const first = row.base && row.base.left != null && row.base.right != null ? row.base : row.last;
    if (!row.single && first && first.left != null && first.right != null && first.left !== first.right) {
      row.affected = first.left < first.right ? "left" : "right";
    }
    const basePct = row.base ? sidePercent(row.base.left, row.base.right) : null;
    row.difference = row.base && row.base.left != null && row.base.right != null
      ? Math.round(Math.abs(shown(row.base.left) - shown(row.base.right)) * 10) / 10
      : null;
    if (row.last) {
      const left = row.last.left ?? row.base?.left ?? null;
      const right = row.last.right ?? row.base?.right ?? null;
      row.carried = !row.single && (row.last.left == null || row.last.right == null) && left != null && right != null;
      row.asymmetry = sidePercent(left, right);
      row.previousAsymmetry = basePct;
      if (row.single) {
        row.gain = row.base?.single != null && row.last.single != null ? shown(row.last.single) - shown(row.base.single) : null;
      } else if (row.affected && row.base) {
        const before = row.base[row.affected];
        const now = row.last[row.affected];
        row.gain = before != null && now != null ? shown(now) - shown(before) : null;
      }
    } else {
      row.asymmetry = basePct;
    }
  }

  const days = Array.from(new Set(rows.filter((r) => r.last).map((r) => r.last!.day)));
  // Only lone angles take part: a side typed with words is not a number to add.
  const sided = rows.filter((r) => !r.single && r.unit === "°");
  const tromBase = shoulderTromFromRows(ROM_KIND.sanitize(anamnesis?.[ROM_KIND.tableKey]));
  const rotationRemeasured = sided.some((r) => r.last && shoulderRotationKind(r.label));
  const tromCurrent = rotationRemeasured
    ? shoulderTromFromReadings(sided.map((r) => ({ name: r.label, left: r.last?.left ?? r.base?.left ?? null, right: r.last?.right ?? r.base?.right ?? null })))
    : null;
  return {
    trom: { base: tromBase, current: tromCurrent },
    rows,
    hasFollowUp: rows.some((r) => r.last),
    followUpCount: entries.length,
    lastDay: days.length === 1 ? days[0] : null,
    carried: rows.some((r) => r.carried),
  };
}

/** Side difference today in the row's unit: latest value known for each side, whole degrees as printed. */
export function currentDifference(row: AdmReportRow): number | null {
  if (row.single) return null;
  if (!row.last) return row.difference;
  const left = row.last.left ?? row.base?.left ?? null;
  const right = row.last.right ?? row.base?.right ?? null;
  if (left == null || right == null) return null;
  const shown = (n: number) => (row.unit === "°" ? Math.round(n) : n);
  return Math.round(Math.abs(shown(left) - shown(right)) * 10) / 10;
}

export interface ReportIndicator {
  key: "pain" | "questionnaire" | "rom" | "strength";
  label: string;
  value: string;
  /** Small text after the value, e.g. "/10" or "%". */
  suffix?: string;
  note?: string;
}

type Words = (pt: string, en: string, es?: string) => string;

export interface ReportPain {
  /** Intensity printed on the scale: the general score, else the highest regional one. */
  score: number | null;
  /** Regional scores to list beside the scale; empty when there is nothing to tell apart. */
  perRegion: Array<[string, number]>;
  /** True when no general score was recorded and `score` came from the regions. */
  derived: boolean;
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Pain intensity for reports. The patient form marks regional scores with
 * `painScoreMode: "per_region"`; the manual assessment records them without a mode,
 * so they also count whenever two or more regions were rated in person. A form left
 * in "general" mode keeps ignoring leftovers of a previous regional attempt.
 */
export function reportPain(anamnesis: Record<string, any> | null | undefined, rowScore?: unknown): ReportPain {
  const raw = anamnesis?.painScoresPerRegion ?? anamnesis?.pain_scores_per_region;
  let entries = raw && typeof raw === "object" ? (Object.entries(raw).filter(([, v]) => finite(v)) as Array<[string, number]>) : [];
  const marked: string[] = Array.isArray(anamnesis?.painRegions) ? anamnesis.painRegions : [];
  const stillMarked = entries.filter(([id]) => marked.includes(id));
  // Same order the regions were marked in, so the list reads like the anamnesis.
  if (stillMarked.length > 0) entries = stillMarked.sort((a, b) => marked.indexOf(a[0]) - marked.indexOf(b[0]));
  const mode = anamnesis?.painScoreMode;
  const regional = mode === "per_region" ? entries.length > 0 : (mode !== "general" || anamnesis?.manualEntry === true) && entries.length > 1;
  const perRegion = regional ? entries : [];
  const general = finite(anamnesis?.painScore) ? anamnesis.painScore : finite(rowScore) ? rowScore : null;
  const score = general ?? (perRegion.length > 0 ? Math.max(...perRegion.map(([, v]) => v)) : null);
  return { score, perRegion, derived: general == null && score != null };
}

/**
 * Page-1 indicators: only what was measured (pain, main questionnaire, largest mobility side
 * difference, largest strength side difference). Never a card saying something was not measured.
 */
export function reportIndicators(input: {
  anamnesis: Record<string, any> | null | undefined;
  painScore?: number | null;
  testResults?: unknown;
  adm: AdmReport;
  lang: string;
  preventive: boolean;
  painNote?: string;
}): ReportIndicator[] {
  const { anamnesis, lang, adm } = input;
  const T: Words = (pt, en, es) => (lang === "pt" ? pt : lang === "es" ? es ?? en : en);
  const out: ReportIndicator[] = [];

  const pain = reportPain(anamnesis, input.painScore);
  const score = input.painScore ?? pain.score;
  if (!input.preventive && typeof score === "number" && Number.isFinite(score)) {
    const regions = anamnesis?.painScoreMode === "per_region" ? pain.perRegion.length : 0;
    const highest = pain.derived && input.painScore == null ? pain.perRegion.length : 0;
    out.push({
      key: "pain",
      label: T("Dor (EVA)", "Pain (VAS)", "Dolor (EVA)"),
      value: reportNumber(score, lang),
      suffix: "/10",
      note: regions > 1 ? T(`Média de ${regions} regiões`, `Average of ${regions} regions`, `Promedio de ${regions} regiones`)
        : highest > 1 ? T(`Maior nota entre ${highest} regiões`, `Highest of ${highest} regions`, `Mayor nota entre ${highest} regiones`) : input.painNote,
    });
  }

  const items = Array.isArray(input.testResults) ? input.testResults : input.testResults ? [input.testResults] : [];
  const q: any = items.find((t: any) => t && t.questionnaireId && t.percentageScore != null);
  if (q) {
    const severity: Record<string, string> = {
      minimal: T("Mínima", "Minimal", "Mínima"), mild: T("Leve", "Mild", "Leve"),
      moderate: T("Moderada", "Moderate", "Moderada"), severe: T("Grave", "Severe", "Grave"),
    };
    const interpretation = lang === "pt" ? q.interpretation_pt : q.interpretation_en;
    out.push({
      key: "questionnaire",
      label: String(q.questionnaireName || q.questionnaireId).toUpperCase(),
      value: String(Math.round(Number(q.percentageScore))),
      suffix: "%",
      note: interpretation || severity[q.severity] || undefined,
    });
  }

  // Mobility is read in its own unit (degrees), today's difference; the percentage belongs to strength only.
  const romTop = adm.rows.map((r) => ({ r, now: currentDifference(r) })).filter((x) => x.now != null && x.now > 0)
    .sort((a, b) => b.now! - a.now!)[0];
  if (romTop) {
    const { r, now } = romTop;
    const was = r.last && r.difference != null && r.difference !== now ? ` · ${T("era", "was", "era")} ${reportMeasure(r.difference, r.unit, lang)}` : "";
    out.push({
      key: "rom",
      label: T("Maior diferença · ADM", "Largest side difference · ROM", "Mayor diferencia · ADM"),
      value: reportNumber(now!, lang),
      suffix: r.unit === "°" ? "°" : r.unit ? ` ${r.unit}` : undefined,
      note: `${r.label}${was}`,
    });
  }

  const strength = (STRENGTH_KIND.sanitize(anamnesis?.[STRENGTH_KIND.tableKey]) as any[])
    .map((row) => { const r = readStrengthRow(row); return { name: r.name, pct: sidePercent(r.left, r.right) }; })
    .filter((r) => r.name && r.pct != null)
    .sort((a, b) => b.pct! - a.pct!)[0];
  if (strength) {
    out.push({
      key: "strength",
      label: T("Maior assimetria · Força", "Largest side difference · Strength", "Mayor asimetría · Fuerza"),
      value: String(strength.pct),
      suffix: "%",
      note: strength.name,
    });
  }
  return out;
}

const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

const capitalized = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Drops the opening of the summary when it only restates the hypothesis printed right above it:
 * a first line equal to the hypothesis (manual assessments store it as the first line of the text),
 * or a first sentence that says the same thing. A summary that is nothing but the hypothesis becomes "".
 */
export function dedupeSummary(summary: string | undefined | null, hypothesis: string | undefined | null): string {
  const text = String(summary || "").trim();
  const hyp = plain(String(hypothesis || ""));
  if (!text || !hyp) return text;
  const lineEnd = text.search(/\r?\n/);
  const firstLine = lineEnd < 0 ? text : text.slice(0, lineEnd);
  const line = plain(firstLine);
  // The stored hypothesis may be the first line cut at its size limit.
  if (line === hyp || (hyp.length >= 200 && line.startsWith(hyp))) return capitalized(text.slice(firstLine.length).trim());
  if (hyp.length < 12) return text;
  const end = text.search(/[.!?:](\s|$)/);
  if (end < 0) return text;
  const first = plain(text.slice(0, end));
  const rest = text.slice(end + 1).trim();
  if (first === hyp) return capitalized(rest);
  if (rest.length < 40) return text;
  const restates = first.includes(hyp) && first.length <= hyp.length * 1.6 + 30;
  return restates ? capitalized(rest) : text;
}

/** Typed text keeps its words; only a stray space before a comma or a full stop goes ("dor , ao subir ." → "dor, ao subir."). */
export const tidyTypedText = (text: string | undefined | null): string =>
  String(text ?? "").replace(/[ \t\u00A0]+([.,])(?!\d)/g, "$1");

/**
 * Widths of the data strip. Every column starts at a floor; the columns in `oneLine` (date, physiotherapist)
 * then take what their text needs, in that order; the others share what is left in proportion to what
 * they still lack and wrap. Spare room is shared in proportion to the need. The sum is always `total`.
 */
export function stripColumnWidths(natural: number[], total: number, oneLine: number[], floor = 28): number[] {
  const widths = natural.map((n) => Math.min(n, floor));
  let room = total - widths.reduce((s, w) => s + w, 0);
  for (const i of oneLine) {
    const add = Math.max(0, Math.min(natural[i] - widths[i], room));
    widths[i] += add;
    room -= add;
  }
  const lacking = natural.map((n, i) => Math.max(0, n - widths[i]));
  const lack = lacking.reduce((s, n) => s + n, 0);
  if (lack > 0 && room > 0) {
    const share = Math.min(1, room / lack);
    lacking.forEach((n, i) => { widths[i] += n * share; });
    room -= lack * share;
  }
  if (room > 0.001) {
    const sum = natural.reduce((s, n) => s + n, 0) || 1;
    return widths.map((w, i) => w + (room * natural[i]) / sum);
  }
  return widths;
}

/** The method's acronym stays out of the report text; the finding itself is kept. */
export function withoutMethodAcronym(text: string | undefined | null): string {
  return String(text || "")
    .replace(/\s*\((?:[^()]*\s)?D\.?\s?I\.?\s?F\.?\s?I\.?[^()]*\)/g, "")
    .replace(/\s*,?\s*(?:segundo|conforme|de acordo com|según|according to|per|pel[oa]|n[oa]|d[oa])\s+(?:[oa]\s+|the\s+|el\s+)?(?:modelo|método|metodologia|framework|raciocínio|classificação|model|method)?\s*D\.I\.F\.I\.?(?=[\s,.;:)]|$)/gi, "")
    .replace(/\s*\bD\.I\.F\.I\.?(?=[\s,;:)]|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;:])/g, "$1");
}

/** Form option labels read wrong in a report ("Nenhuma dessas"): print the plain answer. */
export function reportOptionLabel(value: string): string {
  return value
    .replace(/^Nenhum[ao]s?\s+(?:dess[ae]s|das anteriores|das opções)\.?$/i, "Nenhuma")
    .replace(/^None of (?:these|the above)\.?$/i, "None")
    .replace(/^Ningun[ao]s?\s+de\s+(?:est[ao]s|las anteriores)\.?$/i, "Ninguna");
}
