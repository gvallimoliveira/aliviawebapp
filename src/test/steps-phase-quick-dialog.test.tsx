import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PhaseQuickChangeDialog from "@/components/dashboard/insights/PhaseQuickChangeDialog";
import { LanguageProvider } from "@/contexts/LanguageContext";

const data = vi.hoisted(() => ({
  fetchCycles: vi.fn(), setCurrentMacroPhase: vi.fn(), dischargePlan: vi.fn(), reopenPlan: vi.fn(),
}));
vi.mock("@/lib/periodizationData", () => data);

const open = (props: Record<string, unknown>) =>
  render(<LanguageProvider><PhaseQuickChangeDialog open onOpenChange={() => {}} patientName="Maria" onChanged={() => {}} planId={null} {...props} /></LanguageProvider>);

beforeEach(() => { Object.values(data).forEach((f) => f.mockReset()); });

describe("troca rápida da fase STEPS sem controle de carga", () => {
  it("sem plano lista as fases padrão, destaca a sugerida e só cria o plano ao marcar", async () => {
    const ensurePlan = vi.fn().mockResolvedValue("plan-1");
    data.fetchCycles.mockResolvedValue([{ id: "c2", level: "macro", name: "Hipertrofia e força", sort_order: 1 }]);
    open({ ensurePlan, suggestedPhaseName: "Cicatrização tecidual" });

    expect(await screen.findByText("Cicatrização tecidual")).toBeTruthy();
    expect(screen.getByText("sugerida pela avaliação")).toBeTruthy();
    expect(screen.queryByText(/Registrar alta/)).toBeNull(); // sem plano não há alta a registrar
    expect(ensurePlan).not.toHaveBeenCalled();

    fireEvent.click(screen.getAllByRole("button", { name: /Marcar/ })[1]); // Hipertrofia e força
    await waitFor(() => expect(data.setCurrentMacroPhase).toHaveBeenCalledWith("plan-1", "c2"));
    expect(ensurePlan).toHaveBeenCalledTimes(1);
  });

  it("marcar uma fase depois da alta reabre o plano antes", async () => {
    data.fetchCycles.mockResolvedValue([{ id: "c1", level: "macro", name: "Cicatrização tecidual", sort_order: 0, is_current: false }]);
    open({ planId: "plan-9", discharged: true });
    fireEvent.click(await screen.findByRole("button", { name: /Marcar/ }));
    await waitFor(() => expect(data.setCurrentMacroPhase).toHaveBeenCalledWith("plan-9", "c1"));
    expect(data.reopenPlan).toHaveBeenCalledWith("plan-9");
    expect(data.reopenPlan.mock.invocationCallOrder[0]).toBeLessThan(data.setCurrentMacroPhase.mock.invocationCallOrder[0]);
  });
});
