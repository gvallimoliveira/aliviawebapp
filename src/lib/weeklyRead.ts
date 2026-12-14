/** Leitura dispensada fica guardada pelo endereço do artigo: um artigo novo volta a aparecer. */
export const WEEKLY_READ_DISMISSED_KEY = "alivia:blog:dismissed_slug";
export const WEEKLY_READ_EVENT = "alivia:weekly-read-dismissed";

export const isReadDismissed = (slug: string | null | undefined, dismissedSlug: string | null | undefined): boolean =>
  !!slug && slug === dismissedSlug;

export function readDismissedSlug(): string | null {
  try { return localStorage.getItem(WEEKLY_READ_DISMISSED_KEY); } catch { return null; }
}

export function dismissRead(slug: string): void {
  try { localStorage.setItem(WEEKLY_READ_DISMISSED_KEY, slug); } catch { /* sem armazenamento: vale só nesta tela */ }
  try { window.dispatchEvent(new CustomEvent(WEEKLY_READ_EVENT, { detail: slug })); } catch { /* noop */ }
}
