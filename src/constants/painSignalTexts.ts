// Textos fixos do semáforo do dia (check-in do paciente). Linguagem de leigo,
// sem alarmismo; a regra que escolhe o texto está em lib/painSignal.
import type { PainCheckin, DayGuidance } from "@/lib/painSignal";

type Lang = "pt" | "en" | "es";
type Copy = { title: string; body: string };
const lang = (l?: string): Lang => (l === "en" || l === "es" ? l : "pt");

const TEXTS: Record<Lang, Record<string, Copy>> = {
  pt: {
    severe: { title: "Hoje é dia de proteção e alívio", body: "Sua dor na região tratada está alta hoje ({pain}/10). Deixe os exercícios de fortalecimento e de impacto para outro dia e fique nos movimentos leves e nas posições de conforto." },
    jump: { title: "Hoje é dia de proteção e alívio", body: "Sua dor subiu bastante em relação aos últimos dias (de {from} para {pain}). Deixe os exercícios de fortalecimento e de impacto para outro dia e fique nos movimentos leves." },
    not_settling_red: { title: "Hoje é dia de proteção e alívio", body: "A dor subiu e não voltou ao nível de antes em 24 horas ({pain}/10). Hoje fique nos movimentos leves e nas posições de conforto." },
    not_settling_yellow: { title: "Dia de dose menor", body: "A dor subiu e ainda não voltou ao nível de antes. Faça os exercícios com uma série a menos ou menos carga, sem impacto." },
    reduce: { title: "Dia de dose menor", body: "Sua dor subiu (de {from} para {pain}). Faça os exercícios com uma série a menos ou menos carga, sem impacto, e pare antes de o desconforto aumentar." },
    hold: { title: "Mantenha, sem aumentar", body: "Sua dor subiu um pouco (de {from} para {pain}), dentro do esperado. Faça o planejado sem aumentar carga, repetições ou amplitude. Se amanhã não tiver voltado ao nível de antes, reduza." },
    hold_no_history: { title: "Mantenha, sem aumentar", body: "Sua dor na região da queixa está em {pain}/10 e ainda não há histórico recente para comparar. Mantenha a dose cautelosa do plano, sem aumentar carga, repetições ou amplitude. Se a dor aumentar ou não voltar ao nível de antes em 24 horas, reduza." },
    doms: { title: "Dor muscular de adaptação", body: "O que predomina hoje é a dor muscular do esforço recente, não a da região tratada. Pode manter os exercícios, com aquecimento mais longo e sem impacto forte." },
    systemic: { title: "Corpo mais sensível hoje", body: "Sono ruim com estresse ou cansaço altos deixam o corpo mais sensível à dor. Faça os exercícios com uma série a menos." },
    stable: { title: "Dia liberado", body: "Sua dor na região tratada está estável. Siga o que está planejado para hoje." },
    stable_first: { title: "Dia liberado", body: "Primeiro registro de check-in realizado. Siga o que está planejado para hoje." },
    stable_no_history: { title: "Dia liberado", body: "Sua dor na região tratada está em {pain}/10 e não há registros recentes para comparar. Siga o que está planejado para hoje." },
    soreness_move: { title: "Dia só de movimentação", body: "Sua dor muscular do esforço está alta hoje ({soreness}/10). Deixe os exercícios do plano para outro dia e fique em movimentos leves, como caminhada tranquila e mobilidade sem carga." },
    soreness_reduce: { title: "Mantenha, com menos séries", body: "Sua dor muscular do esforço está em {soreness}/10. Faça os exercícios planejados reduzindo o número total de séries, sem aumentar carga nem repetições." },
    sleep_rest: { title: "Dia de recuperação", body: "Seu sono foi muito ruim ({sleep}/10). Hoje descanse: deixe os exercícios do plano para outro dia e priorize a recuperação." },
    sleep_light: { title: "Apenas se movimente, de leve", body: "Seu sono ficou abaixo do ideal ({sleep}/10). Hoje fique só em movimentos leves, sem os exercícios de fortalecimento nem impacto." },
    reassure: { title: "", body: "Oscilações de dor acontecem e, sozinhas, não significam uma nova lesão." },
    urgent: { title: "", body: "Se surgirem dormência, fraqueza progressiva, febre ou perda de controle da bexiga ou do intestino, procure avaliação médica. Emergência: 192." },
    footer: { title: "", body: "Orientação geral a partir das suas respostas. Se o seu fisioterapeuta orientou diferente, vale a orientação dele." },
    footer_self: { title: "", body: "Orientação geral a partir das suas respostas; não substitui uma avaliação presencial com fisioterapeuta." },
    stable_resumed: { title: "Dia liberado", body: "Primeiro registro após uma pausa de mais de 21 dias; os registros anteriores não entram na comparação. Siga o que está planejado para hoje." },
    linked_red: { title: "Dor alta registrada hoje", body: "Sua dor na região tratada está em {pain}/10. Este registro fica disponível para o seu fisioterapeuta: avise-o antes da próxima sessão. A conduta é definida por ele." },
    label: { title: "Orientação de hoje", body: "" },
  },
  en: {
    severe: { title: "Today is for protection and relief", body: "Your pain in the treated area is high today ({pain}/10). Leave strengthening and impact exercises for another day and keep to gentle movement and comfortable positions." },
    jump: { title: "Today is for protection and relief", body: "Your pain rose a lot compared with the last few days (from {from} to {pain}). Leave strengthening and impact exercises for another day and keep to gentle movement." },
    not_settling_red: { title: "Today is for protection and relief", body: "The pain rose and did not return to its previous level within 24 hours ({pain}/10). Keep to gentle movement and comfortable positions today." },
    not_settling_yellow: { title: "A lighter day", body: "The pain rose and has not yet returned to its previous level. Do your exercises with one set fewer or less load, with no impact." },
    reduce: { title: "A lighter day", body: "Your pain rose (from {from} to {pain}). Do your exercises with one set fewer or less load, with no impact, and stop before the discomfort grows." },
    hold: { title: "Keep going, without adding", body: "Your pain rose a little (from {from} to {pain}), within what is expected. Do what is planned without adding load, repetitions or range. If it has not returned to its previous level by tomorrow, scale back." },
    hold_no_history: { title: "Keep going, without adding", body: "Pain in the affected area is {pain}/10 and there is not yet a recent history for comparison. Keep the cautious dose in your plan without adding load, repetitions or range. If pain increases or does not return to its previous level within 24 hours, scale back." },
    doms: { title: "Muscle soreness from adaptation", body: "What stands out today is muscle soreness from recent effort, not pain in the treated area. You can keep your exercises, with a longer warm-up and no hard impact." },
    systemic: { title: "A more sensitive day", body: "Poor sleep with high stress or tiredness makes the body more sensitive to pain. Do your exercises with one set fewer." },
    stable: { title: "Good to go", body: "Your pain in the treated area is stable. Follow what is planned for today." },
    stable_first: { title: "You're clear for today", body: "First check-in recorded. Follow what is planned for today." },
    stable_no_history: { title: "You're clear for today", body: "Pain in the treated area is {pain}/10 and there are no recent entries for comparison. Follow what is planned for today." },
    soreness_move: { title: "A movement-only day", body: "Your muscle soreness from effort is high today ({soreness}/10). Leave the plan's exercises for another day and keep to gentle movement, such as an easy walk and unloaded mobility." },
    soreness_reduce: { title: "Keep going, with fewer sets", body: "Your muscle soreness from effort is {soreness}/10. Do the planned exercises with fewer total sets, without adding load or repetitions." },
    sleep_rest: { title: "A recovery day", body: "Your sleep was very poor ({sleep}/10). Rest today: leave the plan's exercises for another day and prioritise recovery." },
    sleep_light: { title: "Just move, gently", body: "Your sleep was below ideal ({sleep}/10). Keep to gentle movement only today, with no strengthening or impact exercises." },
    reassure: { title: "", body: "Pain goes up and down and, on its own, does not mean a new injury." },
    urgent: { title: "", body: "If numbness, progressive weakness, fever or loss of bladder or bowel control appears, seek medical assessment. Emergency: call your local emergency number." },
    footer: { title: "", body: "General guidance based on your answers. If your physiotherapist advised otherwise, follow their guidance." },
    footer_self: { title: "", body: "General guidance based on your answers; it does not replace an in-person assessment with a physiotherapist." },
    stable_resumed: { title: "You're clear for today", body: "First check-in after a break of more than 21 days; earlier entries are not used for comparison. Follow what is planned for today." },
    linked_red: { title: "High pain recorded today", body: "Pain in the treated area is {pain}/10. This entry is available to your physiotherapist: tell them before your next session. They decide what to do." },
    label: { title: "Today's guidance", body: "" },
  },
  es: {
    severe: { title: "Hoy es día de protección y alivio", body: "Tu dolor en la zona tratada está alto hoy ({pain}/10). Deja los ejercicios de fortalecimiento y de impacto para otro día y quédate con movimientos suaves y posiciones cómodas." },
    jump: { title: "Hoy es día de protección y alivio", body: "Tu dolor subió bastante respecto a los últimos días (de {from} a {pain}). Deja los ejercicios de fortalecimiento y de impacto para otro día y quédate con movimientos suaves." },
    not_settling_red: { title: "Hoy es día de protección y alivio", body: "El dolor subió y no volvió al nivel anterior en 24 horas ({pain}/10). Hoy quédate con movimientos suaves y posiciones cómodas." },
    not_settling_yellow: { title: "Día de dosis menor", body: "El dolor subió y todavía no volvió al nivel anterior. Haz los ejercicios con una serie menos o menos carga, sin impacto." },
    reduce: { title: "Día de dosis menor", body: "Tu dolor subió (de {from} a {pain}). Haz los ejercicios con una serie menos o menos carga, sin impacto, y detente antes de que la molestia aumente." },
    hold: { title: "Mantén, sin aumentar", body: "Tu dolor subió un poco (de {from} a {pain}), dentro de lo esperado. Haz lo planificado sin aumentar carga, repeticiones ni amplitud. Si mañana no ha vuelto al nivel anterior, reduce." },
    hold_no_history: { title: "Mantén, sin aumentar", body: "Tu dolor en la zona de la queja está en {pain}/10 y todavía no hay un historial reciente para comparar. Mantén la dosis cautelosa del plan, sin aumentar carga, repeticiones ni amplitud. Si el dolor aumenta o no vuelve al nivel anterior en 24 horas, reduce." },
    doms: { title: "Dolor muscular de adaptación", body: "Lo que predomina hoy es el dolor muscular del esfuerzo reciente, no el de la zona tratada. Puedes mantener los ejercicios, con un calentamiento más largo y sin impacto fuerte." },
    systemic: { title: "Cuerpo más sensible hoy", body: "Dormir mal con estrés o cansancio altos vuelve el cuerpo más sensible al dolor. Haz los ejercicios con una serie menos." },
    stable: { title: "Día liberado", body: "Tu dolor en la zona tratada está estable. Sigue lo planificado para hoy." },
    stable_first: { title: "Día liberado", body: "Primer registro de check-in realizado. Sigue lo planificado para hoy." },
    stable_no_history: { title: "Día liberado", body: "Tu dolor en la zona tratada está en {pain}/10 y no hay registros recientes para comparar. Sigue lo planificado para hoy." },
    soreness_move: { title: "Día solo de movimiento", body: "Tu dolor muscular del esfuerzo está alto hoy ({soreness}/10). Deja los ejercicios del plan para otro día y quédate en movimientos suaves, como una caminata tranquila y movilidad sin carga." },
    soreness_reduce: { title: "Mantén, con menos series", body: "Tu dolor muscular del esfuerzo está en {soreness}/10. Haz los ejercicios planificados reduciendo el número total de series, sin aumentar carga ni repeticiones." },
    sleep_rest: { title: "Día de recuperación", body: "Tu sueño fue muy malo ({sleep}/10). Hoy descansa: deja los ejercicios del plan para otro día y prioriza la recuperación." },
    sleep_light: { title: "Solo muévete, suave", body: "Tu sueño estuvo por debajo de lo ideal ({sleep}/10). Hoy quédate solo en movimientos suaves, sin ejercicios de fortalecimiento ni impacto." },
    reassure: { title: "", body: "Las oscilaciones del dolor ocurren y, por sí solas, no significan una nueva lesión." },
    urgent: { title: "", body: "Si aparecen adormecimiento, debilidad progresiva, fiebre o pérdida de control de la vejiga o del intestino, busca evaluación médica. Emergencia: llama al número local de emergencias." },
    footer: { title: "", body: "Orientación general a partir de tus respuestas. Si tu fisioterapeuta indicó otra cosa, vale su indicación." },
    footer_self: { title: "", body: "Orientación general a partir de tus respuestas; no sustituye una evaluación presencial con un fisioterapeuta." },
    stable_resumed: { title: "Día liberado", body: "Primer registro tras una pausa de más de 21 días; los registros anteriores no entran en la comparación. Sigue lo planificado para hoy." },
    linked_red: { title: "Dolor alto registrado hoy", body: "Tu dolor en la zona tratada está en {pain}/10. Este registro queda disponible para tu fisioterapeuta: avísale antes de la próxima sesión. La conducta la define él." },
    label: { title: "Orientación de hoy", body: "" },
  },
};

export interface PainSignalCopy { label: string; title: string; body: string; reassure: string | null; urgent: string | null; footer: string; footerSelf: string }

export function painSignalCopy(signal: DayGuidance, checkin?: PainCheckin | null, language?: string, resumed = false): PainSignalCopy {
  const t = TEXTS[lang(language)];
  const key = signal.reason === "hold" && signal.baseline === null ? "hold_no_history"
    : signal.reason === "stable" && signal.first ? (signal.resumed || resumed ? "stable_resumed" : "stable_first")
    : signal.reason === "stable" && signal.baseline === null ? "stable_no_history"
    : signal.reason === "not_settling" ? (signal.level === "red" ? "not_settling_red" : "not_settling_yellow") : signal.reason;
  const from = signal.baseline === null ? "" : String(Math.round(signal.baseline));
  const fill = (s: string) => s.replace("{pain}", String(signal.pain)).replace("{from}", from)
    .replace("{soreness}", String(checkin?.soreness ?? "")).replace("{sleep}", String(checkin?.sleep ?? ""));
  const painDriven = !["stable", "doms", "systemic", "soreness_move", "soreness_reduce", "sleep_rest", "sleep_light"].includes(signal.reason);
  return {
    label: t.label.title,
    title: t[key].title,
    body: fill(t[key].body),
    reassure: painDriven ? t.reassure.body : null,
    urgent: signal.level === "red" ? t.urgent.body : null,
    footer: t.footer.body,
    footerSelf: t.footer_self.body,
  };
}

/** Paciente com fisioterapeuta: só o aviso de dor alta, sem conduta; a decisão é do profissional. */
export function linkedRedCopy(pain: number, language?: string): { title: string; body: string; urgent: string } {
  const t = TEXTS[lang(language)];
  return { title: t.linked_red.title, body: t.linked_red.body.replace("{pain}", String(pain)), urgent: t.urgent.body };
}

// Explicação factual do check-in pessoal: mostra o que cada resposta faz na
// regra, sem transformar contexto (como prontidão isolada) em decisão clínica.
export interface SelfCheckinExplanationCopy { title: string; items: string[] }

const EXPLANATION = {
  pt: {
    title: "O que pesou nesta leitura",
    missing: "não informada",
    noBaseline: "Dor da queixa: {pain}/10. Ainda não há média dos dias anteriores para comparar.",
    baseline: "Dor da queixa: {pain}/10, ante média recente de {baseline}/10 ({change}).",
    severe: " Como é 7 ou mais, esse valor determina proteção, mesmo com boas respostas nos demais itens.",
    soreness: "Dor muscular do esforço: {soreness}. Ela é interpretada separadamente da dor da queixa.",
    recovery: "Sono {sleep}, estresse {stress}, cansaço {fatigue} e sensação de recuperação {readiness}.",
    lowReadiness: " A recuperação baixa fica como contexto; sozinha, ela não muda o semáforo.",
    first: "Primeiro registro de check-in realizado. Dor da queixa: {pain}/10.",
    resumed: "Primeiro registro após uma pausa de mais de 21 dias; os anteriores não entram na comparação. Dor da queixa: {pain}/10.",
    change: "variação de {delta} {points}",
    noChange: "sem variação",
    point: "ponto",
    points: "pontos",
    sorenessDecides: " É ela que define a conduta de hoje.",
    sorenessAlso: " Ela também pede um dia mais leve, mas outro sinal mais cauteloso tem prioridade.",
    sleepDecides: " O sono é o que define a conduta de hoje.",
    sleepAlso: " O sono também pede um dia mais leve, mas outro sinal mais cauteloso tem prioridade.",
  },
  en: {
    title: "What informed this reading",
    missing: "not reported",
    noBaseline: "Pain in the affected area: {pain}/10. There is not yet an average from previous days for comparison.",
    baseline: "Pain in the affected area: {pain}/10, versus a recent average of {baseline}/10 ({change}).",
    severe: " Because it is 7 or higher, this value determines protection, even when the other answers are good.",
    soreness: "Muscle soreness from effort: {soreness}. It is interpreted separately from pain in the affected area.",
    recovery: "Sleep {sleep}, stress {stress}, tiredness {fatigue} and feeling of recovery {readiness}.",
    lowReadiness: " Low recovery is kept as context; on its own, it does not change the traffic light.",
    first: "First check-in recorded. Pain in the affected area: {pain}/10.",
    resumed: "First check-in after a break of more than 21 days; earlier entries are not used for comparison. Pain in the affected area: {pain}/10.",
    change: "change of {delta} {points}",
    noChange: "no change",
    point: "point",
    points: "points",
    sorenessDecides: " It is what sets today's guidance.",
    sorenessAlso: " It also calls for a lighter day, but a more cautious signal takes priority.",
    sleepDecides: " Sleep is what sets today's guidance.",
    sleepAlso: " Sleep also calls for a lighter day, but a more cautious signal takes priority.",
  },
  es: {
    title: "Qué pesó en esta lectura",
    missing: "no informada",
    noBaseline: "Dolor en la zona de la queja: {pain}/10. Todavía no hay una media de los días anteriores para comparar.",
    baseline: "Dolor en la zona de la queja: {pain}/10, frente a una media reciente de {baseline}/10 ({change}).",
    severe: " Al ser 7 o más, este valor determina protección, incluso con buenas respuestas en los demás ítems.",
    soreness: "Dolor muscular del esfuerzo: {soreness}. Se interpreta por separado del dolor de la zona de la queja.",
    recovery: "Sueño {sleep}, estrés {stress}, cansancio {fatigue} y sensación de recuperación {readiness}.",
    lowReadiness: " La recuperación baja queda como contexto; por sí sola, no cambia el semáforo.",
    first: "Primer registro de check-in realizado. Dolor en la zona de la queja: {pain}/10.",
    resumed: "Primer registro tras una pausa de más de 21 días; los anteriores no entran en la comparación. Dolor en la zona de la queja: {pain}/10.",
    change: "variación de {delta} {points}",
    noChange: "sin variación",
    point: "punto",
    points: "puntos",
    sorenessDecides: " Es lo que define la conducta de hoy.",
    sorenessAlso: " También pide un día más suave, pero otra señal más cautelosa tiene prioridad.",
    sleepDecides: " El sueño es lo que define la conducta de hoy.",
    sleepAlso: " El sueño también pide un día más suave, pero otra señal más cautelosa tiene prioridad.",
  },
} as const;

const numberText = (value: number, language: Lang) => String(value).replace(".", language === "en" ? "." : ",");

export function selfCheckinExplanationCopy(signal: DayGuidance, checkin: PainCheckin | null | undefined, language?: string, resumed = false): SelfCheckinExplanationCopy {
  const languageKey = lang(language);
  const t = EXPLANATION[languageKey];
  const score = (value: number | null | undefined) => typeof value === "number" ? `${numberText(value, languageKey)}/10` : t.missing;
  const fill = (text: string) => text
    .replace("{pain}", numberText(signal.pain, languageKey))
    .replace("{baseline}", signal.baseline === null ? "" : numberText(signal.baseline, languageKey))
    .replace("{soreness}", score(checkin?.soreness))
    .replace("{sleep}", score(checkin?.sleep))
    .replace("{stress}", score(checkin?.stress))
    .replace("{fatigue}", score(checkin?.fatigue))
    .replace("{readiness}", score(checkin?.readiness));
  const change = signal.delta === null || signal.delta === 0 ? t.noChange
    : t.change.replace("{delta}", `${signal.delta > 0 ? "+" : ""}${numberText(signal.delta, languageKey)}`).replace("{points}", Math.abs(signal.delta) === 1 ? t.point : t.points);
  const sorenessDecision = signal.reason === "soreness_move" || signal.reason === "soreness_reduce" ? t.sorenessDecides : signal.sorenessConduct ? t.sorenessAlso : "";
  const sleepDecision = signal.reason === "sleep_rest" || signal.reason === "sleep_light" ? t.sleepDecides : signal.sleepConduct ? t.sleepAlso : "";
  const lowReadiness = typeof checkin?.readiness === "number" && checkin.readiness <= 4;
  return {
    title: t.title,
    items: [
      fill((signal.first ? (signal.resumed || resumed ? t.resumed : t.first) : signal.baseline === null ? t.noBaseline : t.baseline).replace("{change}", change)) + (signal.reason === "severe" ? t.severe : ""),
      fill(t.soreness) + sorenessDecision,
      fill(t.recovery) + sleepDecision + (lowReadiness ? t.lowReadiness : ""),
    ],
  };
}

// Convite à avaliação presencial quando a dor alta não cede (regra: painPersistence).
export interface SeekCareCopy { title: string; body: string; cta: string; interimTitle: string }
const SEEK: Record<Lang, { title: string; self: string; linked: string; cta: string; interimTitle: string }> = {
  pt: {
    title: "Hora de uma avaliação presencial",
    self: "Sua dor ficou em 7 ou mais em {days} dos últimos 7 dias e ainda não começou a cair, mesmo com os dias de proteção e alívio. Nesse ponto a orientação à distância chega ao limite: procure um fisioterapeuta para ser avaliado pessoalmente.",
    linked: "Sua dor ficou em 7 ou mais em {days} dos últimos 7 dias e ainda não começou a cair. Avise seu fisioterapeuta antes da próxima sessão para que ele reveja o plano com você.",
    cta: "Encontrar um fisioterapeuta",
    interimTitle: "Enquanto aguarda a avaliação: proteção e alívio",
  },
  en: {
    title: "Time for an in-person assessment",
    self: "Your pain was 7 or higher on {days} of the last 7 days and has not started to come down, even with the protection and relief days. At this point remote guidance reaches its limit: see a physiotherapist for an in-person assessment.",
    linked: "Your pain was 7 or higher on {days} of the last 7 days and has not started to come down. Tell your physiotherapist before your next session so the plan can be reviewed with you.",
    cta: "Find a physiotherapist",
    interimTitle: "While waiting for the assessment: protection and relief",
  },
  es: {
    title: "Momento de una evaluación presencial",
    self: "Tu dolor estuvo en 7 o más en {days} de los últimos 7 días y todavía no empezó a bajar, incluso con los días de protección y alivio. En este punto la orientación a distancia llega a su límite: busca un fisioterapeuta para una evaluación presencial.",
    linked: "Tu dolor estuvo en 7 o más en {days} de los últimos 7 días y todavía no empezó a bajar. Avisa a tu fisioterapeuta antes de la próxima sesión para revisar el plan contigo.",
    cta: "Encontrar un fisioterapeuta",
    interimTitle: "Mientras esperas la evaluación: protección y alivio",
  },
};
export function seekCareCopy(severeDays: number, self: boolean, language?: string): SeekCareCopy {
  const t = SEEK[lang(language)];
  return { title: t.title, body: (self ? t.self : t.linked).replace("{days}", String(severeDays)), cta: t.cta, interimTitle: t.interimTitle };
}
