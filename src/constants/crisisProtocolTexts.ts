// Protocolo de crise de dor: texto fixo da plataforma (sem IA), em linguagem de leigo.
// Roteiro de alívio para 24 a 48 h; os sinais de alerta vêm antes de qualquer passo.
type Lang = "pt" | "en" | "es";
export interface CrisisCopy {
  trigger: string; title: string; intro: string;
  alertTitle: string; alertBody: string;
  steps: { title: string; body: string }[];
  seekSelf: string; seekLinked: string; reassure: string; footer: string; findPhysio: string; close: string;
}
const TEXTS: Record<Lang, CrisisCopy> = {
  pt: {
    trigger: "Estou em crise de dor",
    title: "Protocolo de crise",
    intro: "Para os dias em que a dor dispara. Orientações gerais de alívio para as próximas 24 a 48 horas.",
    alertTitle: "Primeiro, confira os sinais de alerta",
    alertBody: "Dormência ou fraqueza que vem aumentando, perda de controle da bexiga ou do intestino, febre, dor depois de queda ou pancada forte, dor no peito ou falta de ar. Com qualquer um deles, não siga este roteiro: procure atendimento médico. Emergência: 192.",
    steps: [
      { title: "Pause o que carrega", body: "Hoje e amanhã, deixe de lado fortalecimento, impacto e alongamentos forçados." },
      { title: "Ache uma posição de conforto", body: "Fique na posição em que a dor mais alivia e troque de posição a cada 20 a 30 minutos. Repouso total na cama não ajuda." },
      { title: "Mexa pouco, mas mexa", body: "Algumas vezes ao dia, faça movimentos leves e curtos dentro do que for tolerável, sem forçar o fim do movimento. Caminhadas curtas valem se não piorarem a dor." },
      { title: "Use o que costuma aliviar", body: "Calor ou frio no local por 15 a 20 minutos, o que funcionar melhor para você. Sobre remédios, siga apenas o que o seu médico já orientou." },
      { title: "Registre e observe", body: "Marque a dor no check-in de hoje e no de amanhã. Quando ela voltar perto do seu nível habitual, retome os exercícios pela versão mais fácil e suba aos poucos." },
    ],
    seekSelf: "Se em 48 a 72 horas a dor não começar a ceder, ou se as crises estiverem se repetindo, procure um fisioterapeuta para uma avaliação presencial.",
    seekLinked: "Se em 48 a 72 horas a dor não começar a ceder, ou se as crises estiverem se repetindo, avise seu fisioterapeuta antes da próxima sessão.",
    reassure: "Crise de dor é comum durante a recuperação e, sozinha, não significa uma nova lesão.",
    footer: "Orientação geral; não substitui uma avaliação presencial.",
    findPhysio: "Encontrar um fisioterapeuta",
    close: "Fechar",
  },
  en: {
    trigger: "I'm having a pain flare-up",
    title: "Flare-up protocol",
    intro: "For the days when pain spikes. General relief guidance for the next 24 to 48 hours.",
    alertTitle: "First, check the warning signs",
    alertBody: "Numbness or weakness that keeps increasing, loss of bladder or bowel control, fever, pain after a fall or a hard blow, chest pain or shortness of breath. With any of these, do not follow this guide: seek medical care. Emergency: call your local emergency number.",
    steps: [
      { title: "Pause what loads the area", body: "Today and tomorrow, set aside strengthening, impact and forced stretching." },
      { title: "Find a comfortable position", body: "Stay in the position that eases the pain most and change position every 20 to 30 minutes. Full bed rest does not help." },
      { title: "Move a little, but move", body: "A few times a day, do short, gentle movements within what you can tolerate, without forcing the end of the range. Short walks are fine if they do not make the pain worse." },
      { title: "Use what usually eases it", body: "Heat or cold on the area for 15 to 20 minutes, whichever works better for you. For medication, follow only what your doctor has already advised." },
      { title: "Record and watch", body: "Log your pain in today's check-in and tomorrow's. When it returns close to your usual level, restart your exercises with the easiest version and build up gradually." },
    ],
    seekSelf: "If the pain does not start to ease within 48 to 72 hours, or if flare-ups keep repeating, see a physiotherapist for an in-person assessment.",
    seekLinked: "If the pain does not start to ease within 48 to 72 hours, or if flare-ups keep repeating, tell your physiotherapist before your next session.",
    reassure: "A flare-up is common during recovery and, on its own, does not mean a new injury.",
    footer: "General guidance; it does not replace an in-person assessment.",
    findPhysio: "Find a physiotherapist",
    close: "Close",
  },
  es: {
    trigger: "Estoy en crisis de dolor",
    title: "Protocolo de crisis",
    intro: "Para los días en que el dolor se dispara. Orientaciones generales de alivio para las próximas 24 a 48 horas.",
    alertTitle: "Primero, revisa las señales de alerta",
    alertBody: "Adormecimiento o debilidad que va en aumento, pérdida de control de la vejiga o del intestino, fiebre, dolor después de una caída o un golpe fuerte, dolor en el pecho o falta de aire. Con cualquiera de ellas, no sigas esta guía: busca atención médica. Emergencia: llama al número local de emergencias.",
    steps: [
      { title: "Pausa lo que carga la zona", body: "Hoy y mañana, deja de lado el fortalecimiento, el impacto y los estiramientos forzados." },
      { title: "Busca una posición cómoda", body: "Quédate en la posición que más alivia el dolor y cambia de posición cada 20 a 30 minutos. El reposo total en cama no ayuda." },
      { title: "Muévete poco, pero muévete", body: "Algunas veces al día, haz movimientos suaves y cortos dentro de lo tolerable, sin forzar el final del movimiento. Las caminatas cortas valen si no empeoran el dolor." },
      { title: "Usa lo que suele aliviar", body: "Calor o frío en la zona durante 15 a 20 minutos, lo que te funcione mejor. Sobre medicamentos, sigue solo lo que tu médico ya indicó." },
      { title: "Registra y observa", body: "Marca el dolor en el check-in de hoy y en el de mañana. Cuando vuelva cerca de tu nivel habitual, retoma los ejercicios por la versión más fácil y sube poco a poco." },
    ],
    seekSelf: "Si en 48 a 72 horas el dolor no empieza a ceder, o si las crisis se repiten, busca un fisioterapeuta para una evaluación presencial.",
    seekLinked: "Si en 48 a 72 horas el dolor no empieza a ceder, o si las crisis se repiten, avisa a tu fisioterapeuta antes de la próxima sesión.",
    reassure: "Una crisis de dolor es común durante la recuperación y, por sí sola, no significa una nueva lesión.",
    footer: "Orientación general; no sustituye una evaluación presencial.",
    findPhysio: "Encontrar un fisioterapeuta",
    close: "Cerrar",
  },
};
export const crisisCopy = (language?: string): CrisisCopy => TEXTS[language === "en" || language === "es" ? language : "pt"];
