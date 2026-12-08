import { CalendarClock, ClipboardCheck, Dumbbell, Milestone } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

type L = { pt: string; en: string; es: string };
type Audience = "professional" | "clinic" | "patient";

const COPY: Record<Audience, { eyebrow: L; title: L; body: L }> = {
  professional: {
    eyebrow: { pt: "03 · Entre as consultas", en: "03 · Between visits", es: "03 · Entre consultas" },
    title: { pt: "O acompanhamento não acaba na consulta.", en: "Care does not end when the visit does.", es: "El seguimiento no termina en la consulta." },
    body: {
      pt: "Seu paciente sai da consulta com um painel ligado a você: exercícios pelo link, a avaliação que você liberou, a fase do tratamento e o pedido de horário. Você chega à próxima sessão com o que ele fez e respondeu.",
      en: "Your patient leaves the visit with a panel linked to you: exercises by link, the assessment you released, the treatment phase and the appointment request. You start the next session with what they did and answered.",
      es: "Tu paciente sale de la consulta con un panel vinculado a ti: ejercicios por enlace, la evaluación que liberaste, la fase del tratamiento y la solicitud de horario. Llegas a la próxima sesión con lo que hizo y respondió.",
    },
  },
  clinic: {
    eyebrow: { pt: "Entre as sessões", en: "Between sessions", es: "Entre sesiones" },
    title: { pt: "O mesmo acompanhamento entre as sessões para toda a equipe.", en: "The same follow-up between sessions for the whole team.", es: "El mismo seguimiento entre sesiones para todo el equipo." },
    body: {
      pt: "Cada paciente recebe um painel ligado à clínica: exercícios pelo link, a avaliação liberada por quem atendeu, a fase do tratamento e o pedido de horário, que a recepção aprova na Agenda. A equipe usa sem assinatura individual.",
      en: "Each patient gets a panel linked to the clinic: exercises by link, the assessment released by whoever treated them, the treatment phase and the appointment request, which the front desk approves in the schedule. The team uses it without individual subscriptions.",
      es: "Cada paciente recibe un panel vinculado a la clínica: ejercicios por enlace, la evaluación liberada por quien lo atendió, la fase del tratamiento y la solicitud de horario, que la recepción aprueba en la Agenda. El equipo lo usa sin suscripción individual.",
    },
  },
  patient: {
    eyebrow: { pt: "Já tem fisioterapeuta?", en: "Already have a physiotherapist?", es: "¿Ya tienes fisioterapeuta?" },
    title: { pt: "Você não fica sozinho entre uma sessão e outra.", en: "You are not on your own between one session and the next.", es: "No te quedas solo entre una sesión y otra." },
    body: {
      pt: "Se o seu fisioterapeuta ou a sua clínica usa o Aliv.iA, você recebe um painel ligado a ele: os exercícios do dia, a avaliação que ele liberou, a fase do seu tratamento e o pedido de horário.",
      en: "If your physiotherapist or clinic uses Aliv.iA, you get a panel linked to them: the exercises of the day, the assessment they released, your treatment phase and the appointment request.",
      es: "Si tu fisioterapeuta o tu clínica usa Aliv.iA, recibes un panel vinculado a él: los ejercicios del día, la evaluación que liberó, la fase de tu tratamiento y la solicitud de horario.",
    },
  },
};

const POINTS: { icon: typeof Dumbbell; label: L }[] = [
  { icon: Dumbbell, label: { pt: "Exercícios pelo link", en: "Exercises by link", es: "Ejercicios por enlace" } },
  { icon: ClipboardCheck, label: { pt: "Avaliação liberada", en: "Released assessment", es: "Evaluación liberada" } },
  { icon: Milestone, label: { pt: "Fase do tratamento", en: "Treatment phase", es: "Fase del tratamiento" } },
  { icon: CalendarClock, label: { pt: "Pedido de horário", en: "Appointment request", es: "Solicitud de horario" } },
];

/** Plain text of the block in Portuguese, reused by the static page snapshots. */
export const betweenSessionsText = (audience: Audience) =>
  [COPY[audience].eyebrow.pt, COPY[audience].title.pt, COPY[audience].body.pt, ...POINTS.map((p) => p.label.pt)].join("\n");

/**
 * "Between sessions" positioning block shared by the professional, clinic and patient landings.
 * `bare` drops the outer section so it can sit inside an existing section's grid.
 */
const BetweenSessionsBlock = ({ audience, bare = false }: { audience: Audience; bare?: boolean }) => {
  const { language } = useLanguage();
  const tx = (s: L) => (language === "en" ? s.en : language === "es" ? s.es : s.pt);
  const copy = COPY[audience];

  const card = (
    <div className="rounded-2xl border border-primary/30 bg-primary/[0.04] p-6 md:p-8" data-testid={`between-sessions-${audience}`}>
      <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-primary">{tx(copy.eyebrow)}</p>
      <h3 className="mb-3 text-2xl font-bold leading-tight text-foreground md:text-3xl">{tx(copy.title)}</h3>
      <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground md:text-base">{tx(copy.body)}</p>
      <ul className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
        {POINTS.map((p) => (
          <li key={p.label.pt} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium text-foreground md:text-sm">
            <p.icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">{tx(p.label)}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  if (bare) return card;
  return (
    <section className="px-4 py-12 md:py-16">
      <div className="mx-auto max-w-5xl">{card}</div>
    </section>
  );
};

export default BetweenSessionsBlock;
