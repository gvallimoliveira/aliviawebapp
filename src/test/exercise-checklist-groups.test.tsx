import { describe, it, expect, vi } from "vitest";
import { render as baseRender, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";
const render = (ui: ReactElement) => baseRender(<MemoryRouter>{ui}</MemoryRouter>);

const programs = [
  { program_id: "p1", professional_id: "a", professional_name: "Dr. A", patient_name: "Ana", assessment_id: null },
  { program_id: "p2", professional_id: "c", professional_name: "Dra. C", patient_name: "Ana", assessment_id: null },
];
const owners = [
  { program_id: "p1", kind: "professional", provider_id: "a", provider_name: "Dr. A" },
  { program_id: "p2", kind: "clinic", provider_id: "cc", provider_name: "Clínica C" },
];
const items = [
  { id: "i1", program_id: "p1", sets: "3", reps: "10", frequency: "diário", sort_order: 1, custom_name: "Agachamento", observations: "Sem dor acima de 3", custom_video_url: "https://youtu.be/abcdefghijk" },
  { id: "i2", program_id: "p2", sets: "2", reps: "8", frequency: "diário", sort_order: 1, custom_name: "Ponte" },
];
const links = [{ program_id: "p1", token: "tok-program-one-0001" }];
const chain = (data: unknown) => {
  const q: any = { select: () => q, eq: () => q, in: () => q, then: (r: (v: unknown) => unknown) => Promise.resolve({ data }).then(r) };
  return q;
};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (fn: string) => Promise.resolve({ data: fn === "get_my_exercise_program_providers" ? owners : fn === "get_my_exercise_program_links" ? links : programs, error: null }),
    from: (table: string) => chain(table === "exercise_program_items" ? items : []),
  },
}));
vi.mock("@/contexts/AuthContext", () => { const auth = { user: { id: "me" } }; return { useAuth: () => auth }; });
vi.mock("@/contexts/LanguageContext", () => { const lang = { language: "pt", t: () => "" }; return { useLanguage: () => lang }; });
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ExerciseChecklist from "@/components/dashboard/ExerciseChecklist";

describe("ExerciseChecklist grouped by prescriber", () => {
  it("shows one block per prescriber, opening only the first until the patient opens another", async () => {
    render(<ExerciseChecklist />);
    expect(await screen.findByRole("button", { name: /Dr\. A/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Clínica C/ })).toBeTruthy();
    expect(screen.getByText("Agachamento")).toBeTruthy();
    expect(screen.queryByText("Ponte")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Clínica C/ }));
    expect(screen.getByText("Ponte")).toBeTruthy();
  });

  it("shows only the chosen provider's exercises, without group headers", async () => {
    render(<ExerciseChecklist providerKey="clinic:cc" providerName="Clínica C" />);
    expect(await screen.findByText("Ponte")).toBeTruthy();
    expect(screen.queryByText("Agachamento")).toBeNull();
    expect(screen.queryByRole("button", { name: /Clínica C/ })).toBeNull();
  });

  it("links the patient's own program and opens the exercise guidance without ticking it", async () => {
    render(<ExerciseChecklist providerKey="professional:a" providerName="Dr. A" />);
    const link = await screen.findByTestId("open-full-program");
    expect(link.getAttribute("href")).toBe("/hep/tok-program-one-0001");
    fireEvent.click(screen.getByRole("button", { name: /Agachamento/ }));
    expect(screen.getByText(/Sem dor acima de 3/)).toBeTruthy();
    expect(document.querySelector("iframe")?.getAttribute("src")).toContain("/embed/abcdefghijk");
    expect(screen.getByRole("checkbox", { hidden: true }).getAttribute("aria-checked")).toBe("false");
  });

  it("shows no program link when the server returns none for that program", async () => {
    render(<ExerciseChecklist providerKey="clinic:cc" providerName="Clínica C" />);
    expect(await screen.findByText("Ponte")).toBeTruthy();
    expect(screen.queryByTestId("open-full-program")).toBeNull();
  });
});
