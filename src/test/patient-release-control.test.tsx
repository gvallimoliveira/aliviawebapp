import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PatientReleaseControl from "@/components/assessment/PatientReleaseControl";
import { LanguageProvider } from "@/contexts/LanguageContext";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

const show = (released: boolean) =>
  render(<LanguageProvider><PatientReleaseControl assessment={{ id: "a-1", patient_released: released }} /></LanguageProvider>);

beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ data: true, error: null }); });

describe("botão Liberar ao paciente", () => {
  it("começa desligado e só libera depois do aviso de revisão ser confirmado", async () => {
    show(false);
    const toggle = screen.getByRole("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    expect(await screen.findByText("O paciente verá o resumo desta avaliação, incluindo a hipótese clínica. Revise antes de liberar.")).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Liberar" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("set_assessment_patient_release", { _assessment_id: "a-1", _released: true }));
    await waitFor(() => expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true"));
  });

  it("cancelar o aviso mantém a avaliação fora do painel do paciente", async () => {
    show(false);
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });

  it("recolher a liberação é direto, e uma recusa do servidor mantém o estado anterior", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Sem permissão" } });
    show(true);
    fireEvent.click(screen.getByRole("switch"));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("set_assessment_patient_release", { _assessment_id: "a-1", _released: false }));
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");
  });
});
