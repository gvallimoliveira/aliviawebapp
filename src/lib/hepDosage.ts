import { z } from "zod";

export const hepSetsSchema = z.coerce.number().int().min(1).max(5);
export const hepRepetitionsSchema = z.coerce.number().int().min(1).max(25);
export const hepIsometrySchema = z.coerce.number().int().min(5).max(60);

export const HEP_SET_OPTIONS = Array.from({ length: 5 }, (_, i) => String(i + 1));
export const HEP_REPETITION_OPTIONS = Array.from({ length: 25 }, (_, i) => String(i + 1));
export const HEP_ISOMETRY_OPTIONS = Array.from({ length: 56 }, (_, i) => String(i + 5));

/** Existing HEPs store either repetitions or hold time in reps; never rewrite legacy text on mount. */
export function readHepDosage(reps: string) {
  const hold = reps.trim().match(/^(\d+)\s*(?:s|seg(?:undos)?|sec(?:onds)?|segundos)\.?$/i);
  return hold ? { mode: "isometry" as const, value: hold[1] } : { mode: "repetitions" as const, value: reps };
}

export function writeHepDosage(mode: "repetitions" | "isometry", value: string): string | null {
  const parsed = (mode === "isometry" ? hepIsometrySchema : hepRepetitionsSchema).safeParse(value);
  if (!parsed.success) return null;
  return mode === "isometry" ? `${parsed.data}s` : String(parsed.data);
}