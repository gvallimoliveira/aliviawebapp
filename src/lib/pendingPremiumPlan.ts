// Plano de tratamento da autoavaliação Premium que ficou por gerar.
// Quem fechou a página no resultado continua com direito ao plano: a mesma
// avaliação paga gera depois, pelo painel, sem refazer perguntas.
import { supabase } from "@/integrations/supabase/client";
import { normalizeAnamnesis, normalizeTestResults } from "@/lib/anamnesisCompat";

const COVERED = new Set(["paid", "covered"]);

export interface PendingPlanAssessment {
  id?: string;
  type?: string | null;
  user_id?: string | null;
  professional_id?: string | null;
  clinic_id?: string | null;
  payment_status?: string | null;
  diagnosis?: unknown;
  treatment_plan?: unknown;
  red_flags?: any;
  anamnesis_data?: unknown;
  test_results?: unknown;
}

/**
 * Só a autoavaliação Premium do próprio paciente, paga, com hipótese pronta e
 * sem plano. Avaliações de profissional/clínica seguem o fluxo deles, e um
 * sinal de alerta positivo nunca libera exercícios por aqui.
 */
export function isOwnPremiumSelfAssessment(a: PendingPlanAssessment | null | undefined, userId: string | null | undefined): boolean {
  if (!a || !userId) return false;
  if (a.type !== "premium" || a.professional_id || a.clinic_id) return false;
  return a.user_id === userId;
}

export function canGeneratePendingPremiumPlan(a: PendingPlanAssessment | null | undefined, userId: string | null | undefined): boolean {
  if (!isOwnPremiumSelfAssessment(a, userId)) return false;
  if (!a.diagnosis || a.treatment_plan) return false;
  if (!COVERED.has(String(a.payment_status))) return false;
  if (a.red_flags?.any_positive === true) return false;
  return true;
}

/** A mais recente primeiro (a lista do painel já vem do mais novo ao mais antigo). */
export function findPendingPremiumPlan<T extends PendingPlanAssessment>(list: T[] | null | undefined, userId: string | null | undefined): T | null {
  return (list || []).find((a) => canGeneratePendingPremiumPlan(a, userId)) ?? null;
}

/** Separa o que foi salvo junto em test_results, como a tela da autoavaliação envia. */
export function splitSavedResults(raw: unknown): { questionnaireResults: any[]; testResults: any[] } {
  const all = normalizeTestResults(raw);
  return {
    questionnaireResults: all.filter((r: any) => r?.questionnaireId),
    testResults: all.filter((r: any) => r?.testId && !r?.questionnaireId),
  };
}

export async function generatePendingPremiumPlan(a: PendingPlanAssessment & { id: string }, language: string): Promise<any> {
  const { questionnaireResults, testResults } = splitSavedResults(a.test_results);
  const { data, error } = await supabase.functions.invoke("generate-treatment", {
    body: {
      anamnesisData: normalizeAnamnesis(a.anamnesis_data),
      testResults,
      questionnaireResults,
      diagnosis: a.diagnosis,
      mode: "premium",
      language,
      assessmentId: a.id,
    },
  });
  if (error) throw error;
  const plan = data?.treatmentPlan;
  if (!plan) throw new Error("empty_plan");
  // Só grava se ainda não houver plano: duas abas não se sobrescrevem.
  const { error: saveError } = await supabase
    .from("assessments")
    .update({ treatment_plan: plan as any, status: "completed" })
    .eq("id", a.id)
    .is("treatment_plan", null);
  if (saveError) throw saveError;
  return plan;
}
