import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), signed: vi.fn(), eq: vi.fn(), single: vi.fn(), select: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from, storage: { from: () => ({ createSignedUrl: mocks.signed }) } } }));
import { resolveResponsibleProfessional, setAutoSignEnabled } from "@/lib/getResponsibleProfessional";

describe("solo report signature", () => {
  beforeEach(() => {
    vi.clearAllMocks(); localStorage.clear();
    const query = { select: mocks.select, eq: mocks.eq, maybeSingle: mocks.single };
    mocks.from.mockReturnValue(query); mocks.select.mockReturnValue(query); mocks.eq.mockReturnValue(query);
    mocks.single.mockResolvedValue({ data: { signature_image_url: "issuer/signature.png" }, error: null });
    mocks.signed.mockResolvedValue({ data: { signedUrl: "https://example.test/signature" } });
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, blob: async () => new Blob(["ink"], { type: "image/png" }) } as Response);
  });
  afterEach(() => vi.restoreAllMocks());
  const base = { userId: "issuer", ownProfessional: { full_name: "Emissor", crefito: "123-F", city: "Campinas" } };
  it("hydrates an omitted path only for the same user and issuer", async () => {
    setAutoSignEnabled(true);
    const result = await resolveResponsibleProfessional(base);
    expect(result?.signatureImageDataUrl).toBe("data:image/png;base64,aW5r");
    expect(result?.name).toBe("Emissor"); expect(result?.city).toBe("Campinas");
    expect(mocks.eq).toHaveBeenCalledWith("user_id", "issuer");
    expect(mocks.eq).toHaveBeenCalledWith("full_name", "Emissor");
  });
  it("uses the supplied path without another database read", async () => {
    const result = await resolveResponsibleProfessional({ ...base, includeSignature: true, ownProfessional: { ...base.ownProfessional, signature_image_url: "issuer/saved.png" } });
    expect(result?.signatureImageDataUrl).toBeDefined();
    expect(mocks.signed).toHaveBeenCalledWith("issuer/saved.png", 60);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not hydrate or apply a signature when automatic signing is off", async () => {
    expect((await resolveResponsibleProfessional(base))?.signatureImageDataUrl).toBeUndefined();
    expect(mocks.from).not.toHaveBeenCalled(); expect(mocks.signed).not.toHaveBeenCalled();
  });
  it("honors an explicit null path", async () => {
    const result = await resolveResponsibleProfessional({ ...base, includeSignature: true, ownProfessional: { ...base.ownProfessional, signature_image_url: null } });
    expect(result?.signatureImageDataUrl).toBeUndefined(); expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not replace the issuer or use another signature when no matching row exists", async () => {
    mocks.single.mockResolvedValue({ data: null, error: null });
    const result = await resolveResponsibleProfessional({ ...base, includeSignature: true });
    expect(result?.name).toBe("Emissor"); expect(result?.signatureImageDataUrl).toBeUndefined();
    expect(mocks.signed).not.toHaveBeenCalled();
  });
  it("does not disguise a failed lookup as a missing signature", async () => {
    mocks.single.mockResolvedValue({ data: null, error: new Error("lookup failed") });
    await expect(resolveResponsibleProfessional({ ...base, includeSignature: true })).rejects.toThrow("lookup failed");
  });
});
