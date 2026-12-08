import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PhaseQuickChangeDialog from "@/components/dashboard/insights/PhaseQuickChangeDialog";
import { LanguageProvider } from "@/contexts/LanguageContext";

const data = vi.hoisted(() => ({
  fetchPlanById: vi.fn(), fetchStepsHistory: vi.fn(), setStepsStep: vi.fn(), confirmStepsStep: vi.fn(), dischargePlan: vi.fn(),
}));
vi.mock("@/lib/periodizationData", () => data);

const open = (props: Record<string, unknown>) =>
  render(<LanguageProvider><PhaseQuickChangeDialog open onOpenChange={() => {}} patientName="Maria" onChanged={() => {}} planId={null} {...props} /></LanguageProvider>);

beforeEach(() => {
  Object.values(data).forEach((f) => f.mockReset());
  data.fetchStepsHistory.mockResolvedValue([]);
});

describe("seletor Degrau do STEPS", () => {
  it("lista os 6 degraus e a fase opcional; sem plano nada é criado até confirmar", async () => {
    const ensurePlan = vi.fn().mockResolvedValue("plan-1");
    open({ ensurePlan, suggestedSteps: ["1"] });
    for (const name of ["Controle de dor e inflamação", "Reparo e cicatrização tecidual", "Mobilidade e flexibilidade", "Força e controle motor geral", "Força e controle específico", "Retorno à atividade e alta", "Acompanhamento e prevenção"]) expect(await screen.findByText(name)).toBeTruthy();
    expect(screen.getByText("opcional")).toBeTruthy();
    expect(screen.getByText("sugerido pela avaliação")).toBeTruthy();
    expect(screen.queryByText(/Registrar alta/)).toBeNull(); // sem plano não há alta a registrar

    fireEvent.click(screen.getByTestId("steps-option-4"));
    expect(ensurePlan).not.toHaveBeenCalled(); // escolher não grava: falta confirmar
    expect(data.setStepsStep).not.toHaveBeenCalled();
    expect(screen.getByTestId("steps-confirm-box").textContent).toContain("Ganho de força · 4/6");

    fireEvent.click(screen.getByTestId("steps-confirm"));
    await waitFor(() => expect(data.setStepsStep).toHaveBeenCalledWith("plan-1", "4", { reopen: false }));
    expect(ensurePlan).toHaveBeenCalledTimes(1);
  });

  it("permite voltar e pular degraus, e o degrau atual não é regravado", async () => {
    data.fetchPlanById.mockResolvedValue({ id: "p", status: "active", steps_step: "5", steps_step_review: false });
    open({ planId: "p" });
    fireEvent.click(await screen.findByTestId("steps-option-5"));
    expect((screen.getByTestId("steps-confirm") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId("steps-option-2")); // volta três degraus de uma vez
    fireEvent.click(screen.getByTestId("steps-confirm"));
    await waitFor(() => expect(data.setStepsStep).toHaveBeenCalledWith("p", "2", { reopen: false }));
  });

  it("degrau migrado pede revisão: confirmar o mesmo degrau só limpa o aviso", async () => {
    data.fetchPlanById.mockResolvedValue({ id: "p", status: "active", steps_step: "2", steps_step_review: true });
    open({ planId: "p" });
    expect(await screen.findByTestId("steps-review-notice")).toBeTruthy();
    fireEvent.click(screen.getByTestId("steps-confirm"));
    await waitFor(() => expect(data.confirmStepsStep).toHaveBeenCalledWith("p"));
    expect(data.setStepsStep).not.toHaveBeenCalled();
  });

  it("acompanhamento e prevenção é opcional e confirma como qualquer degrau; sugestão do macrociclo é identificada", async () => {
    data.fetchPlanById.mockResolvedValue({ id: "p", status: "active", steps_step: "6", steps_step_review: false });
    open({ planId: "p", suggestedSteps: ["maintenance"], suggestionSource: "macro" });
    expect(await screen.findByText("equivale à fase do macrociclo")).toBeTruthy();
    fireEvent.click(screen.getByTestId("steps-option-maintenance"));
    expect(screen.getByTestId("steps-confirm-box").textContent).not.toMatch(/\d\/6/);
    fireEvent.click(screen.getByTestId("steps-confirm"));
    await waitFor(() => expect(data.setStepsStep).toHaveBeenCalledWith("p", "maintenance", { reopen: false }));
  });

  it("confirmar um degrau depois da alta reabre o plano", async () => {
    data.fetchPlanById.mockResolvedValue({ id: "p9", status: "completed", steps_step: "6", steps_step_review: false });
    open({ planId: "p9" });
    fireEvent.click(await screen.findByTestId("steps-option-6"));
    fireEvent.click(screen.getByTestId("steps-confirm"));
    await waitFor(() => expect(data.setStepsStep).toHaveBeenCalledWith("p9", "6", { reopen: true }));
  });

  it("mostra o histórico de mudanças e não oferece troca quando a leitura falha", async () => {
    data.fetchPlanById.mockResolvedValue({ id: "p", status: "active", steps_step: "4", steps_step_review: false });
    data.fetchStepsHistory.mockResolvedValue([{ id: "h1", step: "4", previous_step: "2", source: "manual", changed_at: "2026-12-01T12:00:00Z" }]);
    const first = open({ planId: "p" });
    expect((await screen.findByTestId("steps-history")).textContent).toContain("2 · Reparo e cicatrização tecidual → 4 · Força e controle motor geral");
    first.unmount();
    data.fetchPlanById.mockRejectedValue(new Error("offline"));
    open({ planId: "p" });
    expect(await screen.findByText(/Não foi possível ler o degrau atual/)).toBeTruthy();
    expect(screen.queryByTestId("steps-option-1")).toBeNull();
  });
});
