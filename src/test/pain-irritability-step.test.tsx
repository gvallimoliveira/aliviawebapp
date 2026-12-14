import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AnamnesisForm from "@/components/assessment/AnamnesisForm";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (key: string) => key }) }));
vi.mock("@/hooks/useAutosaveDraft", () => ({ useAutosaveDraft: () => ({ hasDraft: false, discard: vi.fn(), restore: vi.fn() }) }));
vi.mock("@/components/assessment/PainMap", () => ({ default: () => <div /> }));
beforeEach(() => { vi.spyOn(window, "scrollTo").mockImplementation(() => {}); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("etapa do padrão da dor só avança com as duas perguntas de irritabilidade respondidas e grava as respostas", () => {
  const onComplete = vi.fn();
  render(<AnamnesisForm mode="basic" onComplete={onComplete} onBack={vi.fn()} initialExtras={{
    sex: "anamnesis.sex.female", ageRange: "anamnesis.age.25_34", chiefComplaints: ["anamnesis.complaint.knee_pain"], customComplaint: "", onset: "anamnesis.onset.gradual",
    hasPriorSurgery: "anamnesis.surgery.no", healthConditions: ["none"], usesContinuousMedication: "no", painRegions: ["right_knee"], painSubArea: ["anterior"], hadTwist: "anamnesis.trauma.no",
    painType: "anamnesis.paintype.aching", painTypes: ["anamnesis.paintype.aching"], evolution: "anamnesis.evolution.stable",
    aggravatingFactors: "subir escadas", relievingFactors: "repouso", activityLevel: "anamnesis.activity.regular", painDuration: "anamnesis.duration.1_3_months",
    painPattern: "anamnesis.pain_pattern.continuous", painNightWaking: "anamnesis.night_waking.no", hasGymAccess: "anamnesis.gym.no", painScore: 4,
  } as never} />);
  const next = () => screen.getByRole("button", { name: /anamnesis\.(next|finish)/ });
  for (let i = 0; i < 25 && !screen.queryByText("anamnesis.pain_frequency_title"); i++) {
    expect(next(), "parou em: " + document.querySelector("h3")?.textContent).not.toBeDisabled();
    fireEvent.click(next());
  }
  expect(screen.getByText("anamnesis.pain_frequency_title")).toBeInTheDocument();
  // resposta antiga (sem as duas perguntas novas) não basta
  expect(next()).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "anamnesis.settle_time.over_1h" }));
  expect(next()).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "anamnesis.easily_provoked.yes" }));
  expect(next()).not.toBeDisabled();
  for (let i = 0; i < 10 && !onComplete.mock.calls.length; i++) { if (next().hasAttribute("disabled")) break; fireEvent.click(next()); }
  // A nota de dor herdada (4) não vale como resposta: a etapa final só libera depois da escolha.
  expect(onComplete).not.toHaveBeenCalled();
  expect(screen.getByTestId("pain-score-value")).toHaveTextContent("—");
  expect(next()).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "anamnesis.no_pain" }));
  fireEvent.click(next());
  expect(onComplete).toHaveBeenCalledOnce();
  expect(onComplete.mock.calls[0][0].painScore).toBe(0);
  expect(onComplete.mock.calls[0][0]).toMatchObject({ painSettleTime: "anamnesis.settle_time.over_1h", painEasilyProvoked: "anamnesis.easily_provoked.yes" });
});
