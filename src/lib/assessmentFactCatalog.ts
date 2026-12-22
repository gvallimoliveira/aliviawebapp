// Facts the app already holds about a patient (registration + one assessment), under neutral keys.
// A form template may point a field at a key (TemplateField.import); the value is copied only on the
// professional's request and carries the day it was measured. This file knows the app's own data only:
// which field of which form receives a fact is template data, never code.
import { gripFacts } from "@/lib/assessmentFacts";
import { readProfessionalPlan } from "@/lib/professionalPlan";
import { cleanExam, readSeniorExam } from "@/lib/seniorModule";
import { seniorMeasures } from "@/lib/seniorSynthesis";
import { KATZ_DEF, ROOM_IDS, cleanRooms, instrumentScore, meemTotal } from "@/lib/seniorInstruments";
import type { TemplateField, TemplateResponses, TemplateSchema } from "@/lib/formTemplate";

export interface FactPatient {
  occupation?: string | null; schooling_years?: number | null; marital_status?: string | null; birthplace?: string | null; living_situation?: string | null;
}
export interface FactAssessment { id: string; created_at: string; pain_score?: number | null; anamnesis_data?: any }
export type FactValue = string | number;
export type Facts = Record<string, FactValue>;
/** Where an imported answer came from; kept beside the answers, never printed as a measurement of the form's own day. */
export interface ImportOrigin { assessmentId: string; date: string; value: FactValue }
export type ImportOrigins = Record<string, ImportOrigin>;

const MARITAL: Record<string, string> = { single: "Solteiro(a)", married: "Casado(a)", stable_union: "União estável", divorced: "Divorciado(a)", widowed: "Viúvo(a)" };
const ROOM_LABEL: Record<string, string> = { bedroom: "Quarto", bathroom: "Banheiro", living: "Sala", stairs: "Escadas", other: "Outros" };
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const txt = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Calendar day of the assessment in Brazil; UTC would roll late-evening visits to the next day. */
export function assessmentDay(createdAt: string): string {
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Only what was recorded: a missing measurement has no key, so nothing blank or assumed is ever copied. */
export function collectFacts(assessment: FactAssessment | null | undefined, patient: FactPatient | null | undefined): Facts {
  const out: Facts = {};
  const put = (key: string, value: FactValue | null | undefined | "") => { if (value !== null && value !== undefined && value !== "") out[key] = value; };

  put("patient.occupation", txt(patient?.occupation));
  put("patient.schooling_years", num(patient?.schooling_years));
  if (num(patient?.schooling_years) != null) put("patient.schooling", `${patient!.schooling_years} ${patient!.schooling_years === 1 ? "ano" : "anos"} de estudo`);
  put("patient.marital_status", MARITAL[txt(patient?.marital_status)] || "");
  put("patient.birthplace", txt(patient?.birthplace));
  put("patient.living_situation", txt(patient?.living_situation));
  if (!assessment) return out;

  const an = assessment.anamnesis_data || {};
  put("assessment.complaint", txt(an.chiefComplaint) || txt(an.complaint));
  put("assessment.pain_score", num(assessment.pain_score));
  put("assessment.medications", txt(an.medications));
  put("assessment.comorbidities", txt(an.comorbidities));
  put("assessment.history", txt(an.history));
  put("assessment.complementary_exams", txt(an.complementaryExams));

  const exam = cleanExam(readSeniorExam(an));
  put("vitals.hr", num(exam.hr));
  put("vitals.rr", num(exam.rr));
  put("vitals.spo2", num(exam.spo2));
  if (num(exam.restBp?.sys) != null && num(exam.restBp?.dia) != null) put("vitals.bp", `${exam.restBp!.sys}/${exam.restBp!.dia}`);
  put("vitals.auscultation", txt(exam.auscultation));
  put("senior.tug_s", num(exam.tug?.seconds));
  put("senior.sts5_s", num(exam.sts5?.seconds));
  if (num(exam.calf?.cm) != null && exam.calf?.side) put(`senior.calf_${exam.calf.side}_cm`, exam.calf.cm as number);
  put("senior.katz", instrumentScore(KATZ_DEF, exam.katz).total);
  put("senior.mmse", meemTotal(exam.cognitive?.domains).total ?? (exam.cognitive?.instrument === "meem" ? num(exam.cognitive?.score) : null));
  put("senior.sarcf", seniorMeasures(an).find((m) => m.id === "sarcf")?.value ?? null);
  const rooms = cleanRooms(exam.rooms);
  put("senior.rooms", ROOM_IDS.filter((r) => rooms[r]).map((r) => `${ROOM_LABEL[r]}: ${rooms[r]}`).join("\n"));

  // Grip: each registered attempt keeps its place; a single registered value counts as the first attempt.
  const grip = gripFacts(an.strengthTable)[0];
  for (const side of ["left", "right"] as const) {
    const s = grip?.[side];
    if (!s) continue;
    const values = s.values.length ? s.values : s.registered != null ? [s.registered] : [];
    values.slice(0, 3).forEach((v, i) => put(`grip.${side}.trial${i + 1}`, v));
  }

  const plan = readProfessionalPlan(an.professionalPlan);
  put("plan.goals", plan.goals.map((g) => g.goal).filter(Boolean).join("\n"));
  put("plan.referrals", plan.referrals || "");
  return out;
}

const isBlank = (v: unknown) => v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);
const same = (a: unknown, b: unknown) => String(a ?? "").trim().replace(",", ".") === String(b ?? "").trim().replace(",", ".");

function shape(field: Pick<TemplateField, "type">, value: FactValue): unknown {
  if (field.type === "number" || field.type === "scale" || field.type === "grid") return typeof value === "number" ? String(value).replace(".", ",") : value;
  return String(value);
}

export interface ImportPlan { responses: TemplateResponses; origins: ImportOrigins; filled: number }

/**
 * Copies the mapped facts into the answers. An answer typed by the professional is never replaced:
 * a field is written only while blank, or while it still holds exactly what an earlier import put there.
 */
export function planImport(schema: TemplateSchema, responses: TemplateResponses, origins: ImportOrigins | null | undefined, facts: Facts, source: { assessmentId: string; date: string }): ImportPlan {
  const next: TemplateResponses = { ...responses };
  const nextOrigins: ImportOrigins = { ...(origins || {}) };
  let filled = 0;
  const writable = (current: unknown, ref: string) => isBlank(current) || (!!nextOrigins[ref] && same(current, nextOrigins[ref].value));
  for (const field of schema.sections.flatMap((s) => s.fields)) {
    if (field.import && field.type !== "grid" && facts[field.import] !== undefined && writable(next[field.id], field.id)) {
      const value = shape(field, facts[field.import]);
      if (!same(next[field.id], value) || !nextOrigins[field.id]) filled += 1;
      next[field.id] = value;
      nextOrigins[field.id] = { ...source, value: value as FactValue };
    }
    if (field.type === "grid" && field.importCells) {
      const grid: Record<string, Record<string, unknown>> = { ...((next[field.id] as Record<string, Record<string, unknown>>) || {}) };
      for (const [cell, key] of Object.entries(field.importCells)) {
        const [rowId, colId] = cell.split(".");
        const ref = `${field.id}.${cell}`;
        if (!rowId || !colId || facts[key] === undefined || !writable(grid[rowId]?.[colId], ref)) continue;
        const value = shape(field, facts[key]);
        if (!same(grid[rowId]?.[colId], value) || !nextOrigins[ref]) filled += 1;
        grid[rowId] = { ...(grid[rowId] || {}), [colId]: value };
        nextOrigins[ref] = { ...source, value: value as FactValue };
      }
      if (Object.keys(grid).length) next[field.id] = grid;
    }
  }
  return { responses: next, origins: nextOrigins, filled };
}

/** Origins still true: the answer on screen is the imported one. An edited answer loses its origin label. */
export function liveOrigins(responses: TemplateResponses, origins: ImportOrigins | null | undefined): ImportOrigins {
  const out: ImportOrigins = {};
  for (const [ref, origin] of Object.entries(origins || {})) {
    const parts = ref.split(".");
    const current = parts.length === 3 ? (responses[parts[0]] as Record<string, Record<string, unknown>> | undefined)?.[parts[1]]?.[parts[2]] : responses[ref];
    if (origin && typeof origin.date === "string" && !isBlank(current) && same(current, origin.value)) out[ref] = origin;
  }
  return out;
}

/** True when the template maps at least one field to a fact. */
export const hasImportMapping = (schema: TemplateSchema): boolean =>
  schema.sections.some((s) => s.fields.some((f) => !!f.import || (f.importCells && Object.keys(f.importCells).length > 0)));

/** Suggested source: the most recent assessment; `stale` warns when it is older than 30 days before the form's day. */
export function suggestSource<T extends FactAssessment>(list: T[], formDay: string): { assessment: T; stale: boolean } | null {
  const sorted = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const first = sorted[0];
  if (!first) return null;
  const days = (new Date(`${formDay}T12:00:00`).getTime() - new Date(`${assessmentDay(first.created_at)}T12:00:00`).getTime()) / 86400000;
  return { assessment: first, stale: !(days <= 30) };
}
