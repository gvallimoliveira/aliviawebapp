// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "alivia:last-session";
const UNLOAD = "alivia:last-session:unloaded-at";

const setInstalled = (installed: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: installed && q.includes("standalone") })) as never;
};
const go = (url: string) => window.history.replaceState(null, "", url);
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? "null");
const seed = (path: string, search = "", ageMs = 0) => {
  localStorage.setItem(KEY, JSON.stringify({ path, search, savedAt: Date.now() - ageMs }));
  localStorage.setItem(UNLOAD, String(Date.now() - ageMs));
};
const load = async () => {
  vi.resetModules();
  return import("@/lib/sessionPersistence");
};

describe("retomada da última página", () => {
  beforeEach(() => {
    localStorage.clear();
    delete (navigator as { standalone?: boolean }).standalone;
    setInstalled(false);
    go("/");
  });

  it("no navegador comum a home abre a home", async () => {
    seed("/dashboard");
    expect((await load()).getRestoreTarget()).toBeNull();
  });

  it("no app instalado volta para a tela interna (display-mode e iOS)", async () => {
    setInstalled(true);
    seed("/dashboard", "?tab=agenda");
    expect((await load()).getRestoreTarget()).toBe("/dashboard?tab=agenda");
    setInstalled(false);
    (navigator as { standalone?: boolean }).standalone = true;
    seed("/dashboard");
    expect((await load()).getRestoreTarget()).toBe("/dashboard");
  });

  it("nunca grava páginas públicas de venda nem posts do blog", async () => {
    const m = await load();
    for (const p of ["/", "/profissionais", "/clinica", "/para-pacientes", "/inclinometro", "/academico", "/blog", "/blog/dor-lombar"]) {
      go(p);
      m.saveCurrentLocation();
      expect(stored(), p).toBeNull();
    }
    go("/dashboard");
    m.saveCurrentLocation();
    expect(stored().path).toBe("/dashboard");
  });

  it("nunca grava nem restaura endereço com utm_ ou gclid", async () => {
    const m = await load();
    go("/dashboard?utm_source=google");
    m.saveCurrentLocation();
    go("/assessment?gclid=abc");
    m.saveCurrentLocation();
    expect(stored()).toBeNull();

    setInstalled(true);
    seed("/dashboard", "?gclid=abc");
    go("/");
    expect((await load()).getRestoreTarget()).toBeNull();
    seed("/dashboard");
    go("/?gclid=abc");
    expect((await load()).getRestoreTarget()).toBeNull();
  });

  it("nunca restaura página pública gravada antes desta regra", async () => {
    setInstalled(true);
    seed("/profissionais");
    expect((await load()).getRestoreTarget()).toBeNull();
  });

  it("esquece a página 404 e não volta a gravá-la, preservando o rascunho", async () => {
    const m = await load();
    go("/pagina-que-nao-existe");
    m.saveCurrentLocation({ step: 3 });
    expect(stored().path).toBe("/pagina-que-nao-existe");
    m.forgetNotFoundLocation("/pagina-que-nao-existe");
    expect(stored().path).toBe("");
    expect(m.getDraft()).toEqual({ step: 3 });
    m.saveCurrentLocation();
    expect(stored().path).toBe("");
    setInstalled(true);
    localStorage.setItem(UNLOAD, String(Date.now()));
    go("/");
    expect(m.getRestoreTarget()).toBeNull();
  });

  it("expira: nada com mais de 24 horas é restaurado", async () => {
    setInstalled(true);
    seed("/dashboard", "", 25 * 60 * 60 * 1000);
    expect((await load()).getRestoreTarget()).toBeNull();
  });
});
