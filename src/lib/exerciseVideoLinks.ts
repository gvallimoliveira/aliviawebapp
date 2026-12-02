// Links de demonstração em vídeo de um exercício do plano de tratamento.
// Uma única regra para a tela e o PDF, para o relatório nunca prometer um
// vídeo que só existe na tela. São buscas no YouTube (ou um endereço direto
// quando o plano traz um), não uma videoteca própria.

export interface ExerciseVideoSource {
  name?: string | null;
  category?: string | null;
  videoUrl?: string | null;
  videoUrls?: string[] | null;
  searchQuery?: string | null;
  searchQueryPro?: string | null;
  searchQueryShorts?: string | null;
}

export type ExerciseVideoLink = { kind: "direct" | "pro" | "shorts" | "search"; url: string };

const clean = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const searchUrl = (query: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
const isWebUrl = (v: string) => /^https:\/\/[^\s]+$/i.test(v);

const plain = (v: unknown) => clean(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Itens que são conduta ou dosagem (retorno à corrida, caminhada progressiva,
// educação, manejo de carga), não um movimento: não existe vídeo que mostre
// aquele protocolo, e uma busca devolveria conteúdo que contradiz o texto.
const GUIDANCE_CATEGORIES = new Set(["guidance", "education", "orientation", "orientacao", "educacao"]);
const GUIDANCE_NAME = [
  /\bprotocolo?s?\b/,
  /\bintervalad[oa]s?\b/,
  /\btrot(e|ar)\b/,
  /\b(retorno|regreso|vuelta) (gradual |progressivo |progresivo )?(a|ao|aos|as|al) /,
  /\breturn[- ]to[- ](run|running|sport|sports|play|activity)\b/,
  /\b(corrida|caminhada|caminata|carrera) (leve|suave|continua|progressiva|progresiva|intervalada|no plano|en plano|em esteira|na esteira|ao ar livre)\b/,
  /\bprogress(ao|ion) d[aeo]l? (corrida|caminhada|caminata|carrera|carga|treino|volume)\b/,
  /\b(walk|run|jog)[- /](run|walk|jog)\b/,
  /\binterval (walk|run|jog)/,
  /\bgraded (walking|running|exposure|activity)\b/,
  /\b(orientac|educac|education)/,
  /\b(manejo|gestao|gestion|gerenciamento|controle) d[ae] carga\b/,
  /\bload management\b/,
  /\bhigiene d[oe]l? sono\b|\bsleep hygiene\b/,
];

export function isGuidanceItem(exercise: ExerciseVideoSource | null | undefined): boolean {
  if (!exercise) return false;
  if (GUIDANCE_CATEGORIES.has(plain(exercise.category))) return true;
  const name = plain(exercise.name);
  return !!name && GUIDANCE_NAME.some((re) => re.test(name));
}

export function exerciseVideoLinks(exercise: ExerciseVideoSource | null | undefined): ExerciseVideoLink[] {
  if (!exercise || isGuidanceItem(exercise)) return [];
  const base = clean(exercise.searchQuery);
  const pro = clean(exercise.searchQueryPro) || (base ? `${base} physiotutors` : "");
  const shorts = clean(exercise.searchQueryShorts) || (base ? `${base} shorts` : "");
  const links: ExerciseVideoLink[] = [];
  if (pro) links.push({ kind: "pro", url: searchUrl(pro) });
  if (shorts) links.push({ kind: "shorts", url: searchUrl(shorts) });
  if (links.length) return links;

  const direct = [...(Array.isArray(exercise.videoUrls) ? exercise.videoUrls : []), exercise.videoUrl]
    .map(clean)
    .filter(isWebUrl);
  if (direct.length) return [...new Set(direct)].map((url) => ({ kind: "direct" as const, url }));

  // Plano antigo ou sem termo de busca: procura pelo próprio nome do exercício.
  const name = clean(exercise.name);
  return name ? [{ kind: "search", url: searchUrl(name) }] : [];
}

/** O link único usado onde só cabe um (PDF). */
export function primaryExerciseVideoLink(exercise: ExerciseVideoSource | null | undefined): string | null {
  return exerciseVideoLinks(exercise)[0]?.url ?? null;
}

// ── Fluxo do paciente (autoavaliação) ──────────────────────────────────────
// Um único destino por exercício: endereço direto curado > busca no YouTube no
// idioma do paciente, sem nome de canal > nada. O fluxo do profissional segue
// com exerciseVideoLinks acima.
export type PatientVideoLink = { kind: "direct" | "search"; url: string; /** endereço direto ou texto da busca */ target: string };

const SEARCH_SUFFIX: Record<string, string> = { pt: "exercício fisioterapia", es: "ejercicio fisioterapia", en: "physiotherapy exercise" };
const stripChannels = (v: string) => clean(v.replace(/physio\s*tutors?/gi, " ").replace(/\bshorts\b/gi, " "));

export function patientExerciseVideoLink(exercise: ExerciseVideoSource | null | undefined, language = "pt"): PatientVideoLink | null {
  if (!exercise || isGuidanceItem(exercise)) return null;
  const direct = [...(Array.isArray(exercise.videoUrls) ? exercise.videoUrls : []), exercise.videoUrl].map(clean).find(isWebUrl);
  if (direct) return { kind: "direct", url: direct, target: direct };
  const suffix = SEARCH_SUFFIX[language] || SEARCH_SUFFIX.pt;
  const name = stripChannels(clean(exercise.name));
  // Plano sem nome utilizável: aproveita o termo de busca gravado, sem o canal.
  const fallback = stripChannels(clean(exercise.searchQueryShorts) || clean(exercise.searchQuery) || clean(exercise.searchQueryPro));
  const base = name || fallback;
  if (!base) return null;
  const query = name ? `${name} ${suffix}` : base;
  return { kind: "search", url: searchUrl(query), target: query };
}
