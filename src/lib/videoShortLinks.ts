import { supabase } from "@/integrations/supabase/client";
import type { PatientVideoLink } from "./exerciseVideoLinks";

/** Endereço público do redirecionamento; o mesmo vai no link clicável e no QR. */
export const VIDEO_SHORT_ORIGIN = "https://aliviawebapp.com.br";
export const videoShortUrl = (slug: string) => `${VIDEO_SHORT_ORIGIN}/v/${slug}`;

export const videoDestination = (kind: string, target: string): string | null => {
  if (kind === "search" && target) return `https://www.youtube.com/results?search_query=${encodeURIComponent(target)}`;
  if (kind === "direct" && /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be|vimeo\.com)\/[^\s]+$/i.test(target)) return target;
  return null;
};

/**
 * Troca cada destino pelo endereço curto próprio. Quando o registro falha
 * (sem conexão, sem sessão), devolve o destino original: o relatório nunca
 * fica sem link, e link e QR continuam iguais porque saem do mesmo valor.
 */
export async function shortenVideoLinks(links: (PatientVideoLink | null)[]): Promise<(string | null)[]> {
  const wanted = links.map((l) => (l ? { kind: l.kind, target: l.target } : null));
  const items = wanted.filter(Boolean);
  if (!items.length) return links.map(() => null);
  let slugs: unknown[] = [];
  try {
    const { data, error } = await (supabase as any).rpc("register_video_links", { _items: items });
    if (!error && Array.isArray(data)) slugs = data;
  } catch {
    /* mantém o destino original */
  }
  let i = 0;
  return links.map((l) => {
    if (!l) return null;
    const slug = slugs[i++];
    return typeof slug === "string" && /^[0-9a-f]{7,14}$/.test(slug) ? videoShortUrl(slug) : l.url;
  });
}
