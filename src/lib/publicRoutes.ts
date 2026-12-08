/**
 * Which addresses search engines may index. Mirrors seo/page-snapshots.json
 * (a test keeps both in step); everything else is app-internal or unknown.
 */
export const SITE_URL = "https://aliviawebapp.com.br";

export const INDEXABLE_PATHS = [
  "/", "/profissionais", "/clinica", "/para-pacientes", "/academico", "/blog", "/inclinometro",
  "/suporte", "/clinica/suporte", "/academico/suporte", "/privacidade", "/termos",
] as const;

/** Demonstrations, Studio entry pages, professional signup and the link hub: followable, but not search results. */
export const NOINDEX_FOLLOW_PATHS = [
  "/para-pacientes/demo", "/profissionais/demo", "/clinica/demo", "/studio", "/studio-pro", "/professional/register", "/links",
] as const;

export type RobotsValue = "index, follow" | "noindex, follow" | "noindex, nofollow";

export const normalizePath = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

export function robotsFor(pathname: string): RobotsValue {
  const path = normalizePath(pathname);
  if ((INDEXABLE_PATHS as readonly string[]).includes(path) || /^\/blog\/[^/]+$/.test(path)) return "index, follow";
  if ((NOINDEX_FOLLOW_PATHS as readonly string[]).includes(path)) return "noindex, follow";
  return "noindex, nofollow";
}

/** Self-referencing canonical: no trailing slash, except the home page. */
export function canonicalFor(pathname: string): string {
  const path = normalizePath(pathname);
  return path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}
