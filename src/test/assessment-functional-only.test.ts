import { describe, expect, it } from "vitest";
import {
  functionalOnlyLabel, hasClinicalReasoning, hypothesisOrClassification,
  isAssessmentIncomplete, isFunctionalOnly,
} from "@/lib/assessmentCompleteness";
import { getAssessmentHypothesis } from "@/lib/painConditions";

const manual = (extra: any = {}) => ({
  status: "completed",
  anamnesis_data: { manualEntry: true, chiefComplaint: "Dificuldade para levantar da cadeira" },
  diagnosis: null,
  ...extra,
});

describe("avaliação concluída sem hipótese", () => {
  it("fica completa e classificada como avaliação funcional", () => {
    const a = manual({ diagnosis: { manual: true, functionalOnly: true, hypothesis: functionalOnlyLabel("pt") } });
    expect(isAssessmentIncomplete(a)).toBe(false);
    expect(isFunctionalOnly(a)).toBe(true);
    expect(hasClinicalReasoning(a)).toBe(false);
    expect(hypothesisOrClassification(a, "pt")).toBe("Avaliação funcional sem hipótese preliminar");
  });

  it("vale para avaliações salvas antes da classificação existir", () => {
    expect(isAssessmentIncomplete(manual())).toBe(false);
    expect(isAssessmentIncomplete(manual({ diagnosis: { clinicalImpression: { overview: "x" } } }))).toBe(false);
    expect(hypothesisOrClassification(manual(), "pt")).toBe("Avaliação funcional sem hipótese preliminar");
  });

  it("aceita 60+ sem queixa de dor: exame funcional basta", () => {
    const a = { status: "completed", anamnesis_data: { completedInPerson: { at: "x" }, senior: { answers: {}, exam: { tugSeconds: 14.2 } } } };
    expect(isAssessmentIncomplete(a)).toBe(false);
  });

  it("continua incompleta só com dinamometria importada, sem anamnese", () => {
    const a = { status: "completed", anamnesis_data: { manualEntry: true, strengthTable: [{ left: 10, right: 12 }] }, diagnosis: { clinicalImpression: { overview: "x" } } };
    expect(isAssessmentIncomplete(a)).toBe(true);
  });

  it("resposta de link que ninguém concluiu em consulta não vira avaliação funcional", () => {
    const a = { status: "completed", anamnesis_data: { chiefComplaint: "Dor no joelho" }, diagnosis: null };
    expect(isFunctionalOnly(a)).toBe(false);
    expect(isAssessmentIncomplete(a)).toBe(true);
  });

  it("hipótese escrita ou gerada prevalece sobre a classificação", () => {
    const withAi = manual({ diagnosis: { hypothesis: "Síndrome do impacto" } });
    expect(isFunctionalOnly(withAi)).toBe(false);
    expect(hypothesisOrClassification(withAi, "pt")).toBe("Síndrome do impacto");
    const reviewed = manual({ final_hypothesis: "Lombalgia mecânica", diagnosis: { functionalOnly: true, hypothesis: functionalOnlyLabel("pt") } });
    expect(isFunctionalOnly(reviewed)).toBe(false);
    expect(hypothesisOrClassification(reviewed, "pt")).toBe("Lombalgia mecânica");
  });

  it("a classificação não entra como condição do paciente", () => {
    expect(getAssessmentHypothesis({ diagnosis: { functionalOnly: true, hypothesis: functionalOnlyLabel("pt") } } as any)).toBeUndefined();
  });
});
