import { describe, expect, it } from "vitest";
import { selectKneeInstrument, kneeContextFromAnamnesis } from "@/lib/kneeQuestionnaireSelection";
import { questionnaires, getApplicableQuestionnaires, getFunctionalQuestionnaires, calculateQuestionnaireScore } from "@/data/questionnaireData";

const kneeIds = (ids: string[]) => ids.filter((id) => ["koos", "ikdc", "visa_p"].includes(id));
const def = (id: string) => questionnaires.find((q) => q.id === id)!;

describe("one knee instrument per assessment", () => {
  it("never stacks KOOS, IKDC and VISA-P for the same knee", () => {
    for (const knee of [undefined, "koos", "ikdc", "visa_p"] as const) {
      const ids = getApplicableQuestionnaires(["right_knee", "left_knee_back"], knee).map((q) => q.id);
      expect(kneeIds(ids)).toEqual([knee ?? "koos"]);
    }
  });
  it("keeps KOOS when only thigh or shin is marked, and in preventive mode", () => {
    expect(kneeIds(getApplicableQuestionnaires(["right_thigh"], "ikdc").map((q) => q.id))).toEqual(["koos"]);
    expect(getFunctionalQuestionnaires(["right_knee"]).map((q) => q.id)).toEqual(["koos"]);
  });
});

describe("when each knee instrument applies", () => {
  it("defaults to KOOS and uses it for osteoarthritis", () => {
    expect(selectKneeInstrument().id).toBe("koos");
    expect(selectKneeInstrument({ text: "Artrose de joelho com torção antiga", twistTrauma: true }).id).toBe("koos");
  });
  it("uses IKDC for twist, ligament or meniscus injury and instability", () => {
    expect(selectKneeInstrument({ twistTrauma: true }).id).toBe("ikdc");
    expect(selectKneeInstrument({ text: "Pós-operatório de reconstrução do LCA" }).id).toBe("ikdc");
    expect(selectKneeInstrument({ text: "sensação de falseio ao descer escadas" }).id).toBe("ikdc");
  });
  it("uses VISA-P for patellar tendon reports or anterior load pain in active people", () => {
    expect(selectKneeInstrument({ text: "Tendinopatia patelar em atleta de vôlei" }).id).toBe("visa_p");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true }).id).toBe("visa_p");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true, swelling: true }).id).toBe("koos");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true, over55: true }).id).toBe("koos");
    expect(selectKneeInstrument({ anteriorOnly: true, active: false }).id).toBe("koos");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true, twistTrauma: true }).id).toBe("ikdc");
  });
  it("repeats the previous instrument on reassessment and obeys the professional", () => {
    expect(selectKneeInstrument({ previousIds: ["koos"], twistTrauma: true }).id).toBe("koos");
    expect(selectKneeInstrument({ previousIds: ["ikdc"], requested: "visa_p" }).id).toBe("visa_p");
  });
  it("reads the guided anamnesis", () => {
    const base = { painSubArea: ["front"], hadTwist: "anamnesis.trauma.no", hasLocalSwelling: "anamnesis.trauma.no", activityLevel: "anamnesis.activity.athlete", ageRange: "anamnesis.age.25_34" };
    expect(selectKneeInstrument(kneeContextFromAnamnesis(base)).id).toBe("visa_p");
    expect(selectKneeInstrument(kneeContextFromAnamnesis({ ...base, hadTwist: "anamnesis.trauma.yes" })).id).toBe("ikdc");
    expect(selectKneeInstrument(kneeContextFromAnamnesis({ ...base, painSubArea: ["front", "medial"] })).id).toBe("koos");
    expect(selectKneeInstrument(kneeContextFromAnamnesis(null)).id).toBe("koos");
  });
});

describe("IKDC and VISA-P scoring", () => {
  const best = (id: string, pick: (vals: number[]) => number, only?: string) => {
    const answers: Record<string, number> = {};
    for (const q of def(id).questions) {
      if (q.group && q.id !== only) continue;
      answers[q.id] = pick(q.options.map((o) => o.value));
    }
    return calculateQuestionnaireScore(def(id), answers);
  };
  it("IKDC: 18 scored items, raw maximum 87, 0–100", () => {
    expect(def("ikdc").questions).toHaveLength(18);
    const top = best("ikdc", (v) => Math.max(...v));
    expect(top.totalScore).toBe(87);
    expect(top.maxScore).toBe(87);
    expect(top.percentageScore).toBe(100);
    expect(best("ikdc", (v) => Math.min(...v)).percentageScore).toBe(0);
  });
  it("VISA-P: maximum 100 and item 8 counts once, by the chosen alternative", () => {
    const a = best("visa_p", (v) => Math.max(...v), "visa_p8a");
    expect(a.totalScore).toBe(100);
    expect(a.percentageScore).toBe(100);
    const c = best("visa_p", (v) => Math.max(...v), "visa_p8c");
    expect(c.totalScore).toBe(80);
    expect(c.percentageScore).toBe(80);
    expect(best("visa_p", (v) => Math.min(...v), "visa_p8b").percentageScore).toBe(0);
  });
});
