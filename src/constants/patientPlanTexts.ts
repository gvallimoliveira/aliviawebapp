// Textos fixos da plataforma no plano do paciente (autoavaliação). Não são
// gerados pela IA: a mesma redação vale para a tela e para o PDF, inclusive
// em planos já gravados (é exibição, não dado).
type Lang = "pt" | "en" | "es";
const pick = (language: string | undefined, texts: Record<Lang, string>) =>
  texts[(language === "en" || language === "es" ? language : "pt") as Lang];

const STOP_RULE: Record<Lang, string> = {
  pt: "Se a dor aumentar mais de 2 pontos durante o exercício ou não voltar ao nível de antes em 24 horas, volte para a versão mais fácil. Se surgirem dormência, fraqueza progressiva, febre ou perda de controle da bexiga ou do intestino, pare e procure avaliação médica. Emergência: 192.",
  en: "If pain rises by more than 2 points during the exercise or does not return to its previous level within 24 hours, go back to the easier version. If numbness, progressive weakness, fever or loss of bladder or bowel control appears, stop and seek medical assessment. Emergency: call your local emergency number (192 in Brazil).",
  es: "Si el dolor aumenta más de 2 puntos durante el ejercicio o no vuelve al nivel anterior en 24 horas, vuelve a la versión más fácil. Si aparecen adormecimiento, debilidad progresiva, fiebre o pérdida de control de la vejiga o del intestino, detente y busca evaluación médica. Emergencia: llama al número de emergencias local (192 en Brasil).",
};
const STOP_RULE_TITLE: Record<Lang, string> = { pt: "Quando parar ou reduzir", en: "When to stop or scale back", es: "Cuándo parar o reducir" };

const SEARCH_NOTICE: Record<Lang, string> = {
  pt: "Os links abrem uma busca no YouTube, não um vídeo revisado pela Aliv.iA. Se tiver dúvida na execução, confirme com um fisioterapeuta.",
  en: "The links open a YouTube search, not a video reviewed by Aliv.iA. If you are unsure how to perform a movement, check with a physiotherapist.",
  es: "Los enlaces abren una búsqueda en YouTube, no un video revisado por Aliv.iA. Si tienes dudas sobre la ejecución, confírmalo con un fisioterapeuta.",
};

const SELF_REPORT_NOTE: Record<Lang, string> = {
  pt: "Relatório gerado por autoavaliação, sem exame presencial. Não há fisioterapeuta assistente vinculado a este caso.",
  en: "Report generated from a self-assessment, with no in-person examination. No treating physiotherapist is linked to this case.",
  es: "Informe generado por autoevaluación, sin examen presencial. No hay fisioterapeuta tratante vinculado a este caso.",
};

export const patientStopRule = (language?: string) => pick(language, STOP_RULE);
export const patientStopRuleTitle = (language?: string) => pick(language, STOP_RULE_TITLE);
export const videoSearchNotice = (language?: string) => pick(language, SEARCH_NOTICE);
export const selfReportNote = (language?: string) => pick(language, SELF_REPORT_NOTE);
