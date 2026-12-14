/**
 * Textos fixos do Módulo 60+ (link de pré-avaliação e painel), pt/en/es.
 * Regra de linguagem: quem responde lê "Perguntas de segurança" e "Resumo do
 * seu relato"; nunca escore, "risco" ou "alerta".
 * Pronome dinâmico: `{S}`/`{s}` viram "Você"/"você" (ou o primeiro nome da
 * pessoa avaliada quando um familiar responde). Em inglês a concordância muda,
 * por isso cada pergunta tem a forma própria (`en`) e a de terceiro (`enOther`, com `{n}`).
 */
import type {
  AdlItem, Falls, GaitAid, MedCount, Relation, Respondent, SarcfLevel, SeniorReferenceId, SeniorSection,
} from "@/lib/seniorModule";

export type SeniorLang = "pt" | "en" | "es";
type Tri = Record<SeniorLang, string>;
interface Question { pt: string; es: string; en: string; enOther: string }

const SELF: Record<SeniorLang, [string, string]> = { pt: ["Você", "você"], es: ["Usted", "usted"], en: ["You", "you"] };

/** Resolve o pronome dinâmico de uma pergunta. `name` vazio = a própria pessoa responde. */
export function ask(q: Question, lang: SeniorLang, name: string): string {
  if (lang === "en") return name ? q.enOther.replace(/\{n\}/g, name) : q.en;
  const [cap, low] = name ? [name, name] : SELF[lang];
  return q[lang].replace(/\{S\}/g, cap).replace(/\{s\}/g, low);
}

/** Perguntas de segurança já existentes: troca só o pronome explícito (pt/es). */
export function personalize(text: string, lang: SeniorLang, name: string): string {
  if (!name || lang === "en") return text;
  // \b do JavaScript não reconhece letras acentuadas: a fronteira é conferida por classe Unicode.
  const pattern = lang === "pt" ? /(^|[^\p{L}])você(?![\p{L}])/giu : /(^|[^\p{L}])usted(?![\p{L}])/giu;
  return text.replace(pattern, (_m, before: string) => `${before}${name}`);
}

export const tri = (value: Tri, lang: SeniorLang): string => value[lang] ?? value.pt;

export const QUESTIONS = {
  hasPain: {
    pt: "{S} tem alguma dor que incomoda no dia a dia hoje?",
    es: "¿{S} tiene hoy algún dolor que molesta en el día a día?",
    en: "Do you have any pain that bothers you in daily life today?",
    enOther: "Does {n} have any pain that bothers them in daily life today?",
  },
  falls12m: {
    pt: "Quantas vezes {s} caiu nos últimos 12 meses?",
    es: "¿Cuántas veces se cayó {s} en los últimos 12 meses?",
    en: "How many times have you fallen in the last 12 months?",
    enOther: "How many times has {n} fallen in the last 12 months?",
  },
  fallInjury: {
    pt: "Alguma dessas quedas causou machucado, fratura ou precisou de atendimento médico?",
    es: "¿Alguna de esas caídas causó una herida, una fractura o necesitó atención médica?",
    en: "Did any of those falls cause an injury or a fracture, or need medical care?",
    enOther: "Did any of those falls cause an injury or a fracture, or need medical care?",
  },
  unsteady: {
    pt: "{S} se sente sem firmeza quando está em pé ou andando?",
    es: "¿{S} se siente inestable al estar de pie o al caminar?",
    en: "Do you feel unsteady when standing or walking?",
    enOther: "Does {n} feel unsteady when standing or walking?",
  },
  fearOfFalling: {
    pt: "{S} tem medo ou preocupação de cair?",
    es: "¿{S} tiene miedo o preocupación de caerse?",
    en: "Are you afraid or worried about falling?",
    enOther: "Is {n} afraid or worried about falling?",
  },
  dizzyOnStanding: {
    pt: "{S} sente tontura ou a vista escurece ao levantar da cama ou da cadeira?",
    es: "¿{S} siente mareo o se le nubla la vista al levantarse de la cama o de la silla?",
    en: "Do you feel dizzy, or does your vision go dark, when getting up from a bed or a chair?",
    enOther: "Does {n} feel dizzy, or does their vision go dark, when getting up from a bed or a chair?",
  },
  gaitAid: {
    pt: "Para andar, {s} usa algum apoio?",
    es: "Para caminar, ¿{s} usa algún apoyo?",
    en: "Do you use any support to walk?",
    enOther: "Does {n} use any support to walk?",
  },
  sarcfStrength: {
    pt: "Quanta dificuldade {s} tem para levantar e carregar um peso de cerca de 4,5 kg?",
    es: "¿Cuánta dificultad tiene {s} para levantar y cargar un peso de unos 4,5 kg?",
    en: "How much difficulty do you have lifting and carrying about 4.5 kg (10 lb)?",
    enOther: "How much difficulty does {n} have lifting and carrying about 4.5 kg (10 lb)?",
  },
  sarcfAssist: {
    pt: "Quanta dificuldade {s} tem para atravessar um cômodo andando?",
    es: "¿Cuánta dificultad tiene {s} para cruzar una habitación caminando?",
    en: "How much difficulty do you have walking across a room?",
    enOther: "How much difficulty does {n} have walking across a room?",
  },
  sarcfRise: {
    pt: "Quanta dificuldade {s} tem para levantar de uma cadeira ou da cama?",
    es: "¿Cuánta dificultad tiene {s} para levantarse de una silla o de la cama?",
    en: "How much difficulty do you have getting up from a chair or a bed?",
    enOther: "How much difficulty does {n} have getting up from a chair or a bed?",
  },
  sarcfClimb: {
    pt: "Quanta dificuldade {s} tem para subir um lance de escada de 10 degraus?",
    es: "¿Cuánta dificultad tiene {s} para subir un tramo de 10 escalones?",
    en: "How much difficulty do you have climbing a flight of 10 stairs?",
    enOther: "How much difficulty does {n} have climbing a flight of 10 stairs?",
  },
  medCount: {
    pt: "Quantos remédios diferentes {s} toma por dia? Conte também os sem receita e as vitaminas.",
    es: "¿Cuántos medicamentos distintos toma {s} por día? Cuente también los de venta libre y las vitaminas.",
    en: "How many different medicines do you take per day? Count over-the-counter ones and vitamins too.",
    enOther: "How many different medicines does {n} take per day? Count over-the-counter ones and vitamins too.",
  },
  riskMeds: {
    pt: "{S} toma algum remédio para dormir, ansiedade, depressão ou dor forte?",
    es: "¿{S} toma algún medicamento para dormir, ansiedad, depresión o dolor fuerte?",
    en: "Do you take any medicine for sleep, anxiety, depression or strong pain?",
    enOther: "Does {n} take any medicine for sleep, anxiety, depression or strong pain?",
  },
  adlHelp: {
    pt: "No dia a dia, {s} precisa de ajuda de outra pessoa para:",
    es: "En el día a día, ¿{s} necesita ayuda de otra persona para:",
    en: "In daily life, do you need help from another person to:",
    enOther: "In daily life, does {n} need help from another person to:",
  },
  livesAlone: {
    pt: "{S} mora sozinho(a)?",
    es: "¿{S} vive solo(a)?",
    en: "Do you live alone?",
    enOther: "Does {n} live alone?",
  },
  vision: {
    pt: "Mesmo usando óculos, {s} tem dificuldade para enxergar que atrapalha o dia a dia?",
    es: "Incluso con anteojos, ¿{s} tiene dificultad para ver que afecta el día a día?",
    en: "Even with glasses, do you have trouble seeing that gets in the way of daily life?",
    enOther: "Even with glasses, does {n} have trouble seeing that gets in the way of daily life?",
  },
  hearing: {
    pt: "Mesmo usando aparelho, {s} tem dificuldade para ouvir que atrapalha o dia a dia?",
    es: "Incluso con audífono, ¿{s} tiene dificultad para oír que afecta el día a día?",
    en: "Even with a hearing aid, do you have trouble hearing that gets in the way of daily life?",
    enOther: "Even with a hearing aid, does {n} have trouble hearing that gets in the way of daily life?",
  },
  weightLoss: {
    pt: "{S} perdeu mais de 3 kg sem querer nos últimos 3 meses?",
    es: "¿{S} perdió más de 3 kg sin querer en los últimos 3 meses?",
    en: "Have you lost more than 3 kg (about 7 lb) without trying in the last 3 months?",
    enOther: "Has {n} lost more than 3 kg (about 7 lb) without trying in the last 3 months?",
  },
  appetite: {
    pt: "{S} tem comido menos por falta de apetite?",
    es: "¿{S} ha comido menos por falta de apetito?",
    en: "Have you been eating less because of poor appetite?",
    enOther: "Has {n} been eating less because of poor appetite?",
  },
} satisfies Record<string, Question>;

export type SeniorQuestionId = keyof typeof QUESTIONS;

/** Rótulo curto de cada resposta no "Resumo do seu relato". */
export const SUMMARY_LABELS: Record<SeniorQuestionId | "respondent", Tri> = {
  respondent: { pt: "Quem respondeu", en: "Answered by", es: "Quién respondió" },
  hasPain: { pt: "Dor no dia a dia", en: "Pain in daily life", es: "Dolor en el día a día" },
  falls12m: { pt: "Quedas nos últimos 12 meses", en: "Falls in the last 12 months", es: "Caídas en los últimos 12 meses" },
  fallInjury: { pt: "Queda com machucado ou atendimento", en: "Fall with injury or medical care", es: "Caída con herida o atención" },
  unsteady: { pt: "Falta de firmeza em pé ou andando", en: "Unsteady when standing or walking", es: "Inestabilidad de pie o al caminar" },
  fearOfFalling: { pt: "Medo ou preocupação de cair", en: "Afraid or worried about falling", es: "Miedo o preocupación de caerse" },
  dizzyOnStanding: { pt: "Tontura ao levantar", en: "Dizziness when getting up", es: "Mareo al levantarse" },
  gaitAid: { pt: "Apoio para andar", en: "Support to walk", es: "Apoyo para caminar" },
  sarcfStrength: { pt: "Carregar cerca de 4,5 kg", en: "Carrying about 4.5 kg", es: "Cargar unos 4,5 kg" },
  sarcfAssist: { pt: "Atravessar um cômodo", en: "Walking across a room", es: "Cruzar una habitación" },
  sarcfRise: { pt: "Levantar da cadeira ou da cama", en: "Getting up from a chair or bed", es: "Levantarse de la silla o la cama" },
  sarcfClimb: { pt: "Subir 10 degraus", en: "Climbing 10 stairs", es: "Subir 10 escalones" },
  medCount: { pt: "Remédios por dia", en: "Medicines per day", es: "Medicamentos por día" },
  riskMeds: { pt: "Remédio para dormir, ansiedade, depressão ou dor forte", en: "Medicine for sleep, anxiety, depression or strong pain", es: "Medicamento para dormir, ansiedad, depresión o dolor fuerte" },
  adlHelp: { pt: "Ajuda no dia a dia", en: "Help in daily life", es: "Ayuda en el día a día" },
  livesAlone: { pt: "Mora sozinho(a)", en: "Lives alone", es: "Vive solo(a)" },
  vision: { pt: "Dificuldade para enxergar, mesmo com óculos", en: "Trouble seeing, even with glasses", es: "Dificultad para ver, incluso con anteojos" },
  hearing: { pt: "Dificuldade para ouvir, mesmo com aparelho", en: "Trouble hearing, even with a hearing aid", es: "Dificultad para oír, incluso con audífono" },
  weightLoss: { pt: "Perda de mais de 3 kg sem querer", en: "Lost more than 3 kg without trying", es: "Pérdida de más de 3 kg sin querer" },
  appetite: { pt: "Comendo menos por falta de apetite", en: "Eating less because of poor appetite", es: "Comiendo menos por falta de apetito" },
};

export const OPTIONS = {
  yes: { pt: "Sim", en: "Yes", es: "Sí" },
  no: { pt: "Não", en: "No", es: "No" },
  sometimes: { pt: "Às vezes", en: "Sometimes", es: "A veces" },
  unknown: { pt: "Não sei", en: "I don't know", es: "No sé" },
} satisfies Record<string, Tri>;

export const RESPONDENT_OPTIONS: Record<Respondent, Tri> = {
  self: { pt: "A própria pessoa avaliada", en: "The person being assessed", es: "La propia persona evaluada" },
  family: { pt: "Familiar", en: "Family member", es: "Familiar" },
  caregiver: { pt: "Cuidador(a)", en: "Caregiver", es: "Cuidador(a)" },
  other: { pt: "Outra pessoa", en: "Someone else", es: "Otra persona" },
};

export const RELATION_OPTIONS: Record<Relation, Tri> = {
  daughter: { pt: "Filha", en: "Daughter", es: "Hija" },
  son: { pt: "Filho", en: "Son", es: "Hijo" },
  spouse: { pt: "Cônjuge", en: "Spouse", es: "Cónyuge" },
  other_family: { pt: "Outro familiar", en: "Other family member", es: "Otro familiar" },
  paid_caregiver: { pt: "Cuidador(a) contratado(a)", en: "Paid caregiver", es: "Cuidador(a) contratado(a)" },
  other: { pt: "Outro", en: "Other", es: "Otro" },
};

export const FALLS_OPTIONS: Record<Falls, Tri> = {
  none: { pt: "Nenhuma", en: "None", es: "Ninguna" },
  "1_3": { pt: "1 a 3 vezes", en: "1 to 3 times", es: "1 a 3 veces" },
  "4_plus": { pt: "4 vezes ou mais", en: "4 times or more", es: "4 veces o más" },
};

export const GAIT_OPTIONS: Record<GaitAid, Tri> = {
  none: { pt: "Nenhum apoio", en: "No support", es: "Ningún apoyo" },
  cane: { pt: "Bengala", en: "Cane", es: "Bastón" },
  walker: { pt: "Andador", en: "Walker", es: "Andador" },
  furniture: { pt: "Apoio em móveis ou paredes", en: "Holding on to furniture or walls", es: "Apoyo en muebles o paredes" },
  wheelchair: { pt: "Cadeira de rodas a maior parte do tempo", en: "Wheelchair most of the time", es: "Silla de ruedas la mayor parte del tiempo" },
};

const SARCF_BASE: Record<Exclude<SarcfLevel, "a_lot">, Tri> = {
  none: { pt: "Nenhuma", en: "None", es: "Ninguna" },
  some: { pt: "Alguma", en: "Some", es: "Alguna" },
};
export const SARCF_OPTIONS: Record<"sarcfStrength" | "sarcfAssist" | "sarcfRise" | "sarcfClimb", Record<SarcfLevel, Tri>> = {
  sarcfStrength: { ...SARCF_BASE, a_lot: { pt: "Muita, ou não consegue", en: "A lot, or unable", es: "Mucha, o no puede" } },
  sarcfAssist: { ...SARCF_BASE, a_lot: { pt: "Muita, precisa de apoio ou não consegue", en: "A lot, needs support or unable", es: "Mucha, necesita apoyo o no puede" } },
  sarcfRise: { ...SARCF_BASE, a_lot: { pt: "Muita, ou não consegue sem ajuda", en: "A lot, or unable without help", es: "Mucha, o no puede sin ayuda" } },
  sarcfClimb: { ...SARCF_BASE, a_lot: { pt: "Muita, ou não consegue", en: "A lot, or unable", es: "Mucha, o no puede" } },
};

export const MED_OPTIONS: Record<MedCount, Tri> = {
  none: { pt: "Nenhum", en: "None", es: "Ninguno" },
  "1_4": { pt: "1 a 4", en: "1 to 4", es: "1 a 4" },
  "5_9": { pt: "5 a 9", en: "5 to 9", es: "5 a 9" },
  "10_plus": { pt: "10 ou mais", en: "10 or more", es: "10 o más" },
};

export const ADL_OPTIONS: Record<AdlItem | "none", Tri> = {
  bath: { pt: "Tomar banho", en: "Bathe", es: "Bañarse" },
  dress: { pt: "Se vestir", en: "Get dressed", es: "Vestirse" },
  toilet: { pt: "Usar o banheiro", en: "Use the toilet", es: "Usar el baño" },
  meds: { pt: "Tomar os remédios", en: "Take medicines", es: "Tomar los medicamentos" },
  out: { pt: "Sair de casa ou fazer compras", en: "Leave home or go shopping", es: "Salir de casa o hacer compras" },
  none: { pt: "Não precisa de ajuda", en: "No help needed", es: "No necesita ayuda" },
};

export const SECTION_TITLES: Record<SeniorSection, Tri> = {
  pain: { pt: "Dor", en: "Pain", es: "Dolor" },
  falls: { pt: "Quedas e equilíbrio", en: "Falls and balance", es: "Caídas y equilibrio" },
  strength: { pt: "Andar e força", en: "Walking and strength", es: "Caminar y fuerza" },
  autonomy: { pt: "Remédios e dia a dia", en: "Medicines and daily life", es: "Medicamentos y día a día" },
  senses: { pt: "Visão, audição e alimentação", en: "Sight, hearing and eating", es: "Vista, audición y alimentación" },
  summary: { pt: "Resumo do seu relato", en: "Summary of your answers", es: "Resumen de su relato" },
};

export const UI = {
  whoTitle: { pt: "Antes de começar", en: "Before we start", es: "Antes de empezar" },
  whoQuestion: { pt: "Quem está respondendo?", en: "Who is answering?", es: "¿Quién está respondiendo?" },
  relationQuestion: { pt: "Qual a sua relação com {n}?", en: "What is your relationship to {n}?", es: "¿Cuál es su relación con {n}?" },
  consent: {
    pt: "Estou respondendo com autorização de {n} (ou do responsável legal). Sei que estas informações serão usadas apenas pelo fisioterapeuta que vai atendê-la(o).",
    en: "I am answering with the authorization of {n} (or their legal guardian). I know this information will be used only by the physiotherapist who will see them.",
    es: "Estoy respondiendo con autorización de {n} (o de su responsable legal). Sé que esta información será usada solo por el fisioterapeuta que le atenderá.",
  },
  aboutSelf: { pt: "Sobre você", en: "About you", es: "Sobre usted" },
  aboutOther: { pt: "Sobre {n}", en: "About {n}", es: "Sobre {n}" },
  sex: { pt: "Sexo", en: "Sex", es: "Sexo" },
  male: { pt: "Masculino", en: "Male", es: "Masculino" },
  female: { pt: "Feminino", en: "Female", es: "Femenino" },
  birthDate: { pt: "Data de nascimento", en: "Date of birth", es: "Fecha de nacimiento" },
  safetyIntroOther: {
    pt: "Antes de continuar, algumas perguntas de segurança. Responda pensando em {n}.",
    en: "Before continuing, a few safety questions. Answer them about {n}.",
    es: "Antes de continuar, algunas preguntas de seguridad. Responda pensando en {n}.",
  },
  painWhere: { pt: "Onde dói? Toque nas regiões do desenho.", en: "Where does it hurt? Tap the areas on the drawing.", es: "¿Dónde duele? Toque las regiones del dibujo." },
  painHowMuch: { pt: "Qual a intensidade da dor hoje? (0 = sem dor, 10 = a pior dor)", en: "How strong is the pain today? (0 = no pain, 10 = worst pain)", es: "¿Qué intensidad tiene el dolor hoy? (0 = sin dolor, 10 = el peor dolor)" },
  sarcfHelp: { pt: "Um pouco mais que 4 pacotes de 1 kg de arroz.", en: "A little more than four 1 kg bags of rice.", es: "Un poco más que 4 paquetes de 1 kg de arroz." },
  markAll: { pt: "Marque todas as que se aplicam.", en: "Mark all that apply.", es: "Marque todas las que correspondan." },
  step: { pt: "Parte {i} de {n}", en: "Part {i} of {n}", es: "Parte {i} de {n}" },
  back: { pt: "Voltar", en: "Back", es: "Atrás" },
  next: { pt: "Continuar", en: "Continue", es: "Continuar" },
  send: { pt: "Enviar ao fisioterapeuta", en: "Send to the physiotherapist", es: "Enviar al fisioterapeuta" },
  sending: { pt: "Enviando...", en: "Sending...", es: "Enviando..." },
  summaryIntro: { pt: "Confira as respostas antes de enviar.", en: "Check the answers before sending.", es: "Revise las respuestas antes de enviar." },
  summaryThanks: { pt: "Obrigado. O fisioterapeuta vai receber este resumo antes da avaliação.", en: "Thank you. The physiotherapist will receive this summary before the assessment.", es: "Gracias. El fisioterapeuta recibirá este resumen antes de la evaluación." },
  summaryDisclaimer: {
    pt: "Não substitui avaliação médica ou fisioterapêutica. Se houver piora súbita, procure atendimento médico ou ligue 192.",
    en: "This does not replace a medical or physiotherapy assessment. If things suddenly get worse, seek medical care or call your local emergency number (192 in Brazil).",
    es: "No sustituye una evaluación médica o fisioterapéutica. Si hay un empeoramiento repentino, busque atención médica o llame al número de emergencias local (192 en Brasil).",
  },
  noPain: { pt: "Sem dor que incomode", en: "No bothersome pain", es: "Sin dolor que moleste" },
  painIntensity: { pt: "intensidade {v}/10", en: "intensity {v}/10", es: "intensidad {v}/10" },
  urgentTitle: { pt: "Procure atendimento médico agora", en: "Seek medical care now", es: "Busque atención médica ahora" },
  urgentBody: {
    pt: "Pelas respostas, o mais seguro é procurar atendimento médico agora ou ligar 192 (SAMU). Estas perguntas param por aqui.",
    en: "Based on the answers, the safest step is to seek medical care now or call your local emergency number (192 in Brazil). These questions stop here.",
    es: "Por las respuestas, lo más seguro es buscar atención médica ahora o llamar al número de emergencias local (192 en Brasil). Estas preguntas terminan aquí.",
  },
  urgentNotified: {
    pt: "{name} foi avisado(a) das suas respostas.",
    en: "{name} has been told about your answers.",
    es: "{name} fue avisado(a) de sus respuestas.",
  },
  saveError: { pt: "Não foi possível enviar. Verifique a conexão e tente de novo.", en: "Could not send. Check the connection and try again.", es: "No se pudo enviar. Revise la conexión e inténtelo de nuevo." },
  infoSteps: {
    pt: "São perguntas sobre equilíbrio, mobilidade e dia a dia. Leva cerca de 3 minutos e pode ser respondido pela própria pessoa ou por um familiar.",
    en: "These are questions about balance, mobility and daily life. It takes about 3 minutes and can be answered by the person or by a family member.",
    es: "Son preguntas sobre equilibrio, movilidad y día a día. Toma unos 3 minutos y puede responderlas la propia persona o un familiar.",
  },
  thanksTitle: { pt: "Respostas enviadas", en: "Answers sent", es: "Respuestas enviadas" },
} satisfies Record<string, Tri>;

/** Painel do profissional: seletor do link, mensagem e tabela de referência. */
export const PANEL = {
  kindStandard: { pt: "Padrão", en: "Standard", es: "Estándar" },
  kindSenior: { pt: "60+ Mobilidade", en: "60+ Mobility", es: "60+ Movilidad" },
  kindGroup: { pt: "Tipo de link", en: "Link type", es: "Tipo de enlace" },
  seniorHint: {
    pt: "Link 60+: perguntas sobre quedas, equilíbrio, força e dia a dia, respondidas pela pessoa ou por um familiar em cerca de 3 minutos.",
    en: "60+ link: questions about falls, balance, strength and daily life, answered by the person or a family member in about 3 minutes.",
    es: "Enlace 60+: preguntas sobre caídas, equilibrio, fuerza y día a día, respondidas por la persona o un familiar en unos 3 minutos.",
  },
  whatsapp: {
    pt: "Olá! Antes da nossa avaliação, peço que você (ou quem cuida do seu familiar) responda algumas perguntas sobre mobilidade e equilíbrio. Leva cerca de 3 minutos.\n\n👉 Acesse: {link}\n\nQualquer dúvida, é só me chamar por aqui.",
    en: "Hi! Before our assessment, I'd like you (or whoever cares for your relative) to answer a few questions about mobility and balance. It takes about 3 minutes.\n\n👉 Open: {link}\n\nAny questions, just message me here.",
    es: "¡Hola! Antes de nuestra evaluación, le pido que usted (o quien cuida de su familiar) responda algunas preguntas sobre movilidad y equilibrio. Toma unos 3 minutos.\n\n👉 Acceda: {link}\n\nCualquier duda, escríbame por aquí.",
  },
  refsButton: { pt: "Referências do 60+", en: "60+ reference values", es: "Referencias del 60+" },
  refsTitle: { pt: "Valores de referência do módulo 60+", en: "60+ module reference values", es: "Valores de referencia del módulo 60+" },
  refsDesc: {
    pt: "Cada valor decide quando um resultado aparece como sinal de atenção para você. Quem responde o link nunca vê estes valores. Ajuste só com base em fonte.",
    en: "Each value decides when a result shows as an attention sign for you. People answering the link never see these values. Change them only with a source.",
    es: "Cada valor decide cuándo un resultado aparece como señal de atención para usted. Quien responde el enlace nunca ve estos valores. Ajuste solo con base en una fuente.",
  },
  refsScopeClinic: { pt: "Vale para toda a equipe desta clínica.", en: "Applies to the whole team of this clinic.", es: "Vale para todo el equipo de esta clínica." },
  refsScopeSolo: { pt: "Vale para os seus atendimentos como profissional autônomo.", en: "Applies to your own solo practice.", es: "Vale para sus atenciones como profesional autónomo." },
  refsReadOnly: { pt: "Só a equipe clínica altera estes valores.", en: "Only the clinical team can change these values.", es: "Solo el equipo clínico cambia estos valores." },
  refsSource: { pt: "Fonte", en: "Source", es: "Fuente" },
  refsDefault: { pt: "padrão {v}", en: "default {v}", es: "estándar {v}" },
  refsRestore: { pt: "Restaurar padrões", en: "Restore defaults", es: "Restaurar estándares" },
  refsSave: { pt: "Salvar", en: "Save", es: "Guardar" },
  refsCancel: { pt: "Cancelar", en: "Cancel", es: "Cancelar" },
  refsSaved: { pt: "Referências salvas", en: "Reference values saved", es: "Referencias guardadas" },
  refsSaveError: { pt: "Não foi possível salvar as referências", en: "Could not save the reference values", es: "No se pudieron guardar las referencias" },
  refsLoadError: { pt: "Não foi possível carregar os valores salvos. Tente de novo antes de editar.", en: "Could not load the saved values. Try again before editing.", es: "No se pudieron cargar los valores guardados. Inténtelo de nuevo antes de editar." },
  refsRetry: { pt: "Tentar de novo", en: "Try again", es: "Intentar de nuevo" },
  refsInvalid: { pt: "Valor fora da faixa permitida ({min} a {max}).", en: "Value outside the allowed range ({min} to {max}).", es: "Valor fuera del rango permitido ({min} a {max})." },
} satisfies Record<string, Tri>;

const RULE_WORD: Record<"gte" | "gt" | "lt", Tri> = {
  gte: { pt: "a partir de", en: "from", es: "a partir de" },
  gt: { pt: "acima de", en: "above", es: "por encima de" },
  lt: { pt: "abaixo de", en: "below", es: "por debajo de" },
};
export const ruleWord = (rule: "gte" | "gt" | "lt", lang: SeniorLang) => tri(RULE_WORD[rule], lang);

export const REFERENCE_LABELS: Record<SeniorReferenceId, Tri> = {
  tug_s: { pt: "TUG (levantar, andar 3 m e voltar)", en: "TUG (stand, walk 3 m and return)", es: "TUG (levantarse, caminar 3 m y volver)" },
  tandem_s: { pt: "Equilíbrio: um pé à frente do outro (tandem)", en: "Balance: one foot in front of the other (tandem)", es: "Equilibrio: un pie delante del otro (tándem)" },
  steadi_min_positive: { pt: "Perguntas-chave de quedas positivas", en: "Positive key fall questions", es: "Preguntas clave de caídas positivas" },
  sarcf_min: { pt: "SARC-F (soma dos 5 itens)", en: "SARC-F (sum of the 5 items)", es: "SARC-F (suma de los 5 ítems)" },
  sts5_s: { pt: "Sentar e levantar 5 vezes", en: "Five times sit-to-stand", es: "Sentarse y levantarse 5 veces" },
  grip_male_kgf: { pt: "Preensão manual, homens", en: "Grip strength, men", es: "Prensión manual, hombres" },
  grip_female_kgf: { pt: "Preensão manual, mulheres", en: "Grip strength, women", es: "Prensión manual, mujeres" },
  calf_male_cm: { pt: "Circunferência da panturrilha, homens", en: "Calf circumference, men", es: "Circunferencia de la pantorrilla, hombres" },
  calf_female_cm: { pt: "Circunferência da panturrilha, mulheres", en: "Calf circumference, women", es: "Circunferencia de la pantorrilla, mujeres" },
  ortho_systolic_drop: { pt: "Queda da pressão sistólica ao ficar em pé", en: "Systolic pressure drop on standing", es: "Caída de la presión sistólica al ponerse de pie" },
  ortho_diastolic_drop: { pt: "Queda da pressão diastólica ao ficar em pé", en: "Diastolic pressure drop on standing", es: "Caída de la presión diastólica al ponerse de pie" },
  polypharmacy_min: { pt: "Medicamentos por dia (polifarmácia)", en: "Medicines per day (polypharmacy)", es: "Medicamentos por día (polifarmacia)" },
  gds15_min: { pt: "GDS-15 (escore informado)", en: "GDS-15 (reported score)", es: "GDS-15 (puntaje informado)" },
};
