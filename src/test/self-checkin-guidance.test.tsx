import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import SelfCheckinCard from "@/components/dashboard/SelfCheckinCard";

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], upsert: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: { id: "test-patient" } }) }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt" }) }));
vi.mock("@/lib/periodization", () => ({ localISODate: () => "2026-12-03", addIsoDays: () => "2026-11-18" }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ gte: () => ({ order: async () => ({ data: state.rows, error: null }) }) }) }),
  upsert: state.upsert,
}) } }));
vi.mock("@/components/periodization/CrisisProtocol", () => ({ default: () => null }));
vi.mock("@/components/ui/slider", () => ({ Slider: ({ onValueChange, "aria-label": label }: any) => <button aria-label={label} onClick={() => onValueChange([8])}>Set scale</button> }));

const row = (date: string) => ({ checkin_date: date, pain: 8, soreness: 2, sleep: 4, stress: 4, fatigue: 5, readiness: 4 });
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<MemoryRouter><QueryClientProvider client={client}><SelfCheckinCard /></QueryClientProvider></MemoryRouter>);
}
afterEach(() => { cleanup(); state.rows = []; vi.clearAllMocks(); });
describe("personal daily guidance availability", () => {
  it("reads today's saved guidance without opening the check-in, including after remount", async () => {
    state.rows = [row("2026-12-03")];
    mount();
    expect(await screen.findByTestId("pain-signal")).toHaveAttribute("data-level", "red");
    expect(screen.queryByRole("button", { name: "Dor na região da queixa" })).not.toBeInTheDocument();
    cleanup(); mount();
    expect(await screen.findByTestId("pain-signal")).toHaveAttribute("data-level", "red");
  });
  it("never presents yesterday's guidance as today's, and opens the pending form only by tap", async () => {
    state.rows = [row("2026-12-02")]; mount();
    const toggle = await screen.findByRole("button", { name: /Check-in do dia/ });
    expect(screen.queryByTestId("pain-signal")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dor na região da queixa" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Dor na região da queixa" })).toBeVisible();
  });
  it("shows guidance after saving and preserves same-day explicit editing", async () => {
    state.upsert.mockImplementation(async (saved) => { state.rows = [saved]; return { error: null }; });
    mount(); fireEvent.click(await screen.findByRole("button", { name: /Check-in do dia/ }));
    fireEvent.click(screen.getByRole("button", { name: "Dor na região da queixa" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar e ver a orientação de hoje" }));
    expect(await screen.findByTestId("pain-signal")).toHaveAttribute("data-level", "red");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Dor na região da queixa" })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Check-in do dia/ }));
    fireEvent.click(screen.getByRole("button", { name: "Ajustar respostas de hoje" }));
    expect(screen.getByRole("button", { name: "Dor na região da queixa" })).toBeVisible();
    expect(state.upsert).toHaveBeenCalledTimes(1);
    expect(state.rows[0].pain).toBe(8);
    // Escalas não arrastadas ficam em branco, nunca 5.
    for (const k of ["soreness", "sleep", "stress", "fatigue", "readiness"]) expect(state.rows[0][k]).toBeNull();
  });
});