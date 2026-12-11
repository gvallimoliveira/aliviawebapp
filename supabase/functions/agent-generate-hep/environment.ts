// Where the patient trains. Pure rules, so the screen choice, the prompt, the
// cache key and the final item filter cannot drift apart.

export type HepEnvironment = "home" | "gym" | "hybrid";
export type RequestedEnvironment = HepEnvironment | "auto";

export const HEP_ENVIRONMENTS: HepEnvironment[] = ["home", "gym", "hybrid"];

export const ENVIRONMENT_PT: Record<HepEnvironment, string> = {
  home: "Casa",
  gym: "Academia",
  hybrid: "Casa ou academia (pesos livres)",
};

const plain = (v: unknown) =>
  String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Anything that is not one of the three fixed choices means "decide for me". */
export function requestedEnvironment(value: unknown): RequestedEnvironment {
  const v = String(value ?? "");
  return (HEP_ENVIRONMENTS as string[]).includes(v) ? (v as HepEnvironment) : "auto";
}

/** The self-assessment answer about gym access; null when it was never asked. */
export function gymAccessFromAnamnesis(anamnesis: unknown): "gym" | "home" | null {
  const raw = (anamnesis as { hasGymAccess?: unknown } | null | undefined)?.hasGymAccess;
  const values = (Array.isArray(raw) ? raw : [raw]).map(plain).filter(Boolean);
  if (values.some((v) => /(^|[._\s])yes$/.test(v) || v === "sim")) return "gym";
  if (values.some((v) => /(^|[._\s])no$/.test(v) || v === "nao")) return "home";
  return null;
}

// Machines, barbells, cables and fixed bars: not available outside a gym.
const GYM_ONLY = /\b(smith|leg press|cadeira (abdutora|adutora|extensora|flexora)|mesa flexora|banco (romano|declinado)|pulley|polia|cabo|corda|scott|supino|barra|deadlift)\b/;

export function isGymOnlyExercise(exercise: { name_pt?: unknown; name?: unknown }): boolean {
  return GYM_ONLY.test(plain(exercise?.name_pt ?? exercise?.name));
}

/** Home and hybrid never get a gym-only exercise; the gym gets the whole catalog. */
export function allowedInEnvironment<T extends { name_pt?: unknown; name?: unknown }>(
  exercises: T[], environment: RequestedEnvironment,
): T[] {
  if (environment === "home" || environment === "hybrid") {
    return exercises.filter((e) => !isGymOnlyExercise(e));
  }
  return exercises;
}

/**
 * The professional's choice wins; otherwise what the model read in the
 * conversation, then the patient's own answer, then home (always executable).
 */
export function effectiveEnvironment(
  requested: RequestedEnvironment, modelChoice: unknown, anamnesis: unknown,
): HepEnvironment {
  if (requested !== "auto") return requested;
  const fromModel = requestedEnvironment(modelChoice);
  if (fromModel !== "auto") return fromModel;
  return gymAccessFromAnamnesis(anamnesis) ?? "home";
}

const RULES: Record<HepEnvironment, string> = {
  home: `AMBIENTE: CASA. O paciente treina em casa, sem aparelhos. Use peso corporal, elásticos, toalha, parede, cadeira e degrau. NÃO selecione exercícios que dependam de máquina, barra, Smith, polia ou banco de academia. Exercício com halter, kettlebell ou anilha só entra se a observação indicar um substituto doméstico (mochila com peso, garrafa, galão). Progrida por alavanca, apoio unilateral, cadência lenta, isometria longa e elástico mais forte, não por máquina.`,
  gym: `AMBIENTE: ACADEMIA. O paciente tem acesso a máquinas, barras, halteres, polias e Smith. Quando o nível, a irritabilidade e a segurança permitirem, o estímulo principal deve usar carga externa progressiva com esses equipamentos (ex.: leg press, cadeiras, Smith, barra, halteres), porque só peso corporal subdosa quem já treina. Aquecimento e mobilidade podem ser sem equipamento. Academia não obriga máquina: em dor alta ou fase aguda, mantenha o que o caso tolera.`,
  hybrid: `AMBIENTE: CASA OU ACADEMIA (PESOS LIVRES). O programa precisa ser executável nos dois lugares: peso corporal, elásticos, halteres, kettlebell e anilha. NÃO selecione exercícios que dependam de máquina, barra, Smith, polia ou banco de academia.`,
};

/** The environment paragraph for the prompt. */
export function environmentInstruction(requested: RequestedEnvironment, anamnesis: unknown): string {
  if (requested !== "auto") {
    return `O PROFISSIONAL FIXOU O AMBIENTE: "${requested}". Responda "environment": "${requested}".\n${RULES[requested]}`;
  }
  const declared = gymAccessFromAnamnesis(anamnesis);
  const base = declared === "gym"
    ? "Na avaliação, o paciente declarou TER acesso à academia: use \"gym\", salvo decisão diferente do fisioterapeuta na conversa."
    : declared === "home"
      ? "Na avaliação, o paciente declarou NÃO ter acesso à academia: use \"home\", salvo decisão diferente do fisioterapeuta na conversa."
      : "A avaliação não registra acesso à academia: use \"home\", salvo se a conversa disser claramente que o paciente treina em academia ou tem pesos livres.";
  return `O AMBIENTE NÃO FOI FIXADO PELO PROFISSIONAL. Decida entre "home", "gym" e "hybrid" nesta ordem: (1) decisão explícita do fisioterapeuta na conversa recente (ex.: "ele faz musculação", "prescreva com máquinas", "só em casa"); (2) resposta do paciente na avaliação; (3) na dúvida, "home". Uma negação ("não faz academia") vale como casa. ${base}
Depois de decidir, siga a regra do ambiente escolhido e devolva-o em "environment":
- home → ${RULES.home}
- gym → ${RULES.gym}
- hybrid → ${RULES.hybrid}`;
}
