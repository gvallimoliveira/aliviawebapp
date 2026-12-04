// Regra única do sinal de dor: a mesma fonte serve o app e as funções do servidor.
export {
  painSignal, painBand, PAIN_SEVERE, PAIN_MODERATE,
} from "../../supabase/functions/_shared/painSignal";
export type {
  PainSignal, PainCheckin, PainLevel, PainReason, PainConduct, PainBand,
} from "../../supabase/functions/_shared/painSignal";
