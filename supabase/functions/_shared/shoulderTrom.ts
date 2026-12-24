// Shoulder total rotation arc (TROM = external + internal rotation), derived from the mobility rows.
// It is never stored: screen, report and AI prompts compute it from the same rows, so a corrected
// rotation value can never leave a stale total behind. Thresholds were set by the clinical lead
// (Guilherme): side difference up to 5° desirable, up to 10° reference limit, above 10° described only.

export type RotationKind = "ir" | "er";
export type TromBand = "desired" | "reference" | "above";
export interface TromSide { er: number; ir: number; total: number }
export type ShoulderTrom =
  | { status: "ok"; left: TromSide; right: TromSide; difference: number; band: TromBand }
  /** More than one internal or external shoulder rotation row: no explicit pairing, so nothing is summed. */
  | { status: "ambiguous" };

export const TROM_DESIRED_MAX = 5;
export const TROM_REFERENCE_MAX = 10;
export const tromBand = (difference: number): TromBand =>
  difference <= TROM_DESIRED_MAX ? "desired" : difference <= TROM_REFERENCE_MAX ? "reference" : "above";

const plain = (text: unknown) =>
  String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const SHOULDER = /\b(ombros?|shoulders?|hombros?|glenoumeral|glenohumeral)\b/;
const ROTATION = /\b(rot|rotac\w*|rotat\w*)\b/;
const INTERNAL = /\b(int|intern\w*|medial)\b/;
const EXTERNAL = /\b(ext|extern\w*|lateral)\b/;

/** Which shoulder rotation a typed movement name is; null for other joints, other movements or unclear names. */
export function shoulderRotationKind(name: unknown): RotationKind | null {
  const text = plain(name);
  if (!SHOULDER.test(text)) return null;
  if (/\b(ri|rm)\b/.test(text) && !/\b(re|rl)\b/.test(text)) return "ir";
  if (/\b(re|rl)\b/.test(text) && !/\b(ri|rm)\b/.test(text)) return "er";
  if (!ROTATION.test(text)) return null;
  const internal = INTERNAL.test(text), external = EXTERNAL.test(text);
  return internal === external ? null : internal ? "ir" : "er";
}

export interface TromReading { name: unknown; left: number | null | undefined; right: number | null | undefined }

/** Angles are summed as the whole degrees the mobility table prints, so the total adds up on the page. */
export function shoulderTromFromReadings(readings: TromReading[]): ShoulderTrom | null {
  const measured = (readings || [])
    .map((r) => ({ kind: shoulderRotationKind(r?.name), left: r?.left, right: r?.right }))
    .filter((r) => r.kind && (r.left != null || r.right != null));
  const er = measured.filter((r) => r.kind === "er"), ir = measured.filter((r) => r.kind === "ir");
  if (er.length === 0 || ir.length === 0) return null;
  if (er.length > 1 || ir.length > 1) return { status: "ambiguous" };
  const values = [er[0].left, er[0].right, ir[0].left, ir[0].right];
  if (values.some((v) => v == null || !Number.isFinite(v) || (v as number) < 0 || (v as number) > 180)) return null;
  const [erL, erR, irL, irR] = values.map((v) => Math.round(v as number));
  const left = { er: erL, ir: irL, total: erL + irL }, right = { er: erR, ir: irR, total: erR + irR };
  const difference = Math.abs(left.total - right.total);
  return { status: "ok", left, right, difference, band: tromBand(difference) };
}

// Only a lone angle is read; "90° com dor", ranges and values in cm are never summed.
const loneDegrees = (raw: unknown): number | null => {
  const m = /^(\d+(?:[.,]\d+)?)\s*(°|º|graus?|grados?|degrees?|deg)?$/i.exec(String(raw ?? "").trim());
  return m ? Number(m[1].replace(",", ".")) : null;
};

/** TROM of one mobility table (rows as typed); single-value rows never take part. */
export function shoulderTromFromRows(rows: unknown): ShoulderTrom | null {
  const list = Array.isArray(rows) ? rows : [];
  const typed = (v: unknown) => String(v ?? "").trim();
  const sided = list.filter((r: any) => r && r.singleValue === undefined && (typed(r.leftValue) || typed(r.rightValue)));
  const result = shoulderTromFromReadings(sided.map((r: any) => ({ name: r.joint, left: loneDegrees(r.leftValue), right: loneDegrees(r.rightValue) })));
  if (result?.status !== "ok") return result;
  // A side typed with words was dropped above as "not measured": the pair is then incomplete, not valid.
  const complete = sided.filter((r: any) => shoulderRotationKind(r.joint)).every((r: any) => loneDegrees(r.leftValue) != null && loneDegrees(r.rightValue) != null);
  return complete ? result : null;
}

const BAND_EN: Record<TromBand, string> = {
  desired: "within the desirable range (up to 5°)",
  reference: "above 5° and within the 10° reference limit",
  above: "above the 10° reference limit",
};
export const tromSummaryEn = (t: Extract<ShoulderTrom, { status: "ok" }>) =>
  `L ${t.left.total}° (ER ${t.left.er}° + IR ${t.left.ir}°) | R ${t.right.total}° (ER ${t.right.er}° + IR ${t.right.ir}°) | side difference ${t.difference}° → ${BAND_EN[t.band]}`;

/** Fixed rule sent with the computed arc; never built from request data. */
export const SHOULDER_TROM_RULE =
  "SHOULDER TROM RULE: the total rotation arc (TROM = external + internal rotation of the same shoulder) was computed by the system from the mobility rows. Report each side's total and the side difference in degrees exactly as supplied and read them together with the individual rotations: a loss of one rotation with a preserved total arc is a different finding from a reduced total arc. Reference adopted by the service for the side difference: up to 5° desirable, up to 10° reference limit, above 10° beyond the reference. It is a descriptive finding to relate to the complaint, the sport/task and the hypothesis, never a diagnosis by itself. Never compute a total arc that was not supplied.";

/** Prompt lines for one mobility table; "" when the pair is absent or incomplete. */
export function shoulderTromPromptBlock(rows: unknown): string {
  const t = shoulderTromFromRows(rows);
  if (!t) return "";
  if (t.status === "ambiguous") return "SHOULDER TOTAL ROTATION ARC (TROM): not computed, because more than one internal or external shoulder rotation row is recorded and the pairing is not explicit. Do not compute it.";
  return `SHOULDER TOTAL ROTATION ARC (TROM = ER + IR, whole degrees): ${tromSummaryEn(t)}\n${SHOULDER_TROM_RULE}`;
}
