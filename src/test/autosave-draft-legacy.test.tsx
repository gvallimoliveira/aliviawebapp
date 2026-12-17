import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const cloud = vi.hoisted(() => ({ rows: new Map<string, { payload: any; updated_at: string }>() }));
vi.mock("@/integrations/supabase/client", () => {
  const table = () => {
    const filters: Record<string, string> = {};
    let op: "select" | "delete" = "select";
    const q: any = {
      select: () => q,
      delete: () => { op = "delete"; return q; },
      eq: (k: string, v: string) => { filters[k] = v; return q; },
      maybeSingle: async () => ({ data: cloud.rows.get(filters.scope_key) || null }),
      upsert: async (row: any) => { cloud.rows.set(row.scope_key, { payload: row.payload, updated_at: row.updated_at }); return { error: null }; },
      then: (resolve: any) => { if (op === "delete") cloud.rows.delete(filters.scope_key); return Promise.resolve({ error: null }).then(resolve); },
    };
    return q;
  };
  return { supabase: { auth: { getUser: async () => ({ data: { user: { id: "u1" } } }) }, from: table } };
});

import { useAutosaveDraft } from "@/hooks/useAutosaveDraft";

const LOCAL = (scope: string) => `alivia:draft:manual_assessment:${scope}`;
const stored = (payload: unknown, when: string) => JSON.stringify({ payload, updatedAt: when });
const empty = { text: "" };
const run = (scopeKey: string, legacyScopeKeys: string[]) =>
  renderHook(() => useAutosaveDraft({ formKey: "manual_assessment", scopeKey, legacyScopeKeys, state: empty, isEmpty: (s: any) => !s.text }));

beforeEach(() => { localStorage.clear(); cloud.rows.clear(); });

describe("rascunho guardado na chave antiga", () => {
  it("é oferecido na chave do cadastro e sai da chave antiga (aparelho e nuvem)", async () => {
    localStorage.setItem(LOCAL("pro:ana@x.com"), stored({ text: "local antigo" }, "2026-12-16T10:00:00Z"));
    cloud.rows.set("pro:ana@x.com", { payload: { text: "nuvem mais recente" }, updated_at: "2026-12-16T11:00:00Z" });
    const { result } = run("pro:p1", ["pro:ana@x.com"]);
    await waitFor(() => expect(result.current.draftPayload).toEqual({ text: "nuvem mais recente" }));
    expect(cloud.rows.get("pro:p1")?.payload).toEqual({ text: "nuvem mais recente" });
    expect(cloud.rows.has("pro:ana@x.com")).toBe(false);
    expect(localStorage.getItem(LOCAL("pro:ana@x.com"))).toBeNull();
    expect(JSON.parse(localStorage.getItem(LOCAL("pro:p1"))!).payload).toEqual({ text: "nuvem mais recente" });
  });

  it("nunca substitui um rascunho que já existe na chave do cadastro", async () => {
    localStorage.setItem(LOCAL("pro:p1"), stored({ text: "atual" }, "2026-12-16T09:00:00Z"));
    localStorage.setItem(LOCAL("pro:ana@x.com"), stored({ text: "antigo" }, "2026-12-16T12:00:00Z"));
    const { result } = run("pro:p1", ["pro:ana@x.com"]);
    await waitFor(() => expect(result.current.draftPayload).toEqual({ text: "atual" }));
    expect(localStorage.getItem(LOCAL("pro:ana@x.com"))).not.toBeNull();
  });

  it("sem chave antiga ou com rascunho antigo vazio, nada é oferecido", async () => {
    localStorage.setItem(LOCAL("pro:ana@x.com"), stored({ text: "" }, "2026-12-16T12:00:00Z"));
    const { result } = run("pro:p1", ["pro:ana@x.com"]);
    await new Promise((r) => setTimeout(r, 50));
    expect(result.current.draftPayload).toBeNull();
    expect(localStorage.getItem(LOCAL("pro:p1"))).toBeNull();
  });
});
