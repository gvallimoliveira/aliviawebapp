import { normalizeAssessmentPurpose } from "@/lib/assessmentPurpose";
import {
  SENIOR_MODULE_VERSION, ageOnDate, cleanAnswers,
  type AssessmentLinkKind, type SeniorAnswers, type SeniorRecord,
} from "@/lib/seniorModule";

export interface SeniorLinkInput {
  answers: SeniorAnswers;
  sex: string;
  birthDate: string;
  painRegions: string[];
  painScore: number | null;
}

const ageRangeKey = (age: number | null): string => {
  if (age == null) return "";
  if (age < 25) return "anamnesis.age.under_25";
  if (age < 35) return "anamnesis.age.25_34";
  if (age < 45) return "anamnesis.age.35_44";
  if (age <= 55) return "anamnesis.age.45_55";
  return "anamnesis.age.over_55";
};

/**
 * Relato gravado pelo link 60+. Sem dor relatada, a avaliação entra como
 * prevenção (dor não medida, nunca zero); com dor, só regiões e intensidade,
 * sem inventar o restante da caracterização que o link não pergunta.
 */
export function buildSeniorAnamnesis(input: SeniorLinkInput, now: Date = new Date()): Record<string, any> {
  const hasPain = input.answers.hasPain === "yes" && input.painRegions.length > 0 && input.painScore != null;
  const senior: SeniorRecord = {
    version: SENIOR_MODULE_VERSION,
    answers: cleanAnswers(input.answers),
    completedAt: now.toISOString(),
  };
  const linkKind: AssessmentLinkKind = "60mais";
  return normalizeAssessmentPurpose({
    chiefComplaint: "", chiefComplaints: [], customComplaint: "",
    onset: "", painTypes: [], evolution: "", aggravatingFactors: "", relievingFactors: "",
    activityLevel: "", hasGymAccess: "", painDuration: "", hasPriorSurgery: "", surgeryDetails: "",
    painSubArea: [], hadTwist: "", hadSprain: "", hadDislocation: "", ottawaPositive: "",
    hasLocalSwelling: "", hasScapulaPain: "",
    painRegions: hasPain ? input.painRegions : [],
    painScore: hasPain ? input.painScore : null,
    painScoreMode: "general", painScoresPerRegion: {},
    sex: input.sex,
    birthDate: input.birthDate,
    ageRange: ageRangeKey(ageOnDate(input.birthDate, now)),
    assessmentPurpose: hasPain ? "symptomatic" : "prevention",
    ...(hasPain ? {} : { preventionGoals: ["prevention", "mobility"] }),
    linkKind,
    senior,
  });
}

/**
 * Bloco 60+ respondido ao final do link padrão (ou da reavaliação): acrescenta
 * o relato à avaliação já enviada, sem alterar o que foi respondido antes.
 */
export function withSeniorAddOn(
  anamnesis: Record<string, any> | null | undefined,
  answers: SeniorAnswers,
  now: Date = new Date(),
  basics: { sex?: string; birthDate?: string } = {},
): Record<string, any> {
  const { hasPain: _pain, ...rest } = cleanAnswers(answers);
  const senior: SeniorRecord = { version: SENIOR_MODULE_VERSION, answers: rest, completedAt: now.toISOString() };
  const linkKind: AssessmentLinkKind = "padrao+60mais";
  const base = anamnesis || {};
  return {
    ...base,
    // Sexo e nascimento só preenchem o que a avaliação ainda não tinha.
    ...(!base.sex && basics.sex ? { sex: basics.sex } : {}),
    ...(!base.birthDate && basics.birthDate ? { birthDate: basics.birthDate } : {}),
    linkKind,
    senior,
  };
}

/** "Sim" numa das 4 perguntas de segurança do bloco: fica registrado como sinal de atenção, sem apagar nada. */
export function withSeniorAddOnSafety(anamnesis: Record<string, any> | null | undefined, yesKeys: string[]): Record<string, any> {
  const previous = Array.isArray(anamnesis?.linkRedFlags) ? anamnesis!.linkRedFlags : [];
  return { ...(anamnesis || {}), linkRedFlags: [...new Set([...previous, ...yesKeys])] };
}
