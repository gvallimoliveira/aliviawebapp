/**
 * Check-in diário de quem usa o Aliv.iA sem fisioterapeuta vinculado.
 * Benefício do Premium: na assinatura trimestral enquanto ela estiver ativa; no avulso
 * durante as 12 semanas do plano daquela avaliação; quem tem acompanhamento usa o
 * check-in do profissional, para não haver duas respostas no mesmo dia.
 */
export const SELF_CHECKIN_KEYS = ["pain", "soreness", "sleep", "stress", "fatigue", "readiness"] as const;
export type SelfCheckinKey = (typeof SELF_CHECKIN_KEYS)[number];

/** Compra avulsa: o acompanhamento vale 12 semanas a partir do pagamento. Sem data conhecida, não bloqueia. */
export const singleCheckinExpired = (o: { subscriptionType?: string | null; checkinUntil?: string | null; now?: number }): boolean => {
  if (o.subscriptionType !== "single" || !o.checkinUntil) return false;
  const until = new Date(o.checkinUntil).getTime();
  return Number.isFinite(until) && (o.now ?? Date.now()) > until;
};

export const canUseSelfCheckin = (o: { linked: boolean; hasPremium: boolean; subscriptionType?: string | null; checkinUntil?: string | null; now?: number }): boolean =>
  !o.linked && o.hasPremium && !singleCheckinExpired(o);

/** A dor precisa ser arrastada na primeira resposta do dia: a escala parada no meio não vale como nota. */
export const canSaveSelfCheckin = (o: { answeredToday: boolean; painTouched: boolean }): boolean => o.answeredToday || o.painTouched;
