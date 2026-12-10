/**
 * Dated measurements (mobility, strength) taken between formal assessments.
 *
 * The assessment keeps its own table untouched (what was measured on the assessment day);
 * later measurements are appended as dated entries beside it, in the same assessment record.
 * Pure helpers: no network, no React.
 */

export interface MeasurementEntry<R> {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  rows: R[];
}

export interface MeasurementKind<R> {
  /** Key of the assessment's own table inside anamnesis_data. */
  tableKey: string;
  /** Key of the dated entries list inside anamnesis_data. */
  entriesKey: string;
  sanitize: (rows: unknown) => R[];
  /** True when the row carries at least one measured value (not only a name). */
  hasValue: (row: R) => boolean;
  /** Same test, no values: the starting row of a new measurement. */
  blank: (row: R) => R;
}

export interface TimelinePoint<R> {
  key: string;
  kind: "assessment" | "entry";
  assessmentId: string;
  entryId?: string;
  /** Local calendar day, YYYY-MM-DD. */
  day: string;
  at: number;
  rows: R[];
}

type AssessmentLike = { id?: string; created_at?: string; anamnesis_data?: Record<string, unknown> | null };

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day (never toISOString: UTC rolls to tomorrow in the evening in Brazil). */
export const localDay = (d: Date | string | number = new Date()): string => {
  const date = d instanceof Date ? d : new Date(d);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const isValidDay = (day: unknown): day is string => {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const t = new Date(`${day}T12:00:00`);
  return !Number.isNaN(t.getTime()) && localDay(t) === day;
};

/** Noon of the local day, so the day never shifts with the time zone. */
export const dayToTime = (day: string): number => new Date(`${day}T12:00:00`).getTime();

export const newEntryId = (): string =>
  `m_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const byDate = <R,>(a: MeasurementEntry<R>, b: MeasurementEntry<R>) =>
  a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date);

/** Valid dated entries of one assessment, oldest first; malformed items are ignored. */
export function readEntries<R>(
  anamnesis: Record<string, unknown> | null | undefined,
  kind: MeasurementKind<R>,
): MeasurementEntry<R>[] {
  const raw = anamnesis?.[kind.entriesKey];
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: MeasurementEntry<R>[] = [];
  raw.forEach((item: any) => {
    if (!item || typeof item.id !== "string" || !item.id || seen.has(item.id) || !isValidDay(item.date)) return;
    const rows = kind.sanitize(item.rows).filter(kind.hasValue);
    if (rows.length === 0) return;
    seen.add(item.id);
    out.push({ id: item.id, date: item.date, rows });
  });
  return out.sort(byDate);
}

/** Every dated measurement of the patient: each assessment's own table plus its later entries. */
export function buildTimeline<R>(assessments: AssessmentLike[], kind: MeasurementKind<R>): TimelinePoint<R>[] {
  const points: TimelinePoint<R>[] = [];
  (assessments || []).forEach((a, index) => {
    const assessmentId = String(a?.id ?? `a${index}`);
    const base = kind.sanitize(a?.anamnesis_data?.[kind.tableKey]);
    const at = a?.created_at ? new Date(a.created_at).getTime() : NaN;
    if (base.length > 0 && !Number.isNaN(at)) {
      points.push({ key: `${assessmentId}:base`, kind: "assessment", assessmentId, day: localDay(at), at, rows: base });
    }
    readEntries(a?.anamnesis_data, kind).forEach((e) => {
      points.push({ key: `${assessmentId}:${e.id}`, kind: "entry", assessmentId, entryId: e.id, day: e.date, at: dayToTime(e.date), rows: e.rows });
    });
  });
  // Same instant: the assessment's own measure comes first.
  return points.sort((a, b) => a.at - b.at || (a.kind === b.kind ? 0 : a.kind === "assessment" ? -1 : 1));
}

/** Tests of the most recent measurement, without values, to start a new one. */
export function blankRowsFromLatest<R>(points: TimelinePoint<R>[], kind: MeasurementKind<R>): R[] {
  const last = points[points.length - 1];
  return last ? last.rows.map(kind.blank) : [];
}

/**
 * Adds or replaces one dated entry. The assessment's own table is never touched,
 * which is what keeps the first measurement when a new one is recorded.
 */
export function withEntry<R>(
  anamnesis: Record<string, unknown> | null | undefined,
  kind: MeasurementKind<R>,
  entry: MeasurementEntry<R>,
): Record<string, unknown> {
  if (!isValidDay(entry.date)) throw new Error("invalid_date");
  const rows = kind.sanitize(entry.rows).filter(kind.hasValue);
  if (rows.length === 0) throw new Error("empty_measurement");
  const others = readEntries(anamnesis, kind).filter((e) => e.id !== entry.id);
  return { ...(anamnesis || {}), [kind.entriesKey]: [...others, { id: entry.id, date: entry.date, rows }].sort(byDate) };
}

export function withoutEntry<R>(
  anamnesis: Record<string, unknown> | null | undefined,
  kind: MeasurementKind<R>,
  entryId: string,
): Record<string, unknown> {
  return { ...(anamnesis || {}), [kind.entriesKey]: readEntries(anamnesis, kind).filter((e) => e.id !== entryId) };
}

/** Problem with the day chosen for a new measurement, or null when it can be saved. */
export function newDayProblem<R>(
  day: string,
  existing: MeasurementEntry<R>[],
  today: string = localDay(),
): "invalid" | "future" | "duplicate" | null {
  if (!isValidDay(day)) return "invalid";
  if (day > today) return "future";
  if (existing.some((e) => e.date === day)) return "duplicate";
  return null;
}

export interface SideChange { first: number; last: number; delta: number }

/** First and latest numeric reading of a series; null with fewer than two readings. */
export function sideChange(values: Array<number | null | undefined>): SideChange | null {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (nums.length < 2) return null;
  const first = nums[0];
  const last = nums[nums.length - 1];
  return { first, last, delta: Math.round((last - first) * 10) / 10 };
}

const fmtNum = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/** "68,3 → 80 (+11,7°)": descriptive only, never says better or worse. */
export function changeText(change: SideChange | null, unit: string): string | null {
  if (!change) return null;
  const sign = change.delta > 0 ? "+" : change.delta < 0 ? "−" : "";
  return `${fmtNum(change.first)} → ${fmtNum(change.last)} (${sign}${fmtNum(Math.abs(change.delta))}${unit})`;
}
