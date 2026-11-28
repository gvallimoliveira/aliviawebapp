import { describe, expect, it } from "vitest";
import { selectKneeInstrument, kneeContextFromAnamnesis } from "@/lib/kneeQuestionnaireSelection";
import { questionnaires, getApplicableQuestionnaires, getFunctionalQuestionnaires, calculateQuestionnaireScore } from "@/data/questionnaireData";

const kneeIds = (ids: string[]) => ids.filter((id) => ["koos", "ikdc", "visa_p", "kujala"].includes(id));
const def = (id: string) => questionnaires.find((q) => q.id === id)!;

describe("one knee instrument per assessment", () => {
  it("never stacks KOOS, IKDC, VISA-P and Kujala for the same knee", () => {
    for (const knee of [undefined, "koos", "ikdc", "visa_p", "kujala"] as const) {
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
  it("uses VISA-P for patellar tendon reports or anterior load pain in athletes", () => {
    expect(selectKneeInstrument({ text: "Tendinopatia patelar em atleta de vôlei" }).id).toBe("visa_p");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true, athlete: true }).id).toBe("visa_p");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true, athlete: true, over55: true }).id).toBe("koos");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true, athlete: true, twistTrauma: true }).id).toBe("ikdc");
  });
  it("uses Kujala for patellofemoral reports and other anterior knee pain under 55", () => {
    expect(selectKneeInstrument({ text: "Dor femoropatelar ao descer escadas" }).id).toBe("kujala");
    expect(selectKneeInstrument({ text: "Condromalácia patelar bilateral" }).id).toBe("kujala");
    expect(selectKneeInstrument({ text: "Luxação da patela há 2 anos", twistTrauma: true }).id).toBe("kujala");
    expect(selectKneeInstrument({ anteriorOnly: true, active: true }).id).toBe("kujala");
    expect(selectKneeInstrument({ anteriorOnly: true, active: false }).id).toBe("kujala");
    expect(selectKneeInstrument({ anteriorOnly: true, athlete: true, swelling: true }).id).toBe("kujala");
    expect(selectKneeInstrument({ anteriorOnly: true, over55: true }).id).toBe("koos");
    expect(selectKneeInstrument({ anteriorOnly: true, twistTrauma: true }).id).toBe("ikdc");
    // Named structures and osteoarthritis outrank a patellofemoral mention.
    expect(selectKneeInstrument({ text: "Condromalácia após reconstrução do LCA" }).id).toBe("ikdc");
    expect(selectKneeInstrument({ text: "Artrose femoropatelar" }).id).toBe("koos");
    expect(selectKneeInstrument({ text: "Tendinopatia patelar com dor anterior do joelho" }).id).toBe("visa_p");
  });
  it("repeats the previous instrument on reassessment and obeys the professional", () => {
    expect(selectKneeInstrument({ previousIds: ["koos"], twistTrauma: true }).id).toBe("koos");
    expect(selectKneeInstrument({ previousIds: ["ikdc"], requested: "visa_p" }).id).toBe("visa_p");
  });
  it("reads the guided anamnesis", () => {
    const base = { painSubArea: ["front"], hadTwist: "anamnesis.trauma.no", hasLocalSwelling: "anamnesis.trauma.no", activityLevel: "anamnesis.activity.athlete", ageRange: "anamnesis.age.25_34" };
    expect(selectKneeInstrument(kneeContextFromAnamnesis(base)).id).toBe("visa_p");
    expect(selectKneeInstrument(kneeContextFromAnamnesis({ ...base, hadTwist: "anamnesis.trauma.yes" })).id).toBe("ikdc");
    expect(selectKneeInstrument(kneeContextFromAnamnesis({ ...base, activityLevel: "anamnesis.activity.regular" })).id).toBe("kujala");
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
  it("Kujala: 13 items with the original weights, maximum 100", () => {
    expect(def("kujala").questions.map((q) => Math.max(...q.options.map((o) => o.value)))).toEqual([5, 5, 5, 10, 5, 10, 10, 10, 10, 10, 10, 5, 5]);
    const top = best("kujala", (v) => Math.max(...v));
    expect(top.totalScore).toBe(100);
    expect(top.maxScore).toBe(100);
    expect(top.percentageScore).toBe(100);
    expect(best("kujala", (v) => Math.min(...v)).percentageScore).toBe(0);
    // Second-best answer on every item: 3+3+3+8+4+8+7+8+8+8+6+3+3 = 72.
    const second = best("kujala", (v) => [...v].sort((a, b) => b - a)[1]);
    expect(second.totalScore).toBe(72);
    expect(second.percentageScore).toBe(72);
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
