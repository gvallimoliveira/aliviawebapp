import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { useIsProfessionalAccount } from "@/hooks/useIsProfessionalAccount";

const state = vi.hoisted(() => ({ pro: null as any, member: null as any, userId: "one" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: state.userId } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const chain: any = { select: () => chain, eq: () => chain, limit: () => chain,
    maybeSingle: () => Promise.resolve({ data: table === "professionals" ? state.pro : state.member }) };
  return chain;
} } }));
afterEach(cleanup);

describe("Reconhecimento de perfil em Minha Conta", () => {
  it.each([
    ["paciente", null, null, false],
    ["acadêmico sem CREFITO", { is_student: true }, null, true],
    ["PRO autônomo", { active: true }, null, true],
    ["equipe de clínica sem PRO próprio", null, { id: "membership" }, true],
    ["cadastro sem atribuição profissional", { active: false }, null, false],
  ])("%s", async (_name, pro, member, expected) => {
    state.pro = pro; state.member = member;
    const { result } = renderHook(() => useIsProfessionalAccount({ includeStudents: true }));
    await waitFor(() => expect(result.current).toBe(expected));
  });
  it("a opção da conta não altera a identificação usada pelos demais consumidores", async () => {
    state.pro = { is_student: true }; state.member = null;
    const { result } = renderHook(() => useIsProfessionalAccount());
    await waitFor(() => expect(result.current).toBe(false));
  });
});