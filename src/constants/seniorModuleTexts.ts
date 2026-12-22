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
  bp_sys_max: { pt: "PA em repouso: sistólica fora da faixa", en: "Resting BP: systolic outside the range", es: "PA en reposo: sistólica fuera del rango" },
  bp_dia_max: { pt: "PA em repouso: diastólica fora da faixa", en: "Resting BP: diastolic outside the range", es: "PA en reposo: diastólica fuera del rango" },
  bp_sys_min: { pt: "PA em repouso: sistólica baixa", en: "Resting BP: low systolic", es: "PA en reposo: sistólica baja" },
  meem_illiterate: { pt: "MEEM, sem escolaridade", en: "MMSE, no schooling", es: "MMSE, sin escolaridad" },
  meem_1_4: { pt: "MEEM, 1 a 4 anos de estudo", en: "MMSE, 1 to 4 years of schooling", es: "MMSE, 1 a 4 años de estudio" },
  meem_5_8: { pt: "MEEM, 5 a 8 anos de estudo", en: "MMSE, 5 to 8 years of schooling", es: "MMSE, 5 a 8 años de estudio" },
  meem_9_11: { pt: "MEEM, 9 a 11 anos de estudo", en: "MMSE, 9 to 11 years of schooling", es: "MMSE, 9 a 11 años de estudio" },
  meem_12_plus: { pt: "MEEM, 12 anos de estudo ou mais", en: "MMSE, 12 or more years of schooling", es: "MMSE, 12 años de estudio o más" },
};

// ── Respostas do link em linhas (resumo de quem responde e "ver tudo" do profissional) ──
import {
  seniorScores,
  type BalanceStage, type CognitiveInstrument, type EnvBarrier, type ExamSignal, type NotDoneReason,
  type SeniorAnswers, type SeniorDomain, type SeniorReference, type SeniorSignalId, type TugNote, type Vulnerability,
} from "@/lib/seniorModule";

const YES_NO: Record<string, Tri> = { yes: OPTIONS.yes, no: OPTIONS.no };
const YES_SOMETIMES_NO: Record<string, Tri> = { yes: OPTIONS.yes, sometimes: OPTIONS.sometimes, no: OPTIONS.no };
const YES_NO_UNKNOWN: Record<string, Tri> = { yes: OPTIONS.yes, no: OPTIONS.no, unknown: OPTIONS.unknown };
const opt = (map: Record<string, Tri>, value: string | undefined, lang: SeniorLang) => (value && map[value] ? tri(map[value], lang) : "");

export const respondentLabel = (a: SeniorAnswers, lang: SeniorLang): string =>
  a.respondent === "self" || !a.relation ? opt(RESPONDENT_OPTIONS, a.respondent, lang) : opt(RELATION_OPTIONS, a.relation, lang);

/** Todas as respostas do relato, sem escore nem sinal de atenção (a dor é montada por quem tem o mapa). */
export function answerRows(a: SeniorAnswers, lang: SeniorLang): { id: SeniorQuestionId | "respondent"; label: string; value: string }[] {
  const rows: { id: SeniorQuestionId | "respondent"; value: string }[] = [
    { id: "respondent", value: respondentLabel(a, lang) },
    { id: "falls12m", value: opt(FALLS_OPTIONS, a.falls12m, lang) },
    { id: "fallInjury", value: a.falls12m && a.falls12m !== "none" ? opt(YES_NO, a.fallInjury, lang) : "" },
    { id: "unsteady", value: opt(YES_SOMETIMES_NO, a.unsteady, lang) },
    { id: "fearOfFalling", value: opt(YES_NO, a.fearOfFalling, lang) },
    { id: "dizzyOnStanding", value: opt(YES_SOMETIMES_NO, a.dizzyOnStanding, lang) },
    { id: "gaitAid", value: opt(GAIT_OPTIONS, a.gaitAid, lang) },
    { id: "sarcfStrength", value: opt(SARCF_OPTIONS.sarcfStrength, a.sarcfStrength, lang) },
    { id: "sarcfAssist", value: opt(SARCF_OPTIONS.sarcfAssist, a.sarcfAssist, lang) },
    { id: "sarcfRise", value: opt(SARCF_OPTIONS.sarcfRise, a.sarcfRise, lang) },
    { id: "sarcfClimb", value: opt(SARCF_OPTIONS.sarcfClimb, a.sarcfClimb, lang) },
    { id: "medCount", value: opt(MED_OPTIONS, a.medCount, lang) },
    { id: "riskMeds", value: opt(YES_NO_UNKNOWN, a.riskMeds, lang) },
    { id: "adlHelp", value: (a.adlHelp || []).map((i) => opt(ADL_OPTIONS, i, lang)).filter(Boolean).join(", ") },
    { id: "livesAlone", value: opt(YES_NO, a.livesAlone, lang) },
    { id: "vision", value: opt(YES_NO, a.vision, lang) },
    { id: "hearing", value: opt(YES_NO, a.hearing, lang) },
    { id: "weightLoss", value: opt(YES_NO_UNKNOWN, a.weightLoss, lang) },
    { id: "appetite", value: opt(YES_NO, a.appetite, lang) },
  ];
  return rows.filter((r) => r.value).map((r) => ({ ...r, label: tri(SUMMARY_LABELS[r.id], lang) }));
}

// ── Card-resumo do link (só para o profissional) ──
export const CARD = {
  seniorTitle: { pt: "Pré-avaliação 60+ pelo link", en: "60+ pre-assessment via link", es: "Pre-evaluación 60+ por enlace" },
  standardTitle: { pt: "Pré-avaliação pelo link", en: "Pre-assessment via link", es: "Pre-evaluación por enlace" },
  answeredOn: { pt: "respondida em {d}", en: "answered on {d}", es: "respondida el {d}" },
  filledBy: { pt: "Preenchido por: {w}", en: "Filled in by: {w}", es: "Completado por: {w}" },
  noSignals: { pt: "Sem sinais de atenção no relato.", en: "No attention signs in the answers.", es: "Sin señales de atención en el relato." },
  seeAll: { pt: "Ver tudo", en: "See all", es: "Ver todo" },
  seeAllMore: { pt: "Ver tudo (+{n})", en: "See all (+{n})", es: "Ver todo (+{n})" },
  answersTitle: { pt: "Respostas originais do link", en: "Original link answers", es: "Respuestas originales del enlace" },
  answersDesc: {
    pt: "O que foi respondido pelo link, sem alteração. Os sinais de atenção aparecem só para você.",
    en: "What was answered through the link, unchanged. Attention signs are shown only to you.",
    es: "Lo que se respondió por el enlace, sin cambios. Las señales de atención aparecen solo para usted.",
  },
  safetyYes: { pt: "Pergunta de segurança com \"Sim\": {q}", en: "Safety question answered \"Yes\": {q}", es: "Pregunta de seguridad con \"Sí\": {q}" },
  safetyTitle: { pt: "Perguntas de segurança com \"Sim\"", en: "Safety questions answered \"Yes\"", es: "Preguntas de seguridad con \"Sí\"" },
  orthoHint: {
    pt: "Recomendado medir PA deitado e em pé (1 e 3 min).",
    en: "Measuring BP lying down and standing (1 and 3 min) is recommended.",
    es: "Se recomienda medir la PA acostado y de pie (1 y 3 min).",
  },
  goToExam: { pt: "Ir para a avaliação presencial 60+", en: "Go to the 60+ in-person assessment", es: "Ir a la evaluación presencial 60+" },
  pain: { pt: "Dor {v}/10", en: "Pain {v}/10", es: "Dolor {v}/10" },
  noPain: { pt: "Sem dor relatada", en: "No pain reported", es: "Sin dolor relatado" },
  complaint: { pt: "Queixa", en: "Complaint", es: "Queja" },
  duration: { pt: "Tempo", en: "Duration", es: "Tiempo" },
  regions: { pt: "Regiões", en: "Regions", es: "Regiones" },
  health: { pt: "Saúde geral", en: "General health", es: "Salud general" },
  meds: { pt: "Uso contínuo", en: "Regular medication", es: "Uso continuo" },
  surgery: { pt: "Cirurgia", en: "Surgery", es: "Cirugía" },
  questionnaires: { pt: "Questionários", en: "Questionnaires", es: "Cuestionarios" },
  footer: {
    pt: "A avaliação presencial e a decisão clínica são suas.",
    en: "The in-person assessment and the clinical decision are yours.",
    es: "La evaluación presencial y la decisión clínica son suyas.",
  },
  pendingBadge: { pt: "Pré-avaliação 60+ · pendente", en: "60+ pre-assessment · pending", es: "Pre-evaluación 60+ · pendiente" },
  pendingTitle: {
    pt: "Pré-avaliação 60+ recebida em {d}, pendente de complementação",
    en: "60+ pre-assessment received on {d}, pending completion",
    es: "Pre-evaluación 60+ recibida el {d}, pendiente de complementación",
  },
  pendingDesc: {
    pt: "É só o relato enviado pelo link. Complete em consulta para ela entrar como avaliação.",
    en: "It is only the report sent through the link. Complete it in person for it to count as an assessment.",
    es: "Es solo el relato enviado por el enlace. Complétela en consulta para que cuente como evaluación.",
  },
  pendingAction: { pt: "Continuar em consulta", en: "Continue in person", es: "Continuar en consulta" },
  continueSenior: {
    pt: "{n} respondeu a pré-avaliação 60+ pelo link em {d}{w}. Você pode completar essa mesma avaliação em consulta, com o resumo do relato no topo e os testes de mobilidade, ou abrir uma nova avaliação sem usar o link. Nos dois casos, as respostas do link continuam no histórico.",
    en: "{n} answered the 60+ pre-assessment via link on {d}{w}. You can complete that same assessment in person, with the summary of the answers on top and the mobility tests, or open a new assessment without using the link. Either way, the link answers stay in the history.",
    es: "{n} respondió la pre-evaluación 60+ por enlace el {d}{w}. Puede completar esa misma evaluación en consulta, con el resumen del relato arriba y las pruebas de movilidad, o abrir una nueva evaluación sin usar el enlace. En ambos casos, las respuestas del enlace siguen en el historial.",
  },
  continueSeniorBy: { pt: " (quem respondeu: {w})", en: " (answered by: {w})", es: " (respondió: {w})" },
} satisfies Record<string, Tri>;

/** Rótulo curto das 8 perguntas de segurança do link padrão e das 4 do 60+. */
export const SAFETY_SHORT: Record<string, Tri> = {
  "redflags.trauma": { pt: "acidente ou impacto forte recente", en: "recent major accident or impact", es: "accidente o impacto fuerte reciente" },
  "redflags.weight_loss": { pt: "perda de peso sem explicação", en: "unexplained weight loss", es: "pérdida de peso sin explicación" },
  "redflags.fever": { pt: "febre persistente", en: "persistent fever", es: "fiebre persistente" },
  "redflags.sphincter": { pt: "perda de controle da bexiga ou do intestino", en: "loss of bladder or bowel control", es: "pérdida de control de vejiga o intestino" },
  "redflags.night_pain": { pt: "dor intensa à noite sem posição de alívio", en: "severe night pain with no relieving position", es: "dolor intenso nocturno sin posición de alivio" },
  "redflags.cancer": { pt: "histórico de câncer", en: "history of cancer", es: "antecedente de cáncer" },
  "redflags.numbness_progressive": { pt: "dormência ou fraqueza progressiva", en: "progressive numbness or weakness", es: "adormecimiento o debilidad progresiva" },
  "redflags.recent_surgery": { pt: "cirurgia com placa, parafuso ou prótese na região", en: "surgery with plate, screw or prosthesis in the area", es: "cirugía con placa, tornillo o prótesis en la región" },
  "redflags.cancer_recent": { pt: "câncer em tratamento, nos últimos 5 anos ou sem acompanhamento", en: "cancer under treatment, in the last 5 years or without follow-up", es: "cáncer en tratamiento, en los últimos 5 años o sin seguimiento" },
  "redflags.surgery_recent": { pt: "cirurgia no último ano ou implante com dor ou complicação recente", en: "surgery in the last year or implant with recent pain or complication", es: "cirugía en el último año o implante con dolor o complicación reciente" },
  "redflags.senior_head_injury": { pt: "queda com batida na cabeça e confusão, sonolência ou vômito", en: "fall with head hit and confusion, drowsiness or vomiting", es: "caída con golpe en la cabeza y confusión, somnolencia o vómito" },
  "redflags.senior_cannot_bear_weight": { pt: "não apoia o peso na perna após queda", en: "cannot bear weight on a leg after a fall", es: "no apoya el peso en la pierna tras una caída" },
  "redflags.senior_stroke_signs": { pt: "fraqueza súbita de um lado, boca torta ou fala enrolada", en: "sudden one-sided weakness, drooping mouth or slurred speech", es: "debilidad súbita de un lado, boca torcida o habla enredada" },
  "redflags.senior_faint_chest": { pt: "desmaio, dor no peito ou falta de ar", en: "fainting, chest pain or shortness of breath", es: "desmayo, dolor en el pecho o falta de aire" },
};

export const safetyShort = (key: string, lang: SeniorLang): string =>
  SAFETY_SHORT[key] ? tri(SAFETY_SHORT[key], lang) : key.split(".").pop()!.replace(/_/g, " ");

const SIGNAL_TEXT: Record<SeniorSignalId, Tri> = {
  falls: { pt: "Quedas no ano: {v}", en: "Falls in the year: {v}", es: "Caídas en el año: {v}" },
  fall_injury: { pt: "Queda com machucado ou atendimento", en: "Fall with injury or medical care", es: "Caída con herida o atención" },
  unsteady: { pt: "Falta de firmeza em pé ou andando", en: "Unsteady when standing or walking", es: "Inestabilidad de pie o al caminar" },
  fear_of_falling: { pt: "Medo de cair", en: "Afraid of falling", es: "Miedo de caerse" },
  dizzy_on_standing: { pt: "Tontura ao levantar", en: "Dizziness when getting up", es: "Mareo al levantarse" },
  steadi_positive: { pt: "Rastreio de quedas (STEADI) positivo: {v}/3", en: "Falls screening (STEADI) positive: {v}/3", es: "Tamizaje de caídas (STEADI) positivo: {v}/3" },
  sarcf: { pt: "SARC-F {v}/10", en: "SARC-F {v}/10", es: "SARC-F {v}/10" },
  polypharmacy: { pt: "{v} medicamentos por dia", en: "{v} medicines per day", es: "{v} medicamentos por día" },
  risk_meds: { pt: "Remédio para dormir, ansiedade, depressão ou dor forte", en: "Medicine for sleep, anxiety, depression or strong pain", es: "Medicamento para dormir, ansiedad, depresión o dolor fuerte" },
  adl_help: { pt: "Ajuda no dia a dia: {v}", en: "Help in daily life: {v}", es: "Ayuda en el día a día: {v}" },
  lives_alone: { pt: "Mora sozinho(a)", en: "Lives alone", es: "Vive solo(a)" },
  vision: { pt: "Dificuldade para enxergar, mesmo com óculos", en: "Trouble seeing, even with glasses", es: "Dificultad para ver, incluso con anteojos" },
  hearing: { pt: "Dificuldade para ouvir, mesmo com aparelho", en: "Trouble hearing, even with a hearing aid", es: "Dificultad para oír, incluso con audífono" },
  weight_loss: { pt: "Perda de mais de 3 kg sem querer", en: "Lost more than 3 kg without trying", es: "Pérdida de más de 3 kg sin querer" },
  appetite: { pt: "Comendo menos por falta de apetite", en: "Eating less because of poor appetite", es: "Comiendo menos por falta de apetito" },
};

/** Frase de um sinal de atenção do relato, com o valor que o sustenta. */
export function linkSignalText(id: SeniorSignalId, a: SeniorAnswers, refs: SeniorReference[] | undefined, lang: SeniorLang): string {
  const s = seniorScores(a, refs);
  const value =
    id === "falls" ? opt(FALLS_OPTIONS, a.falls12m, lang).toLowerCase()
    : id === "steadi_positive" ? String(s.steadi.count)
    : id === "sarcf" ? String(s.sarcf.total ?? "")
    : id === "polypharmacy" ? opt(MED_OPTIONS, a.medCount, lang).toLowerCase()
    : id === "adl_help" ? (a.adlHelp || []).filter((i) => i !== "none").map((i) => opt(ADL_OPTIONS, i, lang).toLowerCase()).join(", ")
    : "";
  return tri(SIGNAL_TEXT[id], lang).replace("{v}", value);
}

// ── Parte B: avaliação presencial ──
export const EXAM = {
  title: { pt: "Mobilidade e prevenção de quedas (60+)", en: "Mobility and fall prevention (60+)", es: "Movilidad y prevención de caídas (60+)" },
  intro: {
    pt: "Preencha só o que fizer hoje. Nenhum campo é obrigatório e todo teste aceita \"Não realizado\".",
    en: "Fill in only what you do today. No field is required and every test accepts \"Not done\".",
    es: "Complete solo lo que haga hoy. Ningún campo es obligatorio y cada prueba acepta \"No realizada\".",
  },
  suggested: {
    pt: "Sugerida para pessoas com 60 anos ou mais. Abra se fizer sentido para este paciente.",
    en: "Suggested for people aged 60 or over. Open it if it makes sense for this patient.",
    es: "Sugerida para personas de 60 años o más. Ábrala si tiene sentido para este paciente.",
  },
  open: { pt: "Abrir", en: "Open", es: "Abrir" },
  close: { pt: "Recolher", en: "Collapse", es: "Recoger" },
  vitals: { pt: "Sinais vitais", en: "Vital signs", es: "Signos vitales" },
  vitalsStart: { pt: "Sinais vitais em repouso (60+)", en: "Resting vital signs (60+)", es: "Signos vitales en reposo (60+)" },
  vitalsStartHint: {
    pt: "Meça antes de movimentar o paciente. Opcional; os testes de mobilidade ficam na etapa Testes funcionais.",
    en: "Measure before moving the patient. Optional; the mobility tests are in the Functional tests step.",
    es: "Mida antes de mover al paciente. Opcional; las pruebas de movilidad están en la etapa de pruebas funcionales.",
  },
  vitalsMoved: {
    pt: "Pressão, frequência cardíaca e saturação ficam no início, na etapa Anamnese.",
    en: "Blood pressure, heart rate and saturation are at the start, in the Anamnesis step.",
    es: "Presión, frecuencia cardíaca y saturación están al inicio, en la etapa Anamnesis.",
  },
  vitalsRecorded: { pt: "Anotado no início: {v}.", en: "Recorded at the start: {v}.", es: "Anotado al inicio: {v}." },
  restBp: { pt: "PA em repouso (mmHg)", en: "Resting BP (mmHg)", es: "PA en reposo (mmHg)" },
  hr: { pt: "FC (bpm)", en: "HR (bpm)", es: "FC (lpm)" },
  spo2: { pt: "SpO₂ (%)", en: "SpO₂ (%)", es: "SpO₂ (%)" },
  systolic: { pt: "sistólica", en: "systolic", es: "sistólica" },
  diastolic: { pt: "diastólica", en: "diastolic", es: "diastólica" },
  ortho: { pt: "PA deitado e em pé", en: "BP lying down and standing", es: "PA acostado y de pie" },
  lyingBp: { pt: "PA deitado (após 5 min)", en: "BP lying down (after 5 min)", es: "PA acostado (tras 5 min)" },
  standing1Bp: { pt: "PA em pé, 1 min", en: "BP standing, 1 min", es: "PA de pie, 1 min" },
  standing3Bp: { pt: "PA em pé, 3 min", en: "BP standing, 3 min", es: "PA de pie, 3 min" },
  orthoSymptoms: { pt: "Teve sintomas ao levantar", en: "Had symptoms on standing", es: "Tuvo síntomas al levantarse" },
  orthoNegative: { pt: "Sem queda de pressão pelo critério configurado.", en: "No pressure drop by the configured criterion.", es: "Sin caída de presión según el criterio configurado." },
  battery: { pt: "Bateria rápida", en: "Quick battery", es: "Batería rápida" },
  tug: { pt: "TUG: levantar, andar 3 m, virar, voltar e sentar", en: "TUG: stand up, walk 3 m, turn, walk back and sit", es: "TUG: levantarse, caminar 3 m, girar, volver y sentarse" },
  tugAid: { pt: "Dispositivo usado", en: "Device used", es: "Dispositivo usado" },
  tugNotes: { pt: "Observações", en: "Observations", es: "Observaciones" },
  sts5: { pt: "Sentar e levantar 5 vezes, braços cruzados no peito", en: "Five times sit to stand, arms crossed on the chest", es: "Sentarse y levantarse 5 veces, brazos cruzados en el pecho" },
  usedArms: { pt: "Não conseguiu sem usar os braços", en: "Could not do it without using the arms", es: "No pudo sin usar los brazos" },
  balance: { pt: "Equilíbrio em 4 etapas (até 10 s cada)", en: "4-stage balance (up to 10 s each)", es: "Equilibrio en 4 etapas (hasta 10 s cada una)" },
  balanceHint: {
    pt: "Registre cada posição que testar, em qualquer ordem. Não conseguiu manter: anote 0 s. Posição não testada: deixe em branco.",
    en: "Record each position you test, in any order. Could not hold it: enter 0 s. Position not tested: leave it blank.",
    es: "Registre cada posición que pruebe, en cualquier orden. No logró mantenerla: anote 0 s. Posición no probada: déjela en blanco.",
  },
  consult: { pt: "Autonomia, sentidos e alimentação", en: "Autonomy, senses and eating", es: "Autonomía, sentidos y alimentación" },
  consultHint: {
    pt: "Perguntas do link 60+ que este paciente não respondeu. Pergunte em consulta; sem resposta, o campo fica em branco e o domínio não entra no relatório.",
    en: "60+ link questions this patient did not answer. Ask them in person; unanswered fields stay blank and the domain is left out of the report.",
    es: "Preguntas del enlace 60+ que este paciente no respondió. Pregunte en consulta; sin respuesta, el campo queda en blanco y el dominio no entra en el informe.",
  },
  fromConsult: { pt: "relato em consulta", en: "reported in person", es: "relato en consulta" },
  seconds: { pt: "segundos", en: "seconds", es: "segundos" },
  start: { pt: "Iniciar", en: "Start", es: "Iniciar" },
  stop: { pt: "Parar", en: "Stop", es: "Parar" },
  notDone: { pt: "Não realizado", en: "Not done", es: "No realizado" },
  notDoneReason: { pt: "Motivo", en: "Reason", es: "Motivo" },
  measures: { pt: "Força e medidas (opcional)", en: "Strength and measures (optional)", es: "Fuerza y medidas (opcional)" },
  gripFromTable: { pt: "Preensão manual pela dinamometria: {v} kgf (melhor lado)", en: "Handgrip from dynamometry: {v} kgf (best side)", es: "Prensión manual por dinamometría: {v} kgf (mejor lado)" },
  gripMissing: {
    pt: "Preensão manual: registre na etapa Dinamometria, em uma linha \"Preensão manual\". O valor é lido de lá, sem digitar de novo.",
    en: "Handgrip: record it in the Dynamometry step, in a \"Handgrip\" row. The value is read from there, with no retyping.",
    es: "Prensión manual: regístrela en la etapa Dinamometría, en una fila \"Prensión manual\". El valor se lee de allí, sin volver a escribir.",
  },
  sexUnknown: { pt: "Sexo não informado no cadastro: a referência por sexo não é aplicada.", en: "Sex not recorded: the sex-specific reference is not applied.", es: "Sexo no informado: no se aplica la referencia por sexo." },
  calf: { pt: "Circunferência da panturrilha (cm)", en: "Calf circumference (cm)", es: "Circunferencia de la pantorrilla (cm)" },
  calfSide: { pt: "Perna", en: "Leg", es: "Pierna" },
  right: { pt: "D", en: "R", es: "D" },
  left: { pt: "E", en: "L", es: "I" },
  environment: { pt: "Barreiras em casa (marque as presentes)", en: "Barriers at home (tick those present)", es: "Barreras en casa (marque las presentes)" },
  environmentHighlight: { pt: "Mora sozinho(a) e o rastreio de quedas foi positivo: vale conferir o ambiente.", en: "Lives alone and the falls screening was positive: the home is worth checking.", es: "Vive solo(a) y el tamizaje de caídas fue positivo: conviene revisar el ambiente." },
  vulnerabilities: { pt: "Vulnerabilidades do idoso frágil", en: "Vulnerabilities of the frail older adult", es: "Vulnerabilidades del adulto mayor frágil" },
  vulnerabilityNote: {
    pt: "Pode merecer avaliação de outro profissional (fonoaudiologia, enfermagem, nutrição ou médico).",
    en: "May deserve assessment by another professional (speech therapy, nursing, nutrition or physician).",
    es: "Puede merecer evaluación de otro profesional (fonoaudiología, enfermería, nutrición o médico).",
  },
  fromLink: { pt: "relatado no link", en: "reported in the link", es: "relatado en el enlace" },
  optional: { pt: "Opcionais", en: "Optional", es: "Opcionales" },
  gds15: { pt: "Escala de Depressão Geriátrica (GDS-15): escore (0–15)", en: "Geriatric Depression Scale (GDS-15): score (0–15)", es: "Escala de Depresión Geriátrica (GDS-15): puntaje (0–15)" },
  cognitive: { pt: "Rastreio cognitivo", en: "Cognitive screening", es: "Tamizaje cognitivo" },
  cogInstrument: { pt: "Instrumento", en: "Instrument", es: "Instrumento" },
  cogScore: { pt: "Escore", en: "Score", es: "Puntaje" },
  schooling: { pt: "Anos de escolaridade", en: "Years of schooling", es: "Años de escolaridad" },
  scoreOnly: { pt: "Só o escore é registrado; os itens dos testes não entram no app.", en: "Only the score is recorded; the test items are not in the app.", es: "Solo se registra el puntaje; los ítems de las pruebas no entran en la app." },
  signals: { pt: "Sinais de atenção da avaliação presencial", en: "Attention signs from the in-person assessment", es: "Señales de atención de la evaluación presencial" },
  noExamSignals: { pt: "Sem sinais de atenção nas medidas registradas.", en: "No attention signs in the recorded measures.", es: "Sin señales de atención en las medidas registradas." },
  refsLoadError: {
    pt: "Não foi possível carregar as referências salvas; os sinais usam os valores padrão.",
    en: "Could not load the saved reference values; signs use the defaults.",
    es: "No se pudieron cargar las referencias guardadas; las señales usan los valores estándar.",
  },
} satisfies Record<string, Tri>;

export const NOT_DONE_OPTIONS: Record<NotDoneReason, Tri> = {
  refusal: { pt: "Recusa", en: "Refusal", es: "Rechazo" },
  pain: { pt: "Dor", en: "Pain", es: "Dolor" },
  unsafe: { pt: "Risco no momento", en: "Unsafe at the moment", es: "Riesgo en el momento" },
  no_space: { pt: "Sem espaço/equipamento", en: "No space/equipment", es: "Sin espacio/equipo" },
  wheelchair: { pt: "Usa cadeira de rodas", en: "Uses a wheelchair", es: "Usa silla de ruedas" },
  other: { pt: "Outro", en: "Other", es: "Otro" },
};

export const TUG_NOTE_OPTIONS: Record<TugNote, Tri> = {
  short_steps: { pt: "Passos curtos", en: "Short steps", es: "Pasos cortos" },
  loses_balance: { pt: "Perde o equilíbrio", en: "Loses balance", es: "Pierde el equilibrio" },
  holds_furniture: { pt: "Se apoia em móveis", en: "Holds on to furniture", es: "Se apoya en muebles" },
  hesitates_turning: { pt: "Hesita ao virar", en: "Hesitates when turning", es: "Duda al girar" },
};

export const BALANCE_STAGE_OPTIONS: Record<BalanceStage, Tri> = {
  feetTogether: { pt: "Pés juntos", en: "Feet together", es: "Pies juntos" },
  semiTandem: { pt: "Um pé um pouco à frente (semi-tandem)", en: "One foot slightly ahead (semi-tandem)", es: "Un pie un poco adelante (semi-tándem)" },
  tandem: { pt: "Um pé à frente do outro (tandem)", en: "One foot in front of the other (tandem)", es: "Un pie delante del otro (tándem)" },
  oneLeg: { pt: "Apoiado em uma perna só", en: "Standing on one leg", es: "Apoyado en una sola pierna" },
};
/** Nome curto da posição, com inicial maiúscula, para rótulos de tela e do laudo. */
export const balanceStageLabel = (stage: BalanceStage, lang: SeniorLang): string => {
  const text = tri(BALANCE_SHORT[stage], lang);
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const BALANCE_SHORT: Record<BalanceStage, Tri> = {
  feetTogether: { pt: "pés juntos", en: "feet together", es: "pies juntos" },
  semiTandem: { pt: "semi-tandem", en: "semi-tandem", es: "semi-tándem" },
  tandem: { pt: "tandem", en: "tandem", es: "tándem" },
  oneLeg: { pt: "uma perna só", en: "one leg", es: "una pierna" },
};

export const ENV_OPTIONS: Record<EnvBarrier, Tri> = {
  rugs: { pt: "Tapetes soltos", en: "Loose rugs", es: "Alfombras sueltas" },
  night_light: { pt: "Pouca luz no caminho do banheiro à noite", en: "Poor light on the way to the bathroom at night", es: "Poca luz en el camino al baño de noche" },
  no_grab_bars: { pt: "Banheiro sem barras de apoio", en: "Bathroom without grab bars", es: "Baño sin barras de apoyo" },
  no_handrail: { pt: "Escada sem corrimão", en: "Stairs without a handrail", es: "Escalera sin pasamanos" },
  clutter: { pt: "Fios ou objetos no caminho", en: "Cords or objects in the way", es: "Cables u objetos en el camino" },
  slippery: { pt: "Piso escorregadio", en: "Slippery floor", es: "Piso resbaladizo" },
  low_seat: { pt: "Cama ou cadeira muito baixa", en: "Very low bed or chair", es: "Cama o silla muy baja" },
  pet: { pt: "Animal de estimação que circula no caminho", en: "Pet that moves around the walkway", es: "Mascota que circula por el camino" },
};

export const VULNERABILITY_OPTIONS: Record<Vulnerability, Tri> = {
  choking: { pt: "Engasgos ou tosse ao comer ou beber", en: "Choking or coughing when eating or drinking", es: "Atragantamiento o tos al comer o beber" },
  skin: { pt: "Lesão de pele ou ferida por pressão", en: "Skin lesion or pressure injury", es: "Lesión de piel o herida por presión" },
  incontinence: { pt: "Incontinência (perda de urina)", en: "Incontinence (urine loss)", es: "Incontinencia (pérdida de orina)" },
  low_fluids: { pt: "Bebe pouca água no dia", en: "Drinks little water during the day", es: "Bebe poca agua en el día" },
  weight_loss: { pt: "Perda de peso recente", en: "Recent weight loss", es: "Pérdida de peso reciente" },
};

export const COGNITIVE_OPTIONS: Record<CognitiveInstrument, Tri> = {
  meem: { pt: "MEEM", en: "MMSE", es: "MMSE" },
  moca: { pt: "MoCA", en: "MoCA", es: "MoCA" },
  other: { pt: "Outro", en: "Other", es: "Otro" },
};

export const DOMAIN_LABELS: Record<SeniorDomain, Tri> = {
  falls: { pt: "Quedas e equilíbrio", en: "Falls and balance", es: "Caídas y equilibrio" },
  muscle: { pt: "Força e função muscular", en: "Muscle strength and function", es: "Fuerza y función muscular" },
  meds: { pt: "Remédios e pressão", en: "Medicines and blood pressure", es: "Medicamentos y presión" },
  autonomy: { pt: "Autonomia", en: "Autonomy", es: "Autonomía" },
  senses: { pt: "Sentidos (visão e audição)", en: "Senses (sight and hearing)", es: "Sentidos (vista y audición)" },
  nutrition: { pt: "Peso e alimentação", en: "Weight and eating", es: "Peso y alimentación" },
  environment: { pt: "Ambiente e apoio", en: "Environment and support", es: "Ambiente y apoyo" },
  frailty: { pt: "Fragilidade", en: "Frailty", es: "Fragilidad" },
  mood: { pt: "Humor e cognição", en: "Mood and cognition", es: "Ánimo y cognición" },
};

const EXAM_SIGNAL_TEXT: Record<string, Tri> = {
  ortho: { pt: "Queda de pressão ao ficar em pé: −{v} mmHg (critério ortostático positivo)", en: "Pressure drop on standing: −{v} mmHg (orthostatic criterion met)", es: "Caída de presión al ponerse de pie: −{v} mmHg (criterio ortostático positivo)" },
  tug: { pt: "TUG {v} s (referência < {r} s)", en: "TUG {v} s (reference < {r} s)", es: "TUG {v} s (referencia < {r} s)" },
  sts5: { pt: "Sentar e levantar 5x: {v} s (referência ≤ {r} s)", en: "5x sit to stand: {v} s (reference ≤ {r} s)", es: "Sentarse y levantarse 5x: {v} s (referencia ≤ {r} s)" },
  sts5_arms: { pt: "Sentar e levantar 5x: não conseguiu sem usar os braços", en: "5x sit to stand: could not do it without the arms", es: "Sentarse y levantarse 5x: no pudo sin usar los brazos" },
  balance: { pt: "Equilíbrio: {s} {v} s (referência {r} s)", en: "Balance: {s} {v} s (reference {r} s)", es: "Equilibrio: {s} {v} s (referencia {r} s)" },
  grip: { pt: "Preensão {v} kgf (referência ≥ {r} kgf)", en: "Handgrip {v} kgf (reference ≥ {r} kgf)", es: "Prensión {v} kgf (referencia ≥ {r} kgf)" },
  sarcf: { pt: "SARC-F {v} pontos (referência < {r})", en: "SARC-F {v} points (reference < {r})", es: "SARC-F {v} puntos (referencia < {r})" },
  grip_sarcf: { pt: "Força reduzida com rastreio SARC-F positivo", en: "Reduced strength with positive SARC-F screening", es: "Fuerza reducida con tamizaje SARC-F positivo" },
  calf: { pt: "Panturrilha {v} cm (referência configurada ≥ {r} cm)", en: "Calf {v} cm (configured reference ≥ {r} cm)", es: "Pantorrilla {v} cm (referencia configurada ≥ {r} cm)" },
  environment: { pt: "Ambiente: {v} barreira(s) ({l})", en: "Home: {v} barrier(s) ({l})", es: "Ambiente: {v} barrera(s) ({l})" },
  gds15: { pt: "GDS-15: {v} (referência < {r})", en: "GDS-15: {v} (reference < {r})", es: "GDS-15: {v} (referencia < {r})" },
  katz: { pt: "Katz: independente em {v} de {r} atividades básicas", en: "Katz: independent in {v} of {r} basic activities", es: "Katz: independiente en {v} de {r} actividades básicas" },
  lawton: { pt: "Lawton: {v} de {r} pontos nas atividades instrumentais", en: "Lawton: {v} of {r} points in instrumental activities", es: "Lawton: {v} de {r} puntos en las actividades instrumentales" },
  meem: { pt: "MEEM: {v} de 30 (referência pela escolaridade ≥ {r})", en: "MMSE: {v} of 30 (schooling reference ≥ {r})", es: "MMSE: {v} de 30 (referencia por escolaridad ≥ {r})" },
};

export const formatNumber = (value: number | null | undefined, lang: SeniorLang): string =>
  value == null ? "" : (Math.round(value * 10) / 10).toLocaleString(lang === "en" ? "en-US" : lang === "es" ? "es" : "pt-BR", { maximumFractionDigits: 1 });

/** Frase neutra de um sinal de atenção da Parte B: resultado e referência, sem "risco". */
export function examSignalText(signal: ExamSignal, lang: SeniorLang, environment: EnvBarrier[] = []): string {
  if (signal.id.startsWith("vuln_")) {
    const key = signal.id.replace("vuln_", "") as Vulnerability;
    return `${tri(VULNERABILITY_OPTIONS[key], lang)}. ${tri(EXAM.vulnerabilityNote, lang)}`;
  }
  return tri(EXAM_SIGNAL_TEXT[signal.id], lang)
    .replace("{v}", formatNumber(signal.value, lang))
    .replace("{r}", formatNumber(signal.reference, lang))
    .replace("{s}", signal.stage ? tri(BALANCE_SHORT[signal.stage], lang) : "")
    .replace("{l}", environment.map((b) => tri(ENV_OPTIONS[b], lang).toLowerCase()).join(", "));
}

// ── Etapa 3: prontuário, laudo, reavaliação e convite no link padrão ──
export const RECORD_EDIT = {
  button: { pt: "Editar medidas", en: "Edit measures", es: "Editar medidas" },
  title: { pt: "Editar medidas 60+", en: "Edit 60+ measures", es: "Editar medidas 60+" },
  desc: {
    pt: "Ajuste as medidas da avaliação de {d}. O relato do link e o restante da avaliação não mudam. A preensão manual é lida da dinamometria.",
    en: "Adjust the measures of the {d} assessment. The link answers and the rest of the assessment do not change. Handgrip is read from the dynamometry table.",
    es: "Ajuste las medidas de la evaluación del {d}. El relato del enlace y el resto de la evaluación no cambian. La prensión manual se lee de la dinamometría.",
  },
  save: { pt: "Salvar medidas", en: "Save measures", es: "Guardar medidas" },
  cancel: { pt: "Cancelar", en: "Cancel", es: "Cancelar" },
  saved: { pt: "Medidas atualizadas", en: "Measures updated", es: "Medidas actualizadas" },
  error: {
    pt: "Não foi possível salvar as medidas. Nada foi alterado.",
    en: "The measures could not be saved. Nothing was changed.",
    es: "No fue posible guardar las medidas. Nada fue modificado.",
  },
} satisfies Record<string, Tri>;

export const RECORD = {
  tag: { pt: "60+", en: "60+", es: "60+" },
  tagTitle: {
    pt: "Paciente com avaliação de mobilidade e prevenção de quedas (60+)",
    en: "Patient with a mobility and fall-prevention assessment (60+)",
    es: "Paciente con evaluación de movilidad y prevención de caídas (60+)",
  },
  panelTitle: { pt: "Funcionalidade e quedas", en: "Function and falls", es: "Funcionalidad y caídas" },
  fromExam: { pt: "Avaliação de {d}", en: "Assessment of {d}", es: "Evaluación del {d}" },
  fromLink: {
    pt: "Relato do link de {d}, ainda sem os testes da consulta",
    en: "Link answers from {d}, in-person tests not recorded yet",
    es: "Relato del enlace del {d}, aún sin las pruebas de la consulta",
  },
  synthesis: { pt: "Síntese por domínio", en: "Summary by domain", es: "Síntesis por dominio" },
  clear: { pt: "sem sinais de atenção", en: "no attention signs", es: "sin señales de atención" },
  unassessed: { pt: "não avaliado", en: "not assessed", es: "no evaluado" },
  reportedClear: { pt: "sem sinais no relato de {d}", en: "no signs in the {d} answers", es: "sin señales en el relato del {d}" },
  reportedOne: { pt: "1 sinal no relato de {d}", en: "1 sign in the {d} answers", es: "1 señal en el relato del {d}" },
  reportedMany: { pt: "{n} sinais no relato de {d}", en: "{n} signs in the {d} answers", es: "{n} señales en el relato del {d}" },
  reportedDetail: { pt: "{t} (relatado em {d})", en: "{t} (reported on {d})", es: "{t} (relatado el {d})" },
  attentionOne: { pt: "1 sinal de atenção", en: "1 attention sign", es: "1 señal de atención" },
  attentionMany: { pt: "{n} sinais de atenção", en: "{n} attention signs", es: "{n} señales de atención" },
  details: { pt: "Ver detalhes", en: "See details", es: "Ver detalles" },
  detailsDesc: {
    pt: "Resultados e referências usadas. Os sinais de atenção apoiam a sua decisão clínica; não são diagnóstico.",
    en: "Results and references used. Attention signs support your clinical decision; they are not a diagnosis.",
    es: "Resultados y referencias usadas. Las señales de atención apoyan su decisión clínica; no son diagnóstico.",
  },
  noMeasures: {
    pt: "Testes de mobilidade ainda não registrados.",
    en: "Mobility tests not recorded yet.",
    es: "Pruebas de movilidad aún no registradas.",
  },
  notMeasured: { pt: "não medido", en: "not measured", es: "no medido" },
  notTested: { pt: "Não testado", en: "Not tested", es: "No probado" },
  tandemNotTested: { pt: "Tandem não testado", en: "Tandem not tested", es: "Tándem no probado" },
  notDone: { pt: "não realizado ({m})", en: "not done ({m})", es: "no realizado ({m})" },
  previous: { pt: "anterior: {v} ({d})", en: "previous: {v} ({d})", es: "anterior: {v} ({d})" },
  previousShort: { pt: "Anterior ({d}): {v}", en: "Previous ({d}): {v}", es: "Anterior ({d}): {v}" },
  reference: { pt: "ref. {r}", en: "ref. {r}", es: "ref. {r}" },
  refPerStage: { pt: "{r} s por posição", en: "{r} s per position", es: "{r} s por posición" },
  ofTotal: { pt: "{v} de {t}", en: "{v} of {t}", es: "{v} de {t}" },
  better: { pt: "melhora", en: "improved", es: "mejora" },
  worse: { pt: "piora", en: "worsened", es: "empeora" },
  same: { pt: "sem mudança", en: "no change", es: "sin cambio" },
  pdfTitle: { pt: "Mobilidade e prevenção de quedas", en: "Mobility and fall prevention", es: "Movilidad y prevención de caídas" },
  colTest: { pt: "Teste", en: "Test", es: "Prueba" },
  colResult: { pt: "Resultado", en: "Result", es: "Resultado" },
  colReference: { pt: "Referência", en: "Reference", es: "Referencia" },
  colBefore: { pt: "Antes ({d})", en: "Before ({d})", es: "Antes ({d})" },
  colAfter: { pt: "Depois ({d})", en: "After ({d})", es: "Después ({d})" },
  colChange: { pt: "Variação", en: "Change", es: "Variación" },
  linkLine: {
    pt: "Relato enviado pelo link em {d}. Preenchido por: {w}.",
    en: "Answers sent through the link on {d}. Filled in by: {w}.",
    es: "Relato enviado por el enlace el {d}. Completado por: {w}.",
  },
  pdfNote: {
    pt: "Sinais de atenção são resultados fora da referência adotada pelo serviço. Não são diagnóstico.",
    en: "Attention signs are results outside the reference adopted by the service. They are not a diagnosis.",
    es: "Las señales de atención son resultados fuera de la referencia adoptada por el servicio. No son diagnóstico.",
  },
  withinRef: { pt: "dentro da referência", en: "within reference", es: "dentro de la referencia" },
  balanceHeld: { pt: "Manteve {v} s", en: "Held for {v} s", es: "Mantuvo {v} s" },
  attentionShort: { pt: "sinal de atenção", en: "attention sign", es: "señal de atención" },
  colReading: { pt: "Leitura", en: "Reading", es: "Lectura" },
  evolutionTitle: {
    pt: "Mobilidade e prevenção de quedas: antes e depois",
    en: "Mobility and fall prevention: before and after",
    es: "Movilidad y prevención de caídas: antes y después",
  },
  sarcfConsult: { pt: "SARC-F em consulta", en: "SARC-F in person", es: "SARC-F en consulta" },
  sarcfConsultHint: {
    pt: "Pergunte de novo para comparar com a avaliação anterior. As quedas são perguntadas uma vez só.",
    en: "Ask again to compare with the previous assessment. Falls are asked only once.",
    es: "Pregunte de nuevo para comparar con la evaluación anterior. Las caídas se preguntan una sola vez.",
  },
  linkMenuStandard: { pt: "Copiar link padrão", en: "Copy standard link", es: "Copiar enlace estándar" },
  linkMenuSenior: { pt: "Copiar link 60+ Mobilidade", en: "Copy 60+ Mobility link", es: "Copiar enlace 60+ Movilidad" },
} satisfies Record<string, Tri>;

export const MEASURE_LABELS: Record<"tug" | "sts5" | "balance" | "grip" | "sarcf", Tri> = {
  tug: { pt: "TUG", en: "TUG", es: "TUG" },
  sts5: { pt: "Sentar e levantar 5x", en: "5x sit to stand", es: "Sentarse y levantarse 5x" },
  balance: { pt: "Equilíbrio em 4 posições", en: "4-position balance", es: "Equilibrio en 4 posiciones" },
  grip: { pt: "Preensão manual", en: "Handgrip", es: "Prensión manual" },
  sarcf: { pt: "SARC-F", en: "SARC-F", es: "SARC-F" },
};

/** Convite ao bloco 60+ no fim do link padrão. Mesma linguagem do link 60+: sem "triagem", "risco" ou "alerta". */
export const ADDON = {
  inviteTitle: {
    pt: "Mais 3 minutos sobre equilíbrio e dia a dia?",
    en: "Three more minutes about balance and daily life?",
    es: "¿3 minutos más sobre equilibrio y día a día?",
  },
  inviteBody: {
    pt: "São perguntas rápidas sobre equilíbrio, força e autonomia que ajudam {name} a preparar a consulta. É opcional: suas respostas anteriores já foram enviadas.",
    en: "Quick questions about balance, strength and independence that help {name} prepare the visit. It is optional: your previous answers have already been sent.",
    es: "Son preguntas rápidas sobre equilibrio, fuerza y autonomía que ayudan a {name} a preparar la consulta. Es opcional: sus respuestas anteriores ya fueron enviadas.",
  },
  inviteBodyNoName: {
    pt: "São perguntas rápidas sobre equilíbrio, força e autonomia que ajudam a preparar a consulta. É opcional: suas respostas anteriores já foram enviadas.",
    en: "Quick questions about balance, strength and independence that help prepare the visit. It is optional: your previous answers have already been sent.",
    es: "Son preguntas rápidas sobre equilibrio, fuerza y autonomía que ayudan a preparar la consulta. Es opcional: sus respuestas anteriores ya fueron enviadas.",
  },
  accept: { pt: "Responder agora", en: "Answer now", es: "Responder ahora" },
  decline: { pt: "Agora não", en: "Not now", es: "Ahora no" },
  safetyTitle: { pt: "Perguntas de segurança", en: "Safety questions", es: "Preguntas de seguridad" },
  doneTitle: { pt: "Respostas enviadas", en: "Answers sent", es: "Respuestas enviadas" },
  doneBody: {
    pt: "Obrigado. Essas respostas também chegaram ao fisioterapeuta.",
    en: "Thank you. These answers have also reached the physiotherapist.",
    es: "Gracias. Estas respuestas también llegaron al fisioterapeuta.",
  },
} satisfies Record<string, Tri>;
