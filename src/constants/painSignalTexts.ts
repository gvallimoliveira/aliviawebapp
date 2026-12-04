// Textos fixos do semáforo do dia (check-in do paciente). Linguagem de leigo,
// sem alarmismo; a regra que escolhe o texto está em lib/painSignal.
import type { PainSignal } from "@/lib/painSignal";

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
    doms: { title: "Dor muscular de adaptação", body: "O que predomina hoje é a dor muscular do esforço recente, não a da região tratada. Pode manter os exercícios, com aquecimento mais longo e sem impacto forte." },
    systemic: { title: "Corpo mais sensível hoje", body: "Sono ruim com estresse ou cansaço altos deixam o corpo mais sensível à dor. Faça os exercícios com uma série a menos." },
    stable: { title: "Dia liberado", body: "Sua dor na região tratada está estável. Siga o que está planejado para hoje." },
    reassure: { title: "", body: "Oscilações de dor acontecem e, sozinhas, não significam uma nova lesão." },
    urgent: { title: "", body: "Se surgirem dormência, fraqueza progressiva, febre ou perda de controle da bexiga ou do intestino, procure avaliação médica. Emergência: 192." },
    footer: { title: "", body: "Orientação geral a partir das suas respostas. Se o seu fisioterapeuta orientou diferente, vale a orientação dele." },
    footer_self: { title: "", body: "Orientação geral a partir das suas respostas; não substitui uma avaliação presencial com fisioterapeuta." },
    label: { title: "Orientação de hoje", body: "" },
  },
  en: {
    severe: { title: "Today is for protection and relief", body: "Your pain in the treated area is high today ({pain}/10). Leave strengthening and impact exercises for another day and keep to gentle movement and comfortable positions." },
    jump: { title: "Today is for protection and relief", body: "Your pain rose a lot compared with the last few days (from {from} to {pain}). Leave strengthening and impact exercises for another day and keep to gentle movement." },
    not_settling_red: { title: "Today is for protection and relief", body: "The pain rose and did not return to its previous level within 24 hours ({pain}/10). Keep to gentle movement and comfortable positions today." },
    not_settling_yellow: { title: "A lighter day", body: "The pain rose and has not yet returned to its previous level. Do your exercises with one set fewer or less load, with no impact." },
    reduce: { title: "A lighter day", body: "Your pain rose (from {from} to {pain}). Do your exercises with one set fewer or less load, with no impact, and stop before the discomfort grows." },
    hold: { title: "Keep going, without adding", body: "Your pain rose a little (from {from} to {pain}), within what is expected. Do what is planned without adding load, repetitions or range. If it has not returned to its previous level by tomorrow, scale back." },
    doms: { title: "Muscle soreness from adaptation", body: "What stands out today is muscle soreness from recent effort, not pain in the treated area. You can keep your exercises, with a longer warm-up and no hard impact." },
    systemic: { title: "A more sensitive day", body: "Poor sleep with high stress or tiredness makes the body more sensitive to pain. Do your exercises with one set fewer." },
    stable: { title: "Good to go", body: "Your pain in the treated area is stable. Follow what is planned for today." },
    reassure: { title: "", body: "Pain goes up and down and, on its own, does not mean a new injury." },
    urgent: { title: "", body: "If numbness, progressive weakness, fever or loss of bladder or bowel control appears, seek medical assessment. Emergency: call your local emergency number." },
    footer: { title: "", body: "General guidance based on your answers. If your physiotherapist advised otherwise, follow their guidance." },
    footer_self: { title: "", body: "General guidance based on your answers; it does not replace an in-person assessment with a physiotherapist." },
    label: { title: "Today's guidance", body: "" },
  },
  es: {
    severe: { title: "Hoy es día de protección y alivio", body: "Tu dolor en la zona tratada está alto hoy ({pain}/10). Deja los ejercicios de fortalecimiento y de impacto para otro día y quédate con movimientos suaves y posiciones cómodas." },
    jump: { title: "Hoy es día de protección y alivio", body: "Tu dolor subió bastante respecto a los últimos días (de {from} a {pain}). Deja los ejercicios de fortalecimiento y de impacto para otro día y quédate con movimientos suaves." },
    not_settling_red: { title: "Hoy es día de protección y alivio", body: "El dolor subió y no volvió al nivel anterior en 24 horas ({pain}/10). Hoy quédate con movimientos suaves y posiciones cómodas." },
    not_settling_yellow: { title: "Día de dosis menor", body: "El dolor subió y todavía no volvió al nivel anterior. Haz los ejercicios con una serie menos o menos carga, sin impacto." },
    reduce: { title: "Día de dosis menor", body: "Tu dolor subió (de {from} a {pain}). Haz los ejercicios con una serie menos o menos carga, sin impacto, y detente antes de que la molestia aumente." },
    hold: { title: "Mantén, sin aumentar", body: "Tu dolor subió un poco (de {from} a {pain}), dentro de lo esperado. Haz lo planificado sin aumentar carga, repeticiones ni amplitud. Si mañana no ha vuelto al nivel anterior, reduce." },
    doms: { title: "Dolor muscular de adaptación", body: "Lo que predomina hoy es el dolor muscular del esfuerzo reciente, no el de la zona tratada. Puedes mantener los ejercicios, con un calentamiento más largo y sin impacto fuerte." },
    systemic: { title: "Cuerpo más sensible hoy", body: "Dormir mal con estrés o cansancio altos vuelve el cuerpo más sensible al dolor. Haz los ejercicios con una serie menos." },
    stable: { title: "Día liberado", body: "Tu dolor en la zona tratada está estable. Sigue lo planificado para hoy." },
    reassure: { title: "", body: "Las oscilaciones del dolor ocurren y, por sí solas, no significan una nueva lesión." },
    urgent: { title: "", body: "Si aparecen adormecimiento, debilidad progresiva, fiebre o pérdida de control de la vejiga o del intestino, busca evaluación médica. Emergencia: llama al número local de emergencias." },
    footer: { title: "", body: "Orientación general a partir de tus respuestas. Si tu fisioterapeuta indicó otra cosa, vale su indicación." },
    footer_self: { title: "", body: "Orientación general a partir de tus respuestas; no sustituye una evaluación presencial con un fisioterapeuta." },
    label: { title: "Orientación de hoy", body: "" },
  },
};

export interface PainSignalCopy { label: string; title: string; body: string; reassure: string | null; urgent: string | null; footer: string; footerSelf: string }

export function painSignalCopy(signal: PainSignal, language?: string): PainSignalCopy {
  const t = TEXTS[lang(language)];
  const key = signal.reason === "not_settling" ? (signal.level === "red" ? "not_settling_red" : "not_settling_yellow") : signal.reason;
  const from = signal.baseline === null ? "" : String(Math.round(signal.baseline));
  const fill = (s: string) => s.replace("{pain}", String(signal.pain)).replace("{from}", from);
  return {
    label: t.label.title,
    title: t[key].title,
    body: fill(t[key].body),
    reassure: signal.level === "green" || signal.reason === "doms" || signal.reason === "systemic" ? null : t.reassure.body,
    urgent: signal.level === "red" ? t.urgent.body : null,
    footer: t.footer.body,
    footerSelf: t.footer_self.body,
  };
}

// Convite à avaliação presencial quando a dor alta não cede (regra: painPersistence).
export interface SeekCareCopy { title: string; body: string; cta: string }
const SEEK: Record<Lang, { title: string; self: string; linked: string; cta: string }> = {
  pt: {
    title: "Hora de uma avaliação presencial",
    self: "Sua dor ficou em 7 ou mais em {days} dos últimos 7 dias e ainda não começou a cair, mesmo com os dias de proteção e alívio. Nesse ponto a orientação à distância chega ao limite: procure um fisioterapeuta para ser avaliado pessoalmente.",
    linked: "Sua dor ficou em 7 ou mais em {days} dos últimos 7 dias e ainda não começou a cair. Avise seu fisioterapeuta antes da próxima sessão para que ele reveja o plano com você.",
    cta: "Encontrar um fisioterapeuta",
  },
  en: {
    title: "Time for an in-person assessment",
    self: "Your pain was 7 or higher on {days} of the last 7 days and has not started to come down, even with the protection and relief days. At this point remote guidance reaches its limit: see a physiotherapist for an in-person assessment.",
    linked: "Your pain was 7 or higher on {days} of the last 7 days and has not started to come down. Tell your physiotherapist before your next session so the plan can be reviewed with you.",
    cta: "Find a physiotherapist",
  },
  es: {
    title: "Momento de una evaluación presencial",
    self: "Tu dolor estuvo en 7 o más en {days} de los últimos 7 días y todavía no empezó a bajar, incluso con los días de protección y alivio. En este punto la orientación a distancia llega a su límite: busca un fisioterapeuta para una evaluación presencial.",
    linked: "Tu dolor estuvo en 7 o más en {days} de los últimos 7 días y todavía no empezó a bajar. Avisa a tu fisioterapeuta antes de la próxima sesión para revisar el plan contigo.",
    cta: "Encontrar un fisioterapeuta",
  },
};
export function seekCareCopy(severeDays: number, self: boolean, language?: string): SeekCareCopy {
  const t = SEEK[lang(language)];
  return { title: t.title, body: (self ? t.self : t.linked).replace("{days}", String(severeDays)), cta: t.cta };
}
