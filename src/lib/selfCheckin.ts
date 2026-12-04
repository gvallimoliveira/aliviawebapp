/**
 * Check-in diário de quem usa o Aliv.iA sem fisioterapeuta vinculado.
 * Benefício do Premium (avulso ou mensal); quem tem acompanhamento usa o
 * check-in do profissional, para não haver duas respostas no mesmo dia.
 */
export const SELF_CHECKIN_KEYS = ["pain", "soreness", "sleep", "stress", "fatigue", "readiness"] as const;
export type SelfCheckinKey = (typeof SELF_CHECKIN_KEYS)[number];

export const canUseSelfCheckin = (o: { linked: boolean; hasPremium: boolean }): boolean => !o.linked && o.hasPremium;

/** A dor precisa ser arrastada na primeira resposta do dia: a escala parada no meio não vale como nota. */
export const canSaveSelfCheckin = (o: { answeredToday: boolean; painTouched: boolean }): boolean => o.answeredToday || o.painTouched;
