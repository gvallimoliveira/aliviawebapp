import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PatientReleaseControl from "@/components/assessment/PatientReleaseControl";
import { LanguageProvider } from "@/contexts/LanguageContext";

const rpc = vi.hoisted(() => vi.fn());
const saved = vi.hoisted(() => ({ value: { data: { patient_released: true }, error: null } as any }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve(saved.value) }) }) }) },
}));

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

  it("atalho do prontuário: sem o dado na linha, lê o valor salvo e nunca mostra desligado por suposição", async () => {
    saved.value = { data: { patient_released: true }, error: null };
    render(<LanguageProvider><PatientReleaseControl compact assessment={{ id: "a-2" }} /></LanguageProvider>);
    expect(screen.getByTestId("patient-release-quick")).toBeTruthy();
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true); // travado até ler
    await waitFor(() => expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true"));
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(false);
  });

  it("atalho do prontuário: leitura que falha mantém o controle travado", async () => {
    saved.value = { data: null, error: { message: "offline" } };
    render(<LanguageProvider><PatientReleaseControl compact assessment={{ id: "a-3" }} /></LanguageProvider>);
    await Promise.resolve();
    expect((screen.getByRole("switch") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("switch"));
    expect(rpc).not.toHaveBeenCalled();
  });

  it("liberar no atalho atualiza o controle do resumo da mesma avaliação", async () => {
    render(<LanguageProvider>
      <PatientReleaseControl compact assessment={{ id: "a-1", patient_released: false }} />
      <PatientReleaseControl assessment={{ id: "a-1", patient_released: false }} />
    </LanguageProvider>);
    fireEvent.click(screen.getAllByRole("switch")[0]);
    fireEvent.click(await screen.findByRole("button", { name: "Liberar" }));
    await waitFor(() => expect(screen.getAllByRole("switch").map((x) => x.getAttribute("aria-checked"))).toEqual(["true", "true"]));
  });
});
