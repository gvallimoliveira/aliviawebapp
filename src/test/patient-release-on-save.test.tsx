import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PatientReleaseOnSaveDialog from "@/components/assessment/PatientReleaseOnSaveDialog";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { shouldOfferReleaseAfterSave } from "@/lib/assessmentRelease";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const show = (onFinished = vi.fn()) => {
  render(
    <LanguageProvider>
      <PatientReleaseOnSaveDialog
        open
        assessmentId="assessment-current"
        patientName="Marina Duarte"
        onFinished={onFinished}
      />
    </LanguageProvider>,
  );
  return onFinished;
};

beforeEach(() => {
  rpc.mockReset();
  rpc.mockResolvedValue({ data: true, error: null });
});

describe("lembrete de liberação ao concluir", () => {
  it("avaliação nova e avaliação em andamento concluída recebem o lembrete; edição de concluída não", () => {
    expect(shouldOfferReleaseAfterSave(null)).toBe(true);
    expect(shouldOfferReleaseAfterSave({ id: "a-1", status: "in_progress" })).toBe(true);
    expect(shouldOfferReleaseAfterSave({ id: "a-1", status: "completed" })).toBe(false);
  });

  it("abre sem liberar automaticamente, e Agora não mantém a avaliação privada", async () => {
    const finished = show();
    expect(screen.getByText("Liberar resumo desta avaliação ao paciente agora?")).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Agora não" }));
    await waitFor(() => expect(finished).toHaveBeenCalledWith(false));
    expect(rpc).not.toHaveBeenCalled();
  });

  it("a confirmação libera somente o ID da avaliação que acabou de ser salva", async () => {
    const finished = show();
    expect(screen.getByText("Somente esta avaliação será liberada. As demais avaliações do paciente não mudam.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Liberar resumo" }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("set_assessment_patient_release", {
      _assessment_id: "assessment-current",
      _released: true,
    }));
    expect(finished).toHaveBeenCalledWith(true);
  });

  it("se a liberação falhar, avisa que continua privada e permite tentar de novo sem fechar", async () => {
    const finished = show();
    rpc.mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    fireEvent.click(screen.getByRole("button", { name: "Liberar resumo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A avaliação está salva e continua privada");
    expect(finished).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Liberar resumo" }));
    await waitFor(() => expect(finished).toHaveBeenCalledWith(true));
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
