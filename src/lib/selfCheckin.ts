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

/** Só o que foi respondido vira nota: escala não arrastada é gravada em branco, nunca 5. */
export const selfCheckinAnswers = (values: Record<string, number | null | undefined>): Record<SelfCheckinKey, number | null> => {
  const out = {} as Record<SelfCheckinKey, number | null>;
  SELF_CHECKIN_KEYS.forEach((k) => {
    const v = values[k];
    out[k] = typeof v === "number" && Number.isFinite(v) ? v : null;
  });
  return out;
};

/** Esforço percebido ou alvo só existe depois de escolhido: sem escolha, não há carga a registrar. */
export const effortAnswered = (rpe: number | null | undefined): rpe is number =>
  typeof rpe === "number" && Number.isFinite(rpe) && rpe >= 0 && rpe <= 10;
