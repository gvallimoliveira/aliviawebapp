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
  it("avaliação preventiva mostra a região e o estado, nunca um traço", () => {
    show([{ id: "p", created_at: new Date().toISOString(), pain_regions: [], pain_score: null, anamnesis_data: { assessmentPurpose: "prevention", historyRegions: ["cervical"] } }]);
    expect(screen.getByText(/^Cervical/)).toBeTruthy();
    expect(screen.getByTestId("condition-no-pain").textContent).toBe("Acompanhamento preventivo");
    expect(screen.queryByText("—")).toBeNull();
  });

  it("com nota de dor o card continua mostrando a nota", () => {
    show([{ id: "d", created_at: new Date().toISOString(), pain_regions: ["lower_back"], pain_score: 4 }]);
    expect(screen.getByText("4/10")).toBeTruthy();
    expect(screen.queryByTestId("condition-no-pain")).toBeNull();
  });
});
