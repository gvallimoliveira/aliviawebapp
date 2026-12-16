/**
 * Perguntas de segurança no link enviado pelo profissional ou pela clínica.
 * Quem responde já está em contato com um fisioterapeuta: um "Sim" fica registrado,
 * avisa a equipe e nunca encerra o link. Texto fixo, sem "alerta", "risco" ou "triagem".
 */
type Tri = { pt: string; en: string; es: string };
export type LinkSafetyLang = "pt" | "en" | "es";
export const linkSafetyText = (value: Tri, lang: string): string => (value as Record<string, string>)[lang] ?? value.pt;

export const LINK_SAFETY = {
  title: { pt: "Registramos um ponto de atenção", en: "We noted a point of attention", es: "Registramos un punto de atención" },
  introNamed: {
    pt: "{name} foi avisado(a) desta resposta e vai conversar sobre isso na consulta.",
    en: "{name} has been told about this answer and will talk about it at the visit.",
    es: "{name} fue avisado(a) de esta respuesta y lo conversará en la consulta.",
  },
  intro: {
    pt: "O profissional responsável foi avisado desta resposta e vai conversar sobre isso na consulta.",
    en: "Your professional has been told about this answer and will talk about it at the visit.",
    es: "El profesional responsable fue avisado de esta respuesta y lo conversará en la consulta.",
  },
  answered: { pt: "Respostas com \"Sim\"", en: "Answers marked \"Yes\"", es: "Respuestas con \"Sí\"" },
  keepGoing: {
    pt: "Continue respondendo: assim o profissional recebe o histórico completo antes da consulta.",
    en: "Please keep answering, so your professional gets the full history before the visit.",
    es: "Siga respondiendo: así el profesional recibe el historial completo antes de la consulta.",
  },
  urgentTitle: { pt: "Se isso está acontecendo agora", en: "If this is happening now", es: "Si esto está ocurriendo ahora" },
  urgentBody: {
    pt: "Se o sintoma está presente agora ou piorando, procure atendimento médico ou ligue 192 (SAMU) antes de continuar. Se já passou ou já foi avaliado por um médico, siga com as perguntas.",
    en: "If the symptom is present now or getting worse, seek medical care or call your local emergency number (192 in Brazil) before continuing. If it has passed or a doctor has already seen it, carry on with the questions.",
    es: "Si el síntoma está presente ahora o empeorando, busque atención médica o llame al número de emergencias local (192 en Brasil) antes de continuar. Si ya pasó o ya fue evaluado por un médico, siga con las preguntas.",
  },
  continue: { pt: "Continuar", en: "Continue", es: "Continuar" },
  end: { pt: "Encerrar agora", en: "End now", es: "Finalizar ahora" },
} satisfies Record<string, Tri>;
