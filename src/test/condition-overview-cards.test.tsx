import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ConditionOverviewCards from "@/components/dashboard/ConditionOverviewCards";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { groupAssessmentsByCondition } from "@/lib/painConditions";

const show = (assessments: any[]) => {
  const conditions = groupAssessmentsByCondition(assessments, "pt");
  render(<LanguageProvider><ConditionOverviewCards conditions={conditions} activeKey={conditions[0].key} onSelect={() => {}} /></LanguageProvider>);
};

describe("card Minhas condições sem nota de dor", () => {
  it("Carlos: prevenção 60+ destaca função e quedas, não o joelho", () => {
    const a = { id: "c", created_at: new Date().toISOString(), pain_regions: [], pain_score: null,
      anamnesis_data: { assessmentPurpose: "prevention", historyRegions: ["left_knee"], senior: { answers: { falls12m: "4_plus" }, exam: {} } } };
    show([a]);
    expect(screen.getByText("Acompanhamento funcional e prevenção de quedas", { exact: true })).toBeTruthy();
    expect(screen.getByTestId("condition-functional-summary").textContent).toContain("Rastreio de quedas positivo (4+ no ano)");
    expect(screen.getByTestId("condition-attention-areas").textContent).toContain("Joelho E.");
    expect(screen.queryByText(/^Joelho E. —/)).toBeNull();
    const c = groupAssessmentsByCondition([a], "pt")[0];
    expect(c.key).toBe("knee-left#1"); // No regrouping or history loss.
  });

  it("Mary: avaliação 60+ com dor mantém região e intensidade", () => {
    show([{ id: "m", created_at: new Date().toISOString(), pain_regions: ["cervical", "left_foot"], pain_score: 7,
      anamnesis_data: { assessmentPurpose: "symptomatic", senior: { answers: { falls12m: "1_3" } } } }]);
    expect(screen.getByText(/^Cervical/)).toBeTruthy();
    expect(screen.getByText("7/10")).toBeTruthy();
    expect(screen.queryByTestId("condition-attention-areas")).toBeNull();
  });

  it("nota em branco sem opção preventiva não implica acompanhamento sem dor", () => {
    show([{ id: "u", created_at: new Date().toISOString(), pain_regions: ["left_knee"], pain_score: null }]);
    expect(screen.getByText(/^Joelho E./)).toBeTruthy();
    expect(screen.queryByText("Acompanhamento e prevenção", { exact: true })).toBeNull();
  });

  it("avaliação preventiva mostra o acompanhamento e a região apenas como atenção", () => {
    show([{ id: "p", created_at: new Date().toISOString(), pain_regions: [], pain_score: null, anamnesis_data: { assessmentPurpose: "prevention", historyRegions: ["cervical"] } }]);
    expect(screen.getByText("Acompanhamento e prevenção", { exact: true })).toBeTruthy();
    expect(screen.getByTestId("condition-attention-areas").textContent).toContain("Cervical");
    expect(screen.getByTestId("condition-no-pain").textContent).toBe("Acompanhamento preventivo");
    expect(screen.queryByText("—")).toBeNull();
  });

  it("com nota de dor o card continua mostrando a nota", () => {
    show([{ id: "d", created_at: new Date().toISOString(), pain_regions: ["lower_back"], pain_score: 4 }]);
    expect(screen.getByText("4/10")).toBeTruthy();
    expect(screen.queryByTestId("condition-no-pain")).toBeNull();
  });
});
