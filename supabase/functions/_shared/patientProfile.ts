/**
 * Cadastro do paciente como contexto da impressão clínica: só o que foi preenchido, com limites
 * de tamanho, sem identificação (nome, e-mail, CPF, endereço e telefone nunca entram).
 */
import { assessmentAge } from "./assessmentFacts.ts";

export interface PatientProfile {
  birthDate?: string;
  occupation?: string;
  schoolingYears?: number;
  birthplace?: string;
  maritalStatus?: string;
  livingSituation?: string;
}

const MARITAL: Record<string, string> = {
  single: "single", married: "married", stable_union: "domestic partnership", divorced: "divorced", widowed: "widowed",
};
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Aceita o cadastro (snake_case) ou o corpo da requisição (camelCase); o que não é válido some. */
export function cleanPatientProfile(raw: unknown): PatientProfile {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: PatientProfile = {};
  const birth = text(r.birthDate ?? r.birth_date, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(birth)) out.birthDate = birth;
  const occupation = text(r.occupation, 120);
  if (occupation) out.occupation = occupation;
  const years = r.schoolingYears ?? r.schooling_years;
  if (typeof years === "number" && Number.isFinite(years) && years >= 0 && years <= 40) out.schoolingYears = Math.round(years);
  const birthplace = text(r.birthplace, 120);
  if (birthplace) out.birthplace = birthplace;
  const marital = text(r.maritalStatus ?? r.marital_status, 40);
  if (MARITAL[marital]) out.maritalStatus = marital;
  const living = text(r.livingSituation ?? r.living_situation, 200);
  if (living) out.livingSituation = living;
  return out;
}

/** Idade em anos completos no dia da avaliação; nula sem nascimento válido. */
export const profileAge = (profile: PatientProfile, day: unknown): number | null =>
  assessmentAge(profile.birthDate, String(day || "").slice(0, 10));

/** Linhas do cadastro para o prompt; vazio quando nada foi preenchido. */
export function buildPatientProfileBlock(raw: unknown, day: unknown): string {
  const p = cleanPatientProfile(raw);
  const age = profileAge(p, day);
  const lines = [
    age != null ? `Age on the assessment day: ${age} years (exact; never write an age range)` : "",
    p.occupation ? `Occupation: ${p.occupation}` : "",
    p.schoolingYears != null ? `Schooling: ${p.schoolingYears} year(s) of study` : "",
    p.maritalStatus ? `Marital status: ${MARITAL[p.maritalStatus]}` : "",
    p.livingSituation ? `Lives with / living arrangement (as typed): ${p.livingSituation}` : "",
    p.birthplace ? `Place of birth: ${p.birthplace}` : "",
  ].filter(Boolean);
  if (!lines.length) return "";
  return `\nPATIENT REGISTRATION (recorded by the care team; items not listed are unknown):\n${lines.map((l) => `- ${l}`).join("\n")}`;
}

export const PATIENT_PROFILE_RULE = `- PATIENT REGISTRATION: when that block is present, open the "picture" part with one short sentence of profile using only the listed items (exact age in years, occupation, schooling, marital status, living arrangement, place of birth), in formal third person. An item that is not listed is unknown: do not mention it, guess it or replace the age by a range. These items are context only: do not draw clinical or social conclusions from marital status, place of birth or schooling, and mention the living arrangement only as recorded (it may be related to support at home, never to a risk that was not measured).`;
