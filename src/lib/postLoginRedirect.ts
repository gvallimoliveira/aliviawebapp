// Return path for a sign-in that leaves the app (Google): the callback route cannot see the query of
// the page that started it. Same-site paths only, short-lived and single use, so a forgotten entry
// never sends a later sign-in somewhere unexpected.
export const POST_LOGIN_REDIRECT_KEY = 'alivia:post-login-redirect:v1';
export const POST_LOGIN_REDIRECT_TTL_MS = 15 * 60 * 1000;
export const DEFAULT_POST_LOGIN_PATH = '/dashboard';

export const isSafeReturnPath = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\');

// The default destination clears any earlier entry instead of storing one.
export function rememberPostLoginRedirect(storage: Pick<Storage, 'setItem' | 'removeItem'>, path: unknown, now: number): void {
  try {
    if (!isSafeReturnPath(path) || path === DEFAULT_POST_LOGIN_PATH) { storage.removeItem(POST_LOGIN_REDIRECT_KEY); return; }
    storage.setItem(POST_LOGIN_REDIRECT_KEY, JSON.stringify({ path, at: now }));
  } catch { /* storage blocked: the sign-in simply lands on the default page */ }
}

export function consumePostLoginRedirect(storage: Pick<Storage, 'getItem' | 'removeItem'>, now: number): string | null {
  try {
    const raw = storage.getItem(POST_LOGIN_REDIRECT_KEY);
    if (!raw) return null;
    storage.removeItem(POST_LOGIN_REDIRECT_KEY);
    const value = JSON.parse(raw);
    if (value == null || typeof value !== 'object' || typeof value.at !== 'number' || !Number.isFinite(value.at)) return null;
    if (now - value.at > POST_LOGIN_REDIRECT_TTL_MS || value.at - now > 60_000) return null;
    return isSafeReturnPath(value.path) ? value.path : null;
  } catch { return null; }
}
