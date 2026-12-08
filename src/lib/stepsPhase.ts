/**
 * Degrau do STEPS: o método da marca, com 6 degraus mais a fase extraoficial
 * "Acompanhamento e prevenção". O degrau é escolhido pelo profissional e vive
 * no plano do paciente (periodization_plans.steps_step); as fases do
 * macrociclo ficam internas, só para periodização e carga, e apenas SUGEREM
 * um degrau. Nada aqui grava dados.
 */
import { DISCHARGE_PHASE, MACRO_PHASES, MAINTENANCE_PHASE, isMaintenancePhase } from "@/lib/periodization";

export type StepsLang = "pt" | "en" | "es";
export type StepsNumber = "1" | "2" | "3" | "4" | "5" | "6";
export type StepsStep = StepsNumber | "maintenance";

/** Evento disparado quando o degrau ou a alta mudam, para as telas abertas se atualizarem. */
export const STEPS_PHASE_EVENT = "alivia:steps-phase-changed";

/** Dor a partir da qual o degrau inicial (controle de dor) é sugerido ao profissional. */
export const SUGGEST_PAIN_STEP_MIN_PAIN = 6;

/** Semanas no mesmo degrau a partir das quais ele aparece como parado. */
export const STALLED_STEP_WEEKS = 4;

export const STEPS_TOTAL = 6;

type L = Record<StepsLang, string>;
const T = (pt: string, en: string, es: string): L => ({ pt, en, es });

export interface StepsStepDef {
  step: StepsStep;
  /** Nome técnico, usado no prontuário, no resumo e nos indicadores. */
  technical: L;
  /** Nome de leigo, usado no painel do paciente. */
  lay: L;
  /** Frase fixa do painel: o foco do momento, sem prazo nem promessa. */
  focus: L;
}

export const STEPS_STEPS: StepsStepDef[] = [
  {
    step: "1",
    technical: T("Controle de dor e inflamação", "Pain and inflammation control", "Control del dolor y la inflamación"),
    lay: T("Acalmar a dor", "Settling the pain", "Calmar el dolor"),
    focus: T(
      "O foco agora é reduzir a dor e a irritação, com movimento orientado e sem forçar.",
      "The focus now is to reduce pain and irritation, with guided movement and without forcing.",
      "El foco ahora es reducir el dolor y la irritación, con movimiento orientado y sin forzar.",
    ),
  },
  {
    step: "2",
    technical: T("Reparo e cicatrização tecidual", "Tissue repair and healing", "Reparación y cicatrización tisular"),
    lay: T("Proteger e recuperar o tecido", "Protecting and recovering the tissue", "Proteger y recuperar el tejido"),
    focus: T(
      "O foco é dar condições para o tecido se recuperar, com carga leve e controlada.",
      "The focus is to give the tissue the conditions to recover, with light and controlled load.",
      "El foco es dar condiciones para que el tejido se recupere, con carga ligera y controlada.",
    ),
  },
  {
    step: "3",
    technical: T("Mobilidade e flexibilidade", "Mobility and flexibility", "Movilidad y flexibilidad"),
    lay: T("Recuperar o movimento", "Getting movement back", "Recuperar el movimiento"),
    focus: T(
      "O foco é devolver a amplitude e a liberdade de movimento.",
      "The focus is to restore range and freedom of movement.",
      "El foco es devolver la amplitud y la libertad de movimiento.",
    ),
  },
  {
    step: "4",
    technical: T("Força e controle motor geral", "General strength and motor control", "Fuerza y control motor general"),
    lay: T("Ganho de força", "Building strength", "Ganancia de fuerza"),
    focus: T(
      "O foco é reconstruir a força e a tolerância ao esforço, aumentando a carga aos poucos.",
      "The focus is to rebuild strength and tolerance to effort, increasing load gradually.",
      "El foco es reconstruir la fuerza y la tolerancia al esfuerzo, aumentando la carga poco a poco.",
    ),
  },
  {
    step: "5",
    technical: T("Força e controle específico", "Specific strength and control", "Fuerza y control específico"),
    lay: T("Força para a sua atividade", "Strength for your activity", "Fuerza para tu actividad"),
    focus: T(
      "O foco é preparar o corpo para as exigências da sua rotina, trabalho ou esporte.",
      "The focus is to prepare the body for the demands of your routine, work or sport.",
      "El foco es preparar el cuerpo para las exigencias de tu rutina, trabajo o deporte.",
    ),
  },
  {
    step: "6",
    technical: T("Retorno à atividade e alta", "Return to activity and discharge", "Retorno a la actividad y alta"),
    lay: T("Volta às atividades", "Back to your activities", "Vuelta a las actividades"),
    focus: T(
      "O foco é voltar ao que você fazia com segurança, rumo à alta.",
      "The focus is to return safely to what you used to do, on the way to discharge.",
      "El foco es volver con seguridad a lo que hacías, rumbo al alta.",
    ),
  },
];

/** Fase extraoficial, sem número e fora da escada: alternativa à alta para quem segue sem queixa ativa. */
export const STEPS_MAINTENANCE: StepsStepDef = {
  step: "maintenance",
  technical: T(MAINTENANCE_PHASE.name, "Follow-up and prevention", "Seguimiento y prevención"),
  lay: T("Acompanhamento e prevenção", "Follow-up and prevention", "Seguimiento y prevención"),
  focus: T(
    "Sem queixa ativa no momento: o foco é manter o que você conquistou e prevenir novas lesões.",
    "No active complaint right now: the focus is to keep what you have gained and prevent new injuries.",
    "Sin molestia activa por ahora: el foco es mantener lo que lograste y prevenir nuevas lesiones.",
  ),
};

const DISCHARGE_TEXT = {
  title: T("Alta", "Discharge", "Alta"),
  focus: T(
    "Este ciclo de tratamento foi encerrado por quem acompanha você.",
    "This treatment cycle was closed by your care provider.",
    "Este ciclo de tratamiento fue cerrado por quien te acompaña.",
  ),
};

export function isStepsStep(value: unknown): value is StepsStep {
  return value === "maintenance" || STEPS_STEPS.some((s) => s.step === value);
}

export function stepsStepDef(step: string | null | undefined): StepsStepDef | null {
  if (step === "maintenance") return STEPS_MAINTENANCE;
  return STEPS_STEPS.find((s) => s.step === step) ?? null;
}

/** Posição na escada (1..6); nula para acompanhamento e prevenção ou valor desconhecido. */
export function stepsStepNumber(step: string | null | undefined): number | null {
  return STEPS_STEPS.some((s) => s.step === step) ? Number(step) : null;
}

/** Rótulo técnico: "4 · Força e controle motor geral"; acompanhamento e prevenção sem número. */
export function stepsStepLabel(step: string | null | undefined, lang: StepsLang = "pt"): string | null {
  const def = stepsStepDef(step);
  if (!def) return null;
  const n = stepsStepNumber(step);
  return n ? `${n} · ${def.technical[lang]}` : def.technical[lang];
}

/** O que o paciente lê para um degrau: "Ganho de força · 4/6". */
export function stepsPatientLabel(step: string | null | undefined, lang: StepsLang = "pt"): string | null {
  const def = stepsStepDef(step);
  if (!def) return null;
  const n = stepsStepNumber(step);
  return n ? `${def.lay[lang]} · ${n}/${STEPS_TOTAL}` : def.lay[lang];
}

export interface PatientStepsRow {
  kind: string;
  provider_id: string;
  step: string | null;
  discharged: boolean;
  marked_at: string | null;
}

export interface PatientStepsView {
  key: string;
  title: string;
  focus: string;
  /** Posição do degrau (1..6); nula na alta e em acompanhamento e prevenção. */
  position: number | null;
  total: number | null;
  discharged: boolean;
  markedAt: string | null;
}

/**
 * Monta o que o paciente vê. Só existe degrau quando o profissional escolheu
 * um (ou registrou a alta): linhas sem degrau conhecido são descartadas, nunca
 * completadas. Nunca há prazo, semanas previstas ou promessa de resultado.
 */
export function patientStepsView(row: PatientStepsRow, lang: StepsLang = "pt"): PatientStepsView | null {
  const key = `${row.kind}:${row.provider_id}`;
  if (row.discharged) {
    return { key, title: DISCHARGE_TEXT.title[lang], focus: DISCHARGE_TEXT.focus[lang], position: null, total: null, discharged: true, markedAt: row.marked_at ?? null };
  }
  const def = stepsStepDef(row.step);
  if (!def) return null;
  const position = stepsStepNumber(row.step);
  return { key, title: def.lay[lang], focus: def.focus[lang], position, total: position ? STEPS_TOTAL : null, discharged: false, markedAt: row.marked_at ?? null };
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/**
 * Degraus equivalentes a uma fase do macrociclo, apenas como SUGESTÃO ao
 * profissional (nunca aplicados sozinhos). Cicatrização tecidual pode ser o
 * degrau 1 ou 2; o degrau 3 (mobilidade) não tem equivalente e fases com nome
 * próprio não sugerem nada.
 */
export function stepsForMacroPhase(name: string | null | undefined): StepsStep[] {
  if (!name) return [];
  if (isMaintenancePhase(name)) return ["maintenance"];
  const n = norm(name);
  if (n === norm(STEPS_STEPS[0].technical.pt)) return ["1"];
  const key = MACRO_PHASES.find((p) => norm(p.name) === n)?.key;
  if (key === "healing") return ["1", "2"];
  if (key === "hypertrophy") return ["4"];
  if (key === "power") return ["5"];
  if (key === "rts") return ["6"];
  return [];
}

/**
 * Sugestão a partir da última avaliação, nunca gravada nem mostrada ao
 * paciente: só os casos inequívocos — avaliação de prevenção aponta
 * acompanhamento e prevenção; dor alta aponta o degrau 1. Dor não medida e
 * dor moderada ficam sem sugestão.
 */
export function suggestStepsStep(assessment: { pain_score?: number | null; anamnesis_data?: any } | null | undefined): StepsStep | null {
  if (!assessment) return null;
  if (assessment.anamnesis_data?.assessmentPurpose === "prevention") return "maintenance";
  const pain = assessment.pain_score;
  if (typeof pain !== "number" || Number.isNaN(pain)) return null;
  return pain >= SUGGEST_PAIN_STEP_MIN_PAIN ? "1" : null;
}

/** Degrau parado: mesmo degrau há 4 semanas ou mais. Acompanhamento e prevenção nunca alarma. */
export function isStalledStep(step: string | null | undefined, weeks: number | null | undefined): boolean {
  return stepsStepNumber(step) !== null && typeof weeks === "number" && weeks >= STALLED_STEP_WEEKS;
}

/** Nome do degrau para o resumo do prontuário; a alta registrada prevalece. */
export function planStepsName(plan: { status?: string | null; steps_step?: string | null } | null | undefined, lang: StepsLang = "pt"): string | null {
  if (!plan) return null;
  if (plan.status === "completed") return DISCHARGE_PHASE.name;
  return stepsStepLabel(plan.steps_step, lang);
}
