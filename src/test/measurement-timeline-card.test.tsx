import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import pt from "@/locales/pt.json";

const firstRom = [
  { joint: "Flexão de punho", leftValue: "112.5", rightValue: "68.3" },
  { joint: "Extensão de punho", leftValue: "77.3", rightValue: "50.2" },
];
const stored = { anamnesis: { chiefComplaint: "Pós-operatório de rádio e ulna", romTable: firstRom } as Record<string, any> };
const updates: any[] = [];

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (key: string) => (pt as any)[key] ?? key }) }));
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string) => {
    let payload: any;
    const api: any = {
      select: () => api, eq: () => api, order: () => api, limit: () => api, gt: () => api, in: () => api,
      update: (value: any) => { payload = value; return api; },
      upsert: () => api, insert: () => api, delete: () => api,
      maybeSingle: async () => ({ data: table === "assessments" ? { anamnesis_data: stored.anamnesis } : null, error: null }),
      single: async () => ({ data: null, error: null }),
      then: (resolve: any) => {
        if (table === "assessments" && payload) {
          updates.push(payload);
          stored.anamnesis = payload.anamnesis_data;
          return Promise.resolve({ data: [{ id: "a1" }], error: null }).then(resolve);
        }
        return Promise.resolve({ data: [], error: null }).then(resolve);
      },
    };
    return api;
  };
  return {
    supabase: {
      from: chain,
      auth: { getUser: async () => ({ data: { user: null } }), getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
      functions: { invoke: async () => ({ data: null, error: null }) },
    },
  };
});

import PatientRomSection from "@/components/dashboard/patient-evolution/PatientRomSection";

// jsdom has no ResizeObserver; the evolution chart needs one.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

afterEach(cleanup);

describe("mobility card on the patient record", () => {
  it("saves a new dated measurement beside the assessment's one, which stays as it was", async () => {
    const patient = { email: "lucas@example.test", assessments: [{ id: "a1", created_at: "2026-10-19T15:00:00Z", anamnesis_data: stored.anamnesis }] };
    render(<MemoryRouter><PatientRomSection patient={patient} /></MemoryRouter>);

    const picker = screen.getByLabelText("Data da medida de mobilidade") as HTMLSelectElement;
    expect(within(picker).getAllByRole("option")).toHaveLength(1);
    expect(screen.getAllByDisplayValue("68.3").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Nova aferição" }));
    // Same tests, no values: the first measurement is not on screen to be overwritten.
    expect(screen.queryByDisplayValue("68.3")).toBeNull();
    expect(screen.getAllByDisplayValue("Flexão de punho").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Data da aferição"), { target: { value: "2026-12-01" } });

    const save = screen.getByRole("button", { name: "Salvar medidas" });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getAllByPlaceholderText("Direita")[0], { target: { value: "80" } });
    expect(save).toBeEnabled();
    fireEvent.click(save);

    await waitFor(() => expect(updates).toHaveLength(1));
    const saved = updates[0].anamnesis_data;
    expect(saved.romTable).toEqual(firstRom);
    expect(saved.chiefComplaint).toBe("Pós-operatório de rádio e ulna");
    expect(saved.romEntries).toHaveLength(1);
    expect(saved.romEntries[0]).toMatchObject({ date: "2026-12-01", rows: [{ joint: "Flexão de punho", leftValue: "", rightValue: "80" }] });

    // Both dates are now selectable and the evolution drawer exists.
    await waitFor(() => expect(within(screen.getByLabelText("Data da medida de mobilidade")).getAllByRole("option")).toHaveLength(2));
    expect(screen.getByText("Evolução por movimento")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Data da medida de mobilidade"), { target: { value: "base" } });
    expect(screen.getAllByDisplayValue("68.3").length).toBeGreaterThan(0);
  });
});
