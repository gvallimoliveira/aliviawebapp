/**
 * Per-movement evolution of mobility and strength across dated measurements
 * (each assessment's own table plus the measurements recorded later).
 *
 * One reading of the timeline for reports and AI context, so the laudo, the evolution
 * report and the clinical impression never disagree with the record's "Evolução por movimento".
 * Pure helpers: no network, no React.
 */
import { normalizeMovementKey, parseMeasurementValue, pickMovementLabel } from "@/lib/movementNormalize";
import { buildTimeline, dayToTime, readEntries, sideChange, type MeasurementKind, type SideChange } from "@/lib/measurementHistory";

export interface EvolutionReading {
  /** Local calendar day, YYYY-MM-DD; empty when the assessment date is unknown. */
  day: string;
  at: number;
  source: "assessment" | "entry";
  left: number | null;
  right: number | null;
  /** One value for both sides (e.g. KEPT). */
  single: number | null;
}

export interface MovementEvolution {
  key: string;
  label: string;
  /** True when the movement is recorded as one value, without sides. */
  single: boolean;
  /** Unit as displayed after a number: "°", " cm" or " kgf". */
  unit: string;
  readings: EvolutionReading[];
}

export interface RowReading { name: string; left: number | null; right: number | null; single: number | null; isSingle: boolean; unit: string }
export type RowReader<R> = (row: R) => RowReading;

interface DatedRows<R> { day: string; at: number; kind: "assessment" | "entry"; rows: R[] }

const mean1 = (nums: number[]) => Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 10) / 10;

/** Mean of the valid trials, else the typed value: the same number the strength card charts. */
const strengthSide = (value: unknown, trials: unknown): number | null => {
  const nums = (Array.isArray(trials) ? trials : [])
    .map((t: any) => parseFloat(String(t?.value ?? "").replace(",", ".")))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length > 0) return mean1(nums);
  return parseMeasurementValue(value as string);
};

export const readRomRow: RowReader<any> = (r) => {
  const isSingle = r?.singleValue !== undefined;
  return {
    name: String(r?.joint || "").trim(),
    left: isSingle ? null : parseMeasurementValue(r?.leftValue),
    right: isSingle ? null : parseMeasurementValue(r?.rightValue),
    single: isSingle ? parseMeasurementValue(r?.singleValue) : null,
    isSingle,
    // Same reading as the mobility card: degrees unless the value was typed in cm.
    unit: /cm/i.test(`${r?.leftValue ?? ""} ${r?.rightValue ?? ""} ${r?.singleValue ?? ""}`) ? " cm" : "°",
  };
};

export const readStrengthRow: RowReader<any> = (r) => ({
  name: String(r?.movement || "").trim(),
  left: strengthSide(r?.leftValue, r?.leftTrials),
  right: strengthSide(r?.rightValue, r?.rightTrials),
  single: null,
  isSingle: false,
  unit: " kgf",
});

/**
 * Groups dated rows by movement (spelling variants share one series) and keeps only readings
 * that carry a number. Movements keep the order in which they first appear.
 */
export function movementEvolution<R>(points: DatedRows<R>[], read: RowReader<R>): MovementEvolution[] {
  const map = new Map<string, { labels: string[]; single: boolean; unit: string; readings: EvolutionReading[] }>();
  points.forEach((point) => {
    point.rows.forEach((row) => {
      const r = read(row);
      if (!r.name || (r.left == null && r.right == null && r.single == null)) return;
      const key = normalizeMovementKey(r.name) || r.name.toLowerCase();
      const item = map.get(key) || { labels: [], single: false, unit: r.unit, readings: [] };
      item.labels.push(r.name);
      item.single = item.single || r.isSingle;
      if (r.unit === " cm") item.unit = r.unit;
      item.readings.push({ day: point.day, at: point.at, source: point.kind, left: r.left, right: r.right, single: r.single });
      map.set(key, item);
    });
  });
  return Array.from(map.entries()).map(([key, item]) => ({
    key,
    label: pickMovementLabel(item.labels),
    single: item.single,
    unit: item.unit,
    readings: item.readings,
  }));
}

type AssessmentLike = { id?: string; created_at?: string; anamnesis_data?: Record<string, unknown> | null };

/**
 * Evolution across the patient's assessments and their later measurements.
 * `until` (ms) drops anything measured after it: a past assessment is never read with later data.
 */
export function patientEvolution<R>(
  assessments: AssessmentLike[],
  kind: MeasurementKind<R>,
  read: RowReader<R>,
  until?: number,
): MovementEvolution[] {
  const points = buildTimeline<R>(assessments, kind).filter((p) => until == null || p.at <= until);
  return movementEvolution(points, read).filter((m) => m.readings.length >= 2);
}

/**
 * Follow-up of one assessment: its own table as the starting point and the measurements recorded
 * later in it. Only movements measured again are returned; empty when nothing was re-measured.
 */
export function assessmentFollowUp<R>(
  anamnesis: Record<string, unknown> | null | undefined,
  kind: MeasurementKind<R>,
  read: RowReader<R>,
): MovementEvolution[] {
  const entries = readEntries<R>(anamnesis, kind);
  if (entries.length === 0) return [];
  const base = kind.sanitize(anamnesis?.[kind.tableKey]);
  const points: DatedRows<R>[] = [
    ...(base.length > 0 ? [{ day: "", at: Number.NEGATIVE_INFINITY, kind: "assessment" as const, rows: base }] : []),
    ...entries.map((e) => ({ day: e.date, at: dayToTime(e.date), kind: "entry" as const, rows: e.rows })),
  ];
  return movementEvolution(points, read).filter((m) => m.readings.some((r) => r.source === "entry"));
}

export interface EvolutionChange { left: SideChange | null; right: SideChange | null; single: SideChange | null }

/** First → latest reading per side; null where fewer than two readings exist. */
export const evolutionChange = (m: MovementEvolution): EvolutionChange => ({
  left: sideChange(m.readings.map((r) => r.left)),
  right: sideChange(m.readings.map((r) => r.right)),
  single: sideChange(m.readings.map((r) => r.single)),
});

/** Signed difference to the first reading of that side that carries a number; null without one before. */
export function deltaFromFirst(m: MovementEvolution, index: number, side: "left" | "right" | "single"): number | null {
  const current = m.readings[index]?.[side];
  if (current == null) return null;
  const first = m.readings.slice(0, index).find((r) => r[side] != null);
  if (!first) return null;
  return Math.round((current - (first[side] as number)) * 10) / 10;
}

export interface EvolutionPayloadSeries {
  movement: string;
  /** Sent only for mobility typed in cm; every other mobility value is an angle. */
  unit?: "cm";
  points: Array<{ date: string; source: "assessment" | "entry"; left?: number; right?: number; single?: number }>;
}

/** Numbers-only shape sent to the AI functions; they recompute every change themselves. */
export const evolutionPayload = (list: MovementEvolution[]): EvolutionPayloadSeries[] =>
  list.map((m) => ({
    movement: m.label,
    ...(m.unit === " cm" ? { unit: "cm" as const } : {}),
    points: m.readings.filter((r) => r.day).map((r) => ({
      date: r.day,
      source: r.source,
      ...(r.left != null ? { left: r.left } : {}),
      ...(r.right != null ? { right: r.right } : {}),
      ...(r.single != null ? { single: r.single } : {}),
    })),
  }));
