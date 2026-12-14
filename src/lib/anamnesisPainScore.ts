/**
 * Nota de dor da anamnese respondida pelo paciente (autoavaliação e links).
 * A escala abre vazia: uma nota só existe depois de escolhida, "sem dor" é um 0 explícito
 * e uma etapa que não foi perguntada nunca vira 5.
 */
export interface PainScoreFields {
  painScore?: number | null;
  painScoreMode?: "general" | "per_region";
  painScoresPerRegion?: Record<string, number>;
  chiefComplaints?: string[];
}

const isScore = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10;

/** Modo por região só vale com mais de uma queixa; cada uma precisa da própria nota. */
export const painScoreStepAnswered = (data: PainScoreFields, generalAnswered: boolean): boolean => {
  const complaints = data.chiefComplaints ?? [];
  if (data.painScoreMode === "per_region" && complaints.length > 1) {
    return complaints.every((c) => isScore(data.painScoresPerRegion?.[c]));
  }
  return generalAnswered && isScore(data.painScore);
};

/** Etapa de dor não perguntada (reavaliação sem a escala) ou sem resposta: nota em branco, nunca o 5 inicial. */
export const withUnmeasuredPain = <T extends PainScoreFields>(data: T, o: { asked: boolean; answered: boolean }): T =>
  o.asked && o.answered ? data : { ...data, painScore: null };
