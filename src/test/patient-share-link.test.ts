import { beforeEach, describe, expect, it, vi } from "vitest";
import { createShortAppLink } from "@/lib/shortLink";

const { getUser, from } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getUser }, from } }));

beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockRejectedValue(new Error("offline"));
});

describe("patient sharing always carries its specific card", () => {
  it.each([
    ["/hep/program-token", "programa-exercicios"],
    ["/assessment/professional/pro?patient=abc", "pre-avaliacao"],
    ["/assessment/clinic/clinic", "pre-avaliacao"],
    ["/assessment/professional/pro?reassessment=abc&patient=xyz", "reavaliacao"],
    ["/carga/checkin-token", "checkin"],
  ])("shares %s without auth, network or crawler detection", async (path, card) => {
    const target = `https://aliviawebapp.com.br${path}`;
    const result = new URL(await createShortAppLink(target, { ttlSeconds: 90 * 86400 }));
    expect(result.origin + result.pathname).toBe(`https://aliviawebapp.com.br/social/${card}.html`);
    expect(result.searchParams.get("to")).toBe(target);
    expect(getUser).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it("keeps unrelated and external links unchanged on failure", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const target of ["https://outside.example/hep/abc", "https://aliviawebapp.com.br/feedback/clinic/abc"]) {
      expect(await createShortAppLink(target)).toBe(target);
    }
    warn.mockRestore();
  });
});