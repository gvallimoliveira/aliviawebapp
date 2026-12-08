/**
 * Fase do tratamento (STEPS) fora do controle de carga.
 *
 * A fase vive no mesmo plano usado pelo macrociclo (periodization_plans +
 * periodization_cycles); aqui ficam apenas a leitura para o paciente e a
 * sugestão oferecida ao profissional. Nada aqui grava dados.
 */
import { DISCHARGE_PHASE, MACRO_PHASES, MAINTENANCE_PHASE, isMaintenancePhase } from "@/lib/periodization";

export type StepsLang = "pt" | "en" | "es";
export type StepsPhaseKey = "healing" | "hypertrophy" | "power" | "rts" | "maintenance" | "discharge";

/** Evento disparado quando a fase atual ou a alta mudam, para as telas abertas se atualizarem. */
export const STEPS_PHASE_EVENT = "alivia:steps-phase-changed";

/** Dor a partir da qual a fase inicial de proteção é sugerida ao profissional. */
export const SUGGEST_HEALING_MIN_PAIN = 6;

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Chave da fase padrão a partir do nome salvo; fases renomeadas pelo profissional não têm chave. */
export function stepsPhaseKey(name: string | null | undefined): StepsPhaseKey | null {
  if (!name) return null;
  const n = norm(name);
  if (n === norm(DISCHARGE_PHASE.name)) return "discharge";
  if (isMaintenancePhase(name)) return "maintenance";
  const found = MACRO_PHASES.find((p) => norm(p.name) === n);
  return (found?.key as StepsPhaseKey) ?? null;
}

const T = (pt: string, en: string, es: string): Record<StepsLang, string> => ({ pt, en, es });

/** Texto fixo da plataforma para o paciente: o que a fase significa, sem promessa de prazo. */
export const PATIENT_PHASE_TEXT: Record<StepsPhaseKey, { title: Record<StepsLang, string>; focus: Record<StepsLang, string> }> = {
  healing: {
    title: T("Controle da dor e proteção", "Pain control and protection", "Control del dolor y protección"),
    focus: T(
      "O foco agora é acalmar a região e proteger o tecido enquanto ele se recupera.",
      "The focus now is to settle the area and protect the tissue while it recovers.",
      "El foco ahora es calmar la zona y proteger el tejido mientras se recupera.",
    ),
  },
  hypertrophy: {
    title: T("Ganho de força", "Building strength", "Ganancia de fuerza"),
    focus: T(
      "O foco agora é reconstruir a força e a tolerância ao esforço, aumentando a carga aos poucos.",
      "The focus now is to rebuild strength and tolerance to effort, increasing load gradually.",
      "El foco ahora es reconstruir la fuerza y la tolerancia al esfuerzo, aumentando la carga poco a poco.",
    ),
  },
  power: {
    title: T("Potência e movimentos rápidos", "Power and fast movements", "Potencia y movimientos rápidos"),
    focus: T(
      "O foco agora é treinar velocidade, saltos e mudanças de direção.",
      "The focus now is to train speed, jumps and changes of direction.",
      "El foco ahora es entrenar velocidad, saltos y cambios de dirección.",
    ),
  },
  rts: {
    title: T("Retorno ao esporte", "Return to sport", "Retorno al deporte"),
    focus: T(
      "O foco agora é treinar as exigências do seu esporte ou da sua atividade.",
      "The focus now is to train the demands of your sport or activity.",
      "El foco ahora es entrenar las exigencias de tu deporte o actividad.",
    ),
  },
  maintenance: {
    title: T("Acompanhamento e prevenção", "Follow-up and prevention", "Seguimiento y prevención"),
    focus: T(
      "Sem queixa ativa no momento: o foco é manter o que você conquistou e prevenir novas lesões.",
      "No active complaint right now: the focus is to keep what you have gained and prevent new injuries.",
      "Sin molestia activa por ahora: el foco es mantener lo que lograste y prevenir nuevas lesiones.",
    ),
  },
  discharge: {
    title: T("Alta", "Discharge", "Alta"),
    focus: T(
      "Este ciclo de tratamento foi encerrado por quem acompanha você.",
      "This treatment cycle was closed by your care provider.",
      "Este ciclo de tratamiento fue cerrado por quien te acompaña.",
    ),
  },
};

export interface PatientStepsRow {
  kind: string;
  provider_id: string;
  phase_name: string | null;
  phase_position: number | null;
  total_phases: number | null;
  discharged: boolean;
  marked_at: string | null;
}

export interface PatientStepsView {
  key: string;
  title: string;
  focus: string | null;
  /** Posição da fase (1..total); nula na alta ou sem posição conhecida. */
  position: number | null;
  total: number | null;
  discharged: boolean;
}

/**
 * Monta o que o paciente vê. Só existe fase quando o profissional marcou uma
 * (ou registrou a alta): linhas sem marcação são descartadas, nunca completadas.
 */
export function patientStepsView(row: PatientStepsRow, lang: StepsLang = "pt"): PatientStepsView | null {
  const key = `${row.kind}:${row.provider_id}`;
  if (row.discharged) {
    const text = PATIENT_PHASE_TEXT.discharge;
    return { key, title: text.title[lang], focus: text.focus[lang], position: null, total: row.total_phases ?? null, discharged: true };
  }
  const name = (row.phase_name || "").trim();
  if (!name) return null;
  const phaseKey = stepsPhaseKey(name);
  const text = phaseKey ? PATIENT_PHASE_TEXT[phaseKey] : null;
  // A fase de acompanhamento não é uma etapa da escada: aparece sem "5 de 5".
  const position = phaseKey !== "maintenance" && row.phase_position && row.total_phases && row.phase_position <= row.total_phases ? row.phase_position : null;
  return {
    key,
    // Fase com nome próprio do profissional aparece como ele escreveu, sem explicação inventada.
    title: text ? text.title[lang] : name,
    focus: text ? text.focus[lang] : null,
    position,
    total: position ? row.total_phases : null,
    discharged: false,
  };
}

/**
 * Sugestão para o profissional, nunca gravada nem mostrada ao paciente: só os
 * casos inequívocos — avaliação de prevenção aponta acompanhamento e prevenção;
 * dor alta na última avaliação aponta a fase de proteção. Dor não medida e
 * dor moderada ficam sem sugestão.
 */
export function suggestStepsPhaseName(assessment: { pain_score?: number | null; anamnesis_data?: any } | null | undefined): string | null {
  if (!assessment) return null;
  if (assessment.anamnesis_data?.assessmentPurpose === "prevention") return MAINTENANCE_PHASE.name;
  const pain = assessment.pain_score;
  if (typeof pain !== "number" || Number.isNaN(pain)) return null;
  return pain >= SUGGEST_HEALING_MIN_PAIN ? MACRO_PHASES[0].name : null;
}
