import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt" }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { CareLinksManager } from "@/components/dashboard/CareLinksManager";

const A = { kind: "professional" as const, provider_id: "a", name: "Dr. A" };
const B = { kind: "clinic" as const, provider_id: "b", name: "Clínica B", ended_at: "2026-12-01T10:00:00Z" };

describe("CareLinksManager", () => {
  beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ error: null }); });

  it("ends care only after an explicit confirmation", async () => {
    const onChanged = vi.fn();
    render(<CareLinksManager providers={[A]} ended={[]} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar acompanhamento" }));
    fireEvent.click(screen.getByRole("button", { name: "Encerrar" }));
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Encerrar acompanhamento" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith("end_my_care_provider", { _kind: "professional", _provider_id: "a" });
  });

  it("resumes an ended care link", async () => {
    const onChanged = vi.fn();
    render(<CareLinksManager providers={[]} ended={[B]} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole("button", { name: "Gerenciar acompanhamento" }));
    fireEvent.click(screen.getByRole("button", { name: "Retomar" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(rpc).toHaveBeenCalledWith("resume_my_care_provider", { _kind: "clinic", _provider_id: "b" });
  });
});
