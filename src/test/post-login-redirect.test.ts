import { describe, expect, it } from 'vitest';
import { consumePostLoginRedirect, POST_LOGIN_REDIRECT_KEY, POST_LOGIN_REDIRECT_TTL_MS, rememberPostLoginRedirect } from '@/lib/postLoginRedirect';

const memory = () => { const data = new Map<string, string>(); return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); }, removeItem: (k: string) => { data.delete(k); } }; };
const NOW = 1_800_000_000_000;

describe('return path after a sign-in that leaves the app', () => {
  it('returns to the page that asked for the sign-in, once', () => {
    const storage = memory();
    rememberPostLoginRedirect(storage, '/inclinometro', NOW);
    expect(consumePostLoginRedirect(storage, NOW + 60_000)).toBe('/inclinometro');
    expect(consumePostLoginRedirect(storage, NOW + 60_000)).toBeNull();
  });
  it('never returns to another site', () => {
    for (const path of ['https://evil.example', '//evil.example', '/\\evil.example', 'inclinometro', null, 42]) {
      const storage = memory();
      rememberPostLoginRedirect(storage, path, NOW);
      expect(consumePostLoginRedirect(storage, NOW)).toBeNull();
    }
    const storage = memory();
    storage.setItem(POST_LOGIN_REDIRECT_KEY, JSON.stringify({ path: '//evil.example', at: NOW }));
    expect(consumePostLoginRedirect(storage, NOW)).toBeNull();
  });
  it('expires after 15 minutes and is removed', () => {
    const storage = memory();
    rememberPostLoginRedirect(storage, '/inclinometro', NOW);
    expect(consumePostLoginRedirect(storage, NOW + POST_LOGIN_REDIRECT_TTL_MS + 1)).toBeNull();
    expect(storage.data.size).toBe(0);
  });
  it('a sign-in with the default destination clears an earlier return path', () => {
    const storage = memory();
    rememberPostLoginRedirect(storage, '/inclinometro', NOW);
    rememberPostLoginRedirect(storage, '/dashboard', NOW + 1000);
    expect(consumePostLoginRedirect(storage, NOW + 2000)).toBeNull();
  });
  it('ignores a malformed entry', () => {
    const storage = memory();
    storage.setItem(POST_LOGIN_REDIRECT_KEY, '{broken');
    expect(consumePostLoginRedirect(storage, NOW)).toBeNull();
  });
});
