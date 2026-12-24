/**
 * Dated mobility/strength readings (assessment tables plus measurements recorded later) as an
 * AI prompt block. The client sends numbers only; every change is recomputed here, so the model
 * never receives a variation the server did not calculate. Absent or invalid input adds nothing,
 * keeping prompt and cache unchanged for patients without re-measurements.
 */

import { shoulderRotationKind, tromBand } from "./shoulderTrom.ts";

const MAX_MOVEMENTS = 20;
const MAX_POINTS = 12;

export interface EvolutionPoint { date: string; source: "assessment" | "entry"; left?: number; right?: number; single?: number }
export interface EvolutionSeries { movement: string; points: EvolutionPoint[]; /** Mobility typed in cm keeps one decimal; every other mobility value is an angle. */ unit?: "cm" }
export interface MeasurementTimeline { rom: EvolutionSeries[]; strength: EvolutionSeries[] }

const isDay = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime());
};

const reading = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 2000 ? Math.round(v * 10) / 10 : undefined;

/** Movement names are typed by the professional: one line, bounded, no markup. */
const cleanName = (v: unknown): string =>
  String(typeof v === "string" ? v : "").replace(/[\r\n\t]+/g, " ").replace(/[<>{}`]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);

function normalizeSeries(raw: unknown): EvolutionSeries[] {
  if (!Array.isArray(raw)) return [];
  const out: EvolutionSeries[] = [];
  for (const item of raw) {
    if (out.length >= MAX_MOVEMENTS) break;
    const movement = cleanName((item as any)?.movement);
    const list = Array.isArray((item as any)?.points) ? (item as any).points : [];
    if (!movement) continue;
    const points: EvolutionPoint[] = [];
    for (const p of list) {
      if (!isDay(p?.date)) continue;
      const left = reading(p?.left);
      const right = reading(p?.right);
      const single = reading(p?.single);
      if (left === undefined && right === undefined && single === undefined) continue;
      points.push({
        date: p.date,
        source: p?.source === "entry" ? "entry" : "assessment",
        ...(left !== undefined ? { left } : {}),
        ...(right !== undefined ? { right } : {}),
        ...(single !== undefined ? { single } : {}),
      });
    }
    points.sort((a, b) => a.date.localeCompare(b.date));
    if (points.length < 2) continue;
    // Long series keep the starting point and the most recent readings.
    out.push({ movement, points: points.length > MAX_POINTS ? [points[0], ...points.slice(-(MAX_POINTS - 1))] : points, ...((item as any)?.unit === "cm" ? { unit: "cm" as const } : {}) });
  }
  return out;
}

/** Validated timeline, or null when there is nothing to compare over time. */
export function normalizeMeasurementTimeline(raw: unknown): MeasurementTimeline | null {
  if (!raw || typeof raw !== "object") return null;
  const rom = normalizeSeries((raw as any).rom);
  const strength = normalizeSeries((raw as any).strength);
  return rom.length + strength.length > 0 ? { rom, strength } : null;
}

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(Math.round(n * 10) / 10)}`;

const sideDiffPct = (a?: number, b?: number): number | null =>
  a == null || b == null || a <= 0 || b <= 0 ? null : Math.round((Math.abs(a - b) / Math.max(a, b)) * 100);

/** How a value is written: whole degrees for angles (as in the report's mobility table), else the number plus its unit. */
type Format = { value: (n: number) => string; delta: (n: number) => string; /** Number the change is computed from: what is printed, so the text adds up. */ shown: (n: number) => number };
const PLAIN = (unit: string): Format => ({ value: (n) => `${n}${unit}`, delta: (n) => `${signed(n)}${unit}`, shown: (n) => n });
const DEGREES: Format = { value: (n) => `${Math.round(n)}°`, delta: (n) => `${signed(n)}°`, shown: (n) => Math.round(n) };

const change = (points: EvolutionPoint[], side: "left" | "right" | "single", f: Format): string | null => {
  const withValue = points.filter((p) => p[side] !== undefined);
  if (withValue.length < 2) return null;
  const first = withValue[0][side] as number;
  const last = withValue[withValue.length - 1][side] as number;
  return `${f.value(first)} → ${f.value(last)} (${f.delta(f.shown(last) - f.shown(first))})`;
};

const daysBetween = (a: string, b: string) =>
  Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86_400_000);

function describe(series: EvolutionSeries, f: Format): string {
  const pts = series.points;
  const readings = pts
    .map((p) => {
      const tag = p.source === "entry" ? "re-measurement" : "assessment";
      const values = p.single !== undefined
        ? `single value ${f.value(p.single)}`
        : `L ${p.left !== undefined ? f.value(p.left) : "—"} | R ${p.right !== undefined ? f.value(p.right) : "—"}`;
      return `[${p.date}, ${tag}] ${values}`;
    })
    .join(" → ");
  const changes = [
    ["L", change(pts, "left", f)],
    ["R", change(pts, "right", f)],
    ["single value", change(pts, "single", f)],
  ].filter((c) => c[1]).map((c) => `${c[0]} ${c[1]}`);
  const firstDiff = sideDiffPct(pts[0].left, pts[0].right);
  const lastDiff = sideDiffPct(pts[pts.length - 1].left, pts[pts.length - 1].right);
  const diff = firstDiff != null && lastDiff != null ? `; L/R difference ${firstDiff}% → ${lastDiff}%` : "";
  const span = daysBetween(pts[0].date, pts[pts.length - 1].date);
  return `    • ${series.movement}: ${readings}${changes.length ? ` ⇒ first → latest over ${span} day(s): ${changes.join("; ")}${diff}` : ""}`;
}

/** Shoulder total rotation arc on every date where both rotations have both sides; "" otherwise. */
function tromTimeline(rom: EvolutionSeries[]): string {
  const angles = rom.filter((s) => s.unit !== "cm");
  const er = angles.filter((s) => shoulderRotationKind(s.movement) === "er");
  const ir = angles.filter((s) => shoulderRotationKind(s.movement) === "ir");
  if (er.length !== 1 || ir.length !== 1) return "";
  const lines: string[] = [];
  for (const e of er[0].points) {
    const i = ir[0].points.find((p) => p.date === e.date);
    if (!i || e.left === undefined || e.right === undefined || i.left === undefined || i.right === undefined) continue;
    const left = Math.round(e.left) + Math.round(i.left), right = Math.round(e.right) + Math.round(i.right);
    const diff = Math.abs(left - right);
    const band = tromBand(diff);
    lines.push(`[${e.date}] L ${left}° | R ${right}° | side difference ${diff}° (${band === "desired" ? "up to 5°, desirable range" : band === "reference" ? "above 5°, within the 10° reference limit" : "above the 10° reference limit"})`);
  }
  return lines.length ? `    • Shoulder total rotation arc (TROM = ER + IR, computed by the system on dates with both rotations measured on both sides): ${lines.join(" → ")}` : "";
}

/** Prompt block with the dated readings and the computed changes; "" when there is no timeline. */
export function buildMeasurementEvolutionBlock(raw: unknown): string {
  const timeline = normalizeMeasurementTimeline(raw);
  if (!timeline) return "";
  const parts: string[] = [
    "- **DATED MEASUREMENT TIMELINE (objective evolution, oldest first) — MUST BE DISCUSSED EXPLICITLY. Tables recorded with an assessment show what was measured on that assessment day; the LATEST dated reading below is the most recent measured status. Changes were computed by the system from the recorded numbers:**",
  ];
  if (timeline.rom.length > 0) {
    parts.push("  RANGE OF MOTION (angles in whole degrees, as printed in the report's mobility table; cm where the movement is measured in cm):");
    parts.push(...timeline.rom.map((s) => describe(s, s.unit === "cm" ? PLAIN(" cm") : DEGREES)));
  }
  const trom = tromTimeline(timeline.rom);
  if (trom) parts.push(trom);
  if (timeline.strength.length > 0) {
    parts.push("  DYNAMOMETRY (kgf; mean of the trials of each day):");
    parts.push(...timeline.strength.map((s) => describe(s, PLAIN(" kgf"))));
  }
  return parts.join("\n");
}

/** System rule appended only when a timeline exists. Fixed text: never built from request data. */
export const MEASUREMENT_EVOLUTION_RULE =
  "- DATED RE-MEASUREMENTS: when a dated measurement timeline is provided, describe the trajectory of every re-measured movement with the first and the latest values, their dates and the change per side, and say how the side-to-side difference changed. Treat the assessment-day tables as the starting point and the latest dated reading as the current measured status; never present the starting numbers as the present condition. Describe change factually (increased, decreased, unchanged): do not state that the treatment caused it, and do not call a small change meaningful, since it may be within measurement error. Relate the trajectory to the preliminary clinical hypothesis and to D.I.F.I, and point out deficits that persist in the latest reading.";
