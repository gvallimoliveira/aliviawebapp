import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import PsychosocialStep from "@/components/assessment/PsychosocialStep";
import { getApplicableQuestionnaires } from "@/data/questionnaireData";
import { PSYCHOSOCIAL_QUESTIONNAIRES, getSpecialtyQuestionnaire, scoreSpecialtyQuestionnaire } from "@/data/specialtyQuestionnaires";
import { aclRelevance } from "@/lib/aclContext";
import { extraQuestionnaireIdsFor, parseStepsParam } from "@/lib/reassessmentSteps";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (k: string) => k }) }));
vi.mock("framer-motion", () => {
  const Div = ({ initial, animate, transition, ...rest }: any) => <div {...rest} />;
  return { motion: new Proxy({}, { get: () => Div }) };
});

const all = (value: number) => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`rsi${i + 1}`, value]));

describe("ACL-RSI", () => {
  it("has 12 items from 0 to 100 and scores the mean on a 0–100 scale", () => {
    const def = getSpecialtyQuestionnaire("acl_rsi")!;
    expect(def.items).toHaveLength(12);
    expect(def.items.every((it) => it.options!.map((o) => o.value).join() === "0,10,20,30,40,50,60,70,80,90,100")).toBe(true);
    expect(scoreSpecialtyQuestionnaire("acl_rsi", all(100))).toMatchObject({ total: 100, max: 100 });
    expect(scoreSpecialtyQuestionnaire("acl_rsi", all(0))).toMatchObject({ total: 0, max: 100 });
    // 6 items at 60 and 6 at 70 → mean 65
    const mixed = { ...all(60), rsi7: 70, rsi8: 70, rsi9: 70, rsi10: 70, rsi11: 70, rsi12: 70 };
    expect(scoreSpecialtyQuestionnaire("acl_rsi", mixed)!.total).toBe(65);
  });

  it("reports the three domains: emotions (5 items), confidence (5) and risk appraisal (2)", () => {
    const answers = { ...all(0), rsi2: 100, rsi10: 100 };
    const subs = scoreSpecialtyQuestionnaire("acl_rsi", answers)!.subscores!;
    expect(subs.map((s) => [s.id, s.total])).toEqual([["emotions", 0], ["confidence", 0], ["risk", 100]]);
    const conf = scoreSpecialtyQuestionnaire("acl_rsi", { ...all(0), rsi1: 100, rsi4: 100, rsi5: 100, rsi8: 100, rsi11: 100 })!.subscores!;
    expect(conf.find((s) => s.id === "confidence")!.total).toBe(100);
    expect(conf.find((s) => s.id === "emotions")!.total).toBe(0);
  });

  it("never clears the return to sport by itself, even at the maximum", () => {
    expect(scoreSpecialtyQuestionnaire("acl_rsi", all(100))!.interpretation_pt).toContain("não libera o retorno sozinho");
  });

  it("does not compete with the single knee instrument nor join the yellow-flag list", () => {
    for (const knee of ["koos", "ikdc", "visa_p", "kujala"] as const) {
      const ids = getApplicableQuestionnaires(["right_knee"], knee).map((q) => q.id);
      expect(ids).toEqual([knee]);
    }
    expect(PSYCHOSOCIAL_QUESTIONNAIRES.map((q) => q.id)).not.toContain("acl_rsi");
  });

  it("is offered for ACL records, one tap away for other knees and not elsewhere", () => {
    expect(aclRelevance([{ anamnesis_data: { history: "Pós-operatório de reconstrução do LCA há 5 meses" } }])).toBe("acl");
    expect(aclRelevance([{ anamnesis_data: { chiefComplaints: ["ACL reconstruction"] } }])).toBe("acl");
    expect(aclRelevance([{ anamnesis_data: { previousSurgeries: "Ligamento cruzado anterior (2025)" } }])).toBe("acl");
    expect(aclRelevance([{ pain_regions: ["left_knee"], anamnesis_data: { history: "Dor ao agachar" } }])).toBe("knee");
    // "alcançar" contains the letters "lca" but is not the ligament.
    expect(aclRelevance([{ pain_regions: ["right_shoulder"], anamnesis_data: { history: "Não consegue alcançar a prateleira" } }])).toBeNull();
    expect(aclRelevance([])).toBeNull();
  });

  it("enters the reassessment link only when its step is ticked, after the other extras", () => {
    expect(extraQuestionnaireIdsFor(parseStepsParam("questionnaire,aclrsi"))).toEqual(["acl_rsi"]);
    expect(extraQuestionnaireIdsFor(parseStepsParam("psychosocial,spine,aclrsi"))).toEqual(["fabq_brasil", "srs22r", "acl_rsi"]);
    expect(extraQuestionnaireIdsFor(parseStepsParam("questionnaire"))).toEqual([]);
    expect(extraQuestionnaireIdsFor(null)).toEqual([]);
  });

  it("is answered in the link with the 0–100 scale and can be skipped", () => {
    vi.useFakeTimers();
    const onComplete = vi.fn();
    const { unmount } = render(<PsychosocialStep questionnaireIds={["acl_rsi"]} onComplete={onComplete} onBack={() => {}} />);
    expect(screen.getByText("Sua confiança para voltar ao esporte")).toBeTruthy();
    for (let i = 0; i < 12; i++) {
      expect(screen.getByText(`${i + 1} / 12`)).toBeTruthy();
      fireEvent.click(screen.getByRole("radio", { name: "80" }));
      act(() => { vi.advanceTimersByTime(200); });
    }
    expect(onComplete).toHaveBeenCalledTimes(1);
    const [result] = onComplete.mock.calls[0][0];
    expect(result).toMatchObject({ questionnaireId: "acl_rsi", domain: "psychosocial" });
    expect(result.score.total).toBe(80);
    expect(Object.keys(result.answers)).toHaveLength(12);
    unmount();

    const skipped = vi.fn();
    render(<PsychosocialStep questionnaireIds={["acl_rsi"]} onComplete={skipped} onBack={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Pular esta etapa/ }));
    expect(skipped).toHaveBeenCalledWith([]);
    vi.useRealTimers();
  });
});
