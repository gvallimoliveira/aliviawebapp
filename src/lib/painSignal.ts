// Regra única do sinal de dor: a mesma fonte serve o app e as funções do servidor.
export {
  painSignal, dayGuidance, painPersistence, scaleConducts, RESTART_GAP_DAYS, painBand, PAIN_SEVERE, PAIN_MODERATE, PERSIST_WINDOW_DAYS, PERSIST_MIN_SEVERE_DAYS,
} from "../../supabase/functions/_shared/painSignal";
export type {
  PainSignal, DayGuidance, DayReason, DayConduct, PainPersistence, PainCheckin, PainLevel, PainReason, PainConduct, PainBand,
} from "../../supabase/functions/_shared/painSignal";
