export type FollowUpLanguage = 'pt' | 'en' | 'es'
export type FollowUpWeek = 1 | 2 | 4 | 6

export interface FollowUpCopy {
  subject: string
  preview: string
  heading: string
  greeting: string
  intro: string
  body: string
  highlightTitle: string
  highlight: string
  cta: string
  context: string
}

const copy: Record<FollowUpWeek, Record<FollowUpLanguage, FollowUpCopy>> = {
  1: {
    pt: {
      subject: 'Aliv.iA — Semana 1: como está sua resposta aos exercícios?',
      preview: 'Registre como você está e observe sua resposta à primeira semana.',
      heading: 'Como você está nesta primeira semana?',
      greeting: 'Olá',
      intro: 'Faz uma semana desde a sua autoavaliação no Aliv.iA.',
      body: 'Este é um bom momento para registrar seu check-in e observar como seu corpo respondeu aos exercícios. Um cansaço muscular leve e passageiro pode acontecer, mas aumento importante da dor merece atenção.',
      highlightTitle: 'Quando parar ou reduzir',
      highlight: 'Se a dor aumentar mais de 2 pontos durante o exercício ou não voltar ao nível de antes em 24 horas, volte para a versão mais fácil. Se surgirem dormência, fraqueza progressiva, febre ou perda de controle da bexiga ou do intestino, pare e procure avaliação médica. Emergência: 192.',
      cta: 'Fazer meu check-in',
      context: 'Você recebeu esta mensagem porque concluiu uma autoavaliação Premium no Aliv.iA. Este acompanhamento é educativo e não substitui avaliação presencial.',
    },
    en: {
      subject: 'Aliv.iA — Week 1: how are you responding to exercise?',
      preview: 'Record how you feel and review your response to the first week.',
      heading: 'How are you after this first week?',
      greeting: 'Hello',
      intro: 'It has been one week since your Aliv.iA self-assessment.',
      body: 'This is a good time to complete your check-in and observe how your body responded to the exercises. Mild, short-lived muscle soreness can happen, but a significant increase in pain deserves attention.',
      highlightTitle: 'When to stop or scale back',
      highlight: 'If pain rises by more than 2 points during the exercise or does not return to its previous level within 24 hours, go back to the easier version. If numbness, progressive weakness, fever or loss of bladder or bowel control appears, stop and seek medical assessment. Emergency: call your local emergency number (192 in Brazil).',
      cta: 'Complete my check-in',
      context: 'You received this message because you completed a Premium self-assessment on Aliv.iA. This follow-up is educational and does not replace an in-person assessment.',
    },
    es: {
      subject: 'Aliv.iA — Semana 1: ¿cómo respondes a los ejercicios?',
      preview: 'Registra cómo estás y observa tu respuesta a la primera semana.',
      heading: '¿Cómo estás después de esta primera semana?',
      greeting: 'Hola',
      intro: 'Ha pasado una semana desde tu autoevaluación en Aliv.iA.',
      body: 'Este es un buen momento para registrar tu check-in y observar cómo respondió tu cuerpo a los ejercicios. Puede aparecer cansancio muscular leve y pasajero, pero un aumento importante del dolor merece atención.',
      highlightTitle: 'Cuándo parar o reducir',
      highlight: 'Si el dolor aumenta más de 2 puntos durante el ejercicio o no vuelve al nivel anterior en 24 horas, vuelve a la versión más fácil. Si aparecen adormecimiento, debilidad progresiva, fiebre o pérdida de control de la vejiga o del intestino, detente y busca evaluación médica. Emergencia: llama al número de emergencias local (192 en Brasil).',
      cta: 'Hacer mi check-in',
      context: 'Recibiste este mensaje porque completaste una autoevaluación Premium en Aliv.iA. Este seguimiento es educativo y no sustituye una evaluación presencial.',
    },
  },
  2: {
    pt: {
      subject: 'Aliv.iA — Semana 2: continue observando sua evolução',
      preview: 'Use seus registros para acompanhar sua resposta, sem apressar a dose.',
      heading: 'Como tem sido sua segunda semana?',
      greeting: 'Olá',
      intro: 'Duas semanas após a sua autoavaliação, vale revisar como você está e como tem sido sua rotina de exercícios.',
      body: 'Nem toda mudança aparece de uma vez. Use os check-ins para comparar seus próprios registros, sem presumir melhora quando ainda não há dados. A regularidade e a resposta do seu corpo orientam o próximo passo — não a pressa para aumentar a dose.',
      highlightTitle: 'Seu plano continua individual',
      highlight: 'Siga os exercícios e os limites indicados no seu plano e na orientação do dia. Não aumente séries, repetições ou carga por conta própria se houver piora da dor ou uma resposta que ainda não voltou ao habitual em 24 horas.',
      cta: 'Registrar como estou',
      context: 'Você recebeu esta mensagem porque concluiu uma autoavaliação Premium no Aliv.iA. Este acompanhamento é educativo e não substitui avaliação presencial.',
    },
    en: {
      subject: 'Aliv.iA — Week 2: keep observing your progress',
      preview: 'Use your records to follow your response without rushing the dose.',
      heading: 'How has your second week been?',
      greeting: 'Hello',
      intro: 'Two weeks after your self-assessment, it is worth reviewing how you feel and how your exercise routine has been.',
      body: 'Not every change appears at once. Use your check-ins to compare your own records without assuming improvement when there is not enough information. Consistency and your body’s response guide the next step — not rushing to increase the dose.',
      highlightTitle: 'Your plan remains individual',
      highlight: 'Follow the exercises and limits in your plan and today’s guidance. Do not increase sets, repetitions or load on your own if pain worsens or your response has not returned to usual within 24 hours.',
      cta: 'Record how I feel',
      context: 'You received this message because you completed a Premium self-assessment on Aliv.iA. This follow-up is educational and does not replace an in-person assessment.',
    },
    es: {
      subject: 'Aliv.iA — Semana 2: sigue observando tu evolución',
      preview: 'Usa tus registros para seguir tu respuesta sin apresurar la dosis.',
      heading: '¿Cómo ha sido tu segunda semana?',
      greeting: 'Hola',
      intro: 'Dos semanas después de tu autoevaluación, vale la pena revisar cómo estás y cómo ha sido tu rutina de ejercicios.',
      body: 'No todos los cambios aparecen de inmediato. Usa los check-ins para comparar tus propios registros, sin asumir una mejora cuando aún no hay datos suficientes. La constancia y la respuesta de tu cuerpo orientan el siguiente paso, no la prisa por aumentar la dosis.',
      highlightTitle: 'Tu plan sigue siendo individual',
      highlight: 'Sigue los ejercicios y los límites de tu plan y de la orientación de hoy. No aumentes series, repeticiones o carga por tu cuenta si el dolor empeora o si tu respuesta no volvió a lo habitual en 24 horas.',
      cta: 'Registrar cómo estoy',
      context: 'Recibiste este mensaje porque completaste una autoevaluación Premium en Aliv.iA. Este seguimiento es educativo y no sustituye una evaluación presencial.',
    },
  },
  4: {
    pt: {
      subject: 'Aliv.iA — Semana 4: revise seu plano antes de avançar',
      preview: 'Menos dor não significa, por si só, recuperação completa.',
      heading: 'Hora de revisar sua resposta ao plano',
      greeting: 'Olá',
      intro: 'Quatro semanas após a sua autoavaliação, este é um ponto importante para observar sua evolução e evitar interromper o processo cedo demais.',
      body: 'Sentir menos dor não comprova, por si só, recuperação completa dos tecidos. Antes de mudar a dose, revise os critérios do seu plano, a orientação do dia e o que mudou nas suas atividades cotidianas.',
      highlightTitle: 'Progressão com critério',
      highlight: 'Não avance apenas porque uma semana passou. Se houver aumento da dor, novos sintomas ou piora que não volte ao habitual em 24 horas, mantenha a proteção e procure orientação profissional.',
      cta: 'Revisar meu plano',
      context: 'Você recebeu esta mensagem porque concluiu uma autoavaliação Premium no Aliv.iA. Este acompanhamento é educativo e não substitui avaliação presencial.',
    },
    en: {
      subject: 'Aliv.iA — Week 4: review your plan before progressing',
      preview: 'Less pain alone does not confirm complete recovery.',
      heading: 'Time to review your response to the plan',
      greeting: 'Hello',
      intro: 'Four weeks after your self-assessment, this is an important point to observe your progress and avoid stopping the process too early.',
      body: 'Feeling less pain does not, by itself, confirm complete tissue recovery. Before changing the dose, review your plan’s criteria, today’s guidance and what has changed in your daily activities.',
      highlightTitle: 'Progression needs criteria',
      highlight: 'Do not progress simply because another week has passed. If pain increases, new symptoms appear or worsening does not return to usual within 24 hours, keep the protection and seek professional guidance.',
      cta: 'Review my plan',
      context: 'You received this message because you completed a Premium self-assessment on Aliv.iA. This follow-up is educational and does not replace an in-person assessment.',
    },
    es: {
      subject: 'Aliv.iA — Semana 4: revisa tu plan antes de avanzar',
      preview: 'Sentir menos dolor no confirma por sí solo una recuperación completa.',
      heading: 'Es hora de revisar tu respuesta al plan',
      greeting: 'Hola',
      intro: 'Cuatro semanas después de tu autoevaluación, este es un momento importante para observar tu evolución y evitar interrumpir el proceso demasiado pronto.',
      body: 'Sentir menos dolor no confirma, por sí solo, una recuperación completa de los tejidos. Antes de cambiar la dosis, revisa los criterios de tu plan, la orientación de hoy y lo que cambió en tus actividades cotidianas.',
      highlightTitle: 'Progresión con criterio',
      highlight: 'No avances solo porque pasó otra semana. Si aumenta el dolor, aparecen nuevos síntomas o el empeoramiento no vuelve a lo habitual en 24 horas, mantén la protección y busca orientación profesional.',
      cta: 'Revisar mi plan',
      context: 'Recibiste este mensaje porque completaste una autoevaluación Premium en Aliv.iA. Este seguimiento es educativo y no sustituye una evaluación presencial.',
    },
  },
  6: {
    pt: {
      subject: 'Aliv.iA — Semana 6: compare seu momento com o início',
      preview: 'Revise seu histórico e considere uma nova avaliação do seu quadro.',
      heading: 'O que mudou desde a sua autoavaliação?',
      greeting: 'Olá',
      intro: 'Seis semanas depois, você pode revisar seus registros e comparar o momento atual com o início do acompanhamento.',
      body: 'Observe dor, atividades cotidianas e resposta aos exercícios. Se fizer sentido para o seu caso, realize uma nova autoavaliação para documentar o quadro atual. A comparação ajuda a organizar informações, mas não confirma alta nem substitui uma avaliação presencial.',
      highlightTitle: 'Continue com segurança',
      highlight: 'Se os sintomas persistirem, piorarem ou limitarem suas atividades, procure um fisioterapeuta ou médico. Não use a ausência de piora como único critério para aumentar a dose ou encerrar o acompanhamento.',
      cta: 'Abrir minha evolução',
      context: 'Você recebeu esta mensagem porque concluiu uma autoavaliação Premium no Aliv.iA. Este acompanhamento é educativo e não substitui avaliação presencial.',
    },
    en: {
      subject: 'Aliv.iA — Week 6: compare where you are with where you started',
      preview: 'Review your history and consider a new assessment of your current condition.',
      heading: 'What has changed since your self-assessment?',
      greeting: 'Hello',
      intro: 'Six weeks later, you can review your records and compare where you are now with the start of your follow-up.',
      body: 'Look at pain, daily activities and your response to exercise. If it makes sense for your situation, complete a new self-assessment to document your current condition. Comparison helps organize information, but does not confirm discharge or replace an in-person assessment.',
      highlightTitle: 'Continue safely',
      highlight: 'If symptoms persist, worsen or limit your activities, seek a physiotherapist or doctor. Do not use the absence of worsening as the only reason to increase the dose or end follow-up.',
      cta: 'Open my progress',
      context: 'You received this message because you completed a Premium self-assessment on Aliv.iA. This follow-up is educational and does not replace an in-person assessment.',
    },
    es: {
      subject: 'Aliv.iA — Semana 6: compara tu momento con el inicio',
      preview: 'Revisa tu historial y considera una nueva evaluación de tu situación.',
      heading: '¿Qué cambió desde tu autoevaluación?',
      greeting: 'Hola',
      intro: 'Seis semanas después, puedes revisar tus registros y comparar tu momento actual con el inicio del seguimiento.',
      body: 'Observa el dolor, las actividades cotidianas y la respuesta a los ejercicios. Si tiene sentido para tu caso, realiza una nueva autoevaluación para documentar tu situación actual. La comparación ayuda a organizar información, pero no confirma el alta ni sustituye una evaluación presencial.',
      highlightTitle: 'Continúa con seguridad',
      highlight: 'Si los síntomas persisten, empeoran o limitan tus actividades, busca un fisioterapeuta o médico. No uses la ausencia de empeoramiento como único criterio para aumentar la dosis o finalizar el seguimiento.',
      cta: 'Abrir mi evolución',
      context: 'Recibiste este mensaje porque completaste una autoevaluación Premium en Aliv.iA. Este seguimiento es educativo y no sustituye una evaluación presencial.',
    },
  },
}

export const normalizeFollowUpLanguage = (value: unknown): FollowUpLanguage => {
  const language = String(value ?? '').toLowerCase()
  if (language.startsWith('en')) return 'en'
  if (language.startsWith('es')) return 'es'
  return 'pt'
}

export const getFollowUpCopy = (week: FollowUpWeek, language: unknown): FollowUpCopy =>
  copy[week][normalizeFollowUpLanguage(language)]

export const followUpTemplateName = (week: unknown): string => {
  const value = Number(week)
  if (value !== 1 && value !== 2 && value !== 4 && value !== 6) {
    throw new Error('Invalid self-assessment follow-up week')
  }
  return `self-assessment-follow-up-week-${value}`
}

export const firstName = (value: unknown): string => {
  const name = String(value ?? '').trim().split(/\s+/)[0]
  return name.length <= 40 ? name : ''
}

const baseRegions: Record<string, Record<FollowUpLanguage, string>> = {
  head: { pt: 'cabeça', en: 'head', es: 'cabeza' },
  cervical: { pt: 'região cervical', en: 'neck', es: 'región cervical' },
  shoulder: { pt: 'ombro', en: 'shoulder', es: 'hombro' },
  chest: { pt: 'tórax', en: 'chest', es: 'tórax' },
  arm: { pt: 'braço', en: 'arm', es: 'brazo' },
  elbow: { pt: 'cotovelo', en: 'elbow', es: 'codo' },
  forearm: { pt: 'antebraço', en: 'forearm', es: 'antebrazo' },
  hand: { pt: 'mão', en: 'hand', es: 'mano' },
  abdomen: { pt: 'abdômen', en: 'abdomen', es: 'abdomen' },
  hip: { pt: 'quadril', en: 'hip', es: 'cadera' },
  thigh: { pt: 'coxa', en: 'thigh', es: 'muslo' },
  knee: { pt: 'joelho', en: 'knee', es: 'rodilla' },
  shin: { pt: 'canela', en: 'shin', es: 'espinilla' },
  ankle: { pt: 'tornozelo', en: 'ankle', es: 'tobillo' },
  foot: { pt: 'pé', en: 'foot', es: 'pie' },
  thoracic: { pt: 'região torácica', en: 'thoracic region', es: 'región torácica' },
  lower_back: { pt: 'região lombar', en: 'lower back', es: 'región lumbar' },
  sij: { pt: 'articulação sacroilíaca', en: 'sacroiliac joint', es: 'articulación sacroilíaca' },
  sacrum: { pt: 'sacro/cóccix', en: 'sacrum/coccyx', es: 'sacro/cóccix' },
}

const sideText: Record<FollowUpLanguage, Record<'left' | 'right', string>> = {
  pt: { left: 'esquerdo', right: 'direito' },
  en: { left: 'left', right: 'right' },
  es: { left: 'izquierdo', right: 'derecho' },
}

const femininePt = new Set(['cabeça', 'região cervical', 'região torácica', 'região lombar', 'articulação sacroilíaca', 'coxa', 'canela', 'mão'])
const feminineEs = new Set(['cabeza', 'región cervical', 'región torácica', 'región lumbar', 'articulación sacroilíaca', 'cadera', 'rodilla', 'espinilla', 'mano'])

export const formatPainRegions = (value: unknown, language: unknown): string => {
  const lang = normalizeFollowUpLanguage(language)
  if (!Array.isArray(value)) return ''
  const regions = value.slice(0, 8).flatMap((entry) => {
    if (typeof entry !== 'string' || entry.length > 80) return []
    // Metades posteriores da coluna trazem o lado no fim do id.
    const half = entry.match(/^(?:(cervical|thoracic)_post|(lower_back))_(left|right)$/)
    const side = half ? (half[3] as 'left' | 'right') : entry.startsWith('left_') ? 'left' : entry.startsWith('right_') ? 'right' : null
    const withoutSide = half ? (half[1] ?? half[2]) : entry.replace(/^(left|right)_/, '')
    const raw = withoutSide === 'lower_back' ? withoutSide : withoutSide.replace(/_(back|front|ant|post)$/, '')
    const base = baseRegions[raw]?.[lang]
    if (!base) return []
    if (!side || lang === 'en') return [side ? `${sideText[lang][side]} ${base}` : base]
    const sideWord = sideText[lang][side]
    const feminine = lang === 'pt' ? femininePt.has(base) : feminineEs.has(base)
    const localizedSide = feminine ? sideWord.replace(/o$/, 'a') : sideWord
    return [`${base} ${localizedSide}`]
  })
  const unique = [...new Set(regions)]
  if (unique.length <= 1) return unique[0] ?? ''
  const conjunction = lang === 'pt' ? 'e' : lang === 'es' ? 'y' : 'and'
  return `${unique.slice(0, -1).join(', ')} ${conjunction} ${unique[unique.length - 1]}`
}
