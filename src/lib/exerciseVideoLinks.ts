// Links de demonstração em vídeo de um exercício do plano de tratamento.
// Uma única regra para a tela e o PDF, para o relatório nunca prometer um
// vídeo que só existe na tela. São buscas no YouTube (ou um endereço direto
// quando o plano traz um), não uma videoteca própria.

export interface ExerciseVideoSource {
  name?: string | null;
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

export function exerciseVideoLinks(exercise: ExerciseVideoSource | null | undefined): ExerciseVideoLink[] {
  if (!exercise) return [];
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
