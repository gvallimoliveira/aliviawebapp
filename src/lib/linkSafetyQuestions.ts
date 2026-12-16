import { RED_FLAG_QUESTION_KEYS } from "@/lib/redFlags";

/**
 * Perguntas de segurança do link do profissional/clínica. Duas delas são mais específicas
 * que as da autoavaliação sem profissional: um câncer antigo, tratado e acompanhado, ou um
 * implante antigo sem queixa, não são o que a pergunta procura. Têm chave própria para que
 * respostas antigas ("histórico de câncer") continuem mostrando a pergunta que foi feita.
 */
export const LINK_CALIBRATED_KEYS: Record<string, string> = {
  "redflags.cancer": "redflags.cancer_recent",
  "redflags.recent_surgery": "redflags.surgery_recent",
};

export const linkSafetyQuestionKeys = (): string[] =>
  RED_FLAG_QUESTION_KEYS.map((key) => LINK_CALIBRATED_KEYS[key] || key);
