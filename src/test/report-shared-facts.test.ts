import { describe, it, expect } from "vitest";
import { buildAdmReport, currentDifference, reportIndicators } from "@/lib/assessmentReportData";
import { measuredTestNames } from "@/lib/professionalPlan";
import { professionalReportTerm } from "@/utils/professionalAssessmentReport";
import { describeRom, describeStrength, ROM_DEGREES_RULE } from "../../supabase/functions/_shared/objective-tests";

describe("mobilidade no laudo e na IA: só graus", () => {
  const rom = [{ joint: "Flexão de ombro", leftValue: "124", rightValue: "138" }];

  it("indicador da primeira página mostra a diferença em graus, sem percentual", () => {
    const anamnesis = { romTable: rom };
    const card = reportIndicators({ anamnesis, adm: buildAdmReport(anamnesis, "pt"), lang: "pt", preventive: true }).find((i) => i.key === "rom");
    expect(card?.value).toBe("14");
    expect(card?.suffix).toBe("°");
    expect(card?.label).not.toMatch(/assimetria/i);
  });

  it("com reaferição, a diferença atual usa a última medida de cada lado", () => {
    const anamnesis = { romTable: rom, romEntries: [{ id: "1", date: "2026-12-10", rows: [{ joint: "Flexão de ombro", leftValue: "132", rightValue: "" }] }] };
    const row = buildAdmReport(anamnesis, "pt").rows[0];
    expect(row.difference).toBe(14);
    expect(currentDifference(row)).toBe(6);
  });

  it("a IA recebe a diferença em graus e a regra que proíbe percentual na mobilidade", () => {
    const text = describeRom(rom) || "";
    expect(text).toContain("L/R difference 14°");
    expect(text).not.toContain("%");
    expect(ROM_DEGREES_RULE).toMatch(/Never convert them into a percentage/);
  });

  it("texto digitado com observação não vira diferença", () => {
    expect(describeRom([{ joint: "Flexão", leftValue: "90° com dor", rightValue: "120" }])).not.toContain("L/R difference");
  });
});

describe("força: mesma leitura para todas as funções de IA", () => {
  it("valor consolidado nunca vira número de tentativas", () => {
    const text = describeStrength([{ movement: "Extensão de joelho", leftValue: "34", rightValue: "28" }]) || "";
    expect(text).toContain("registered value 34 kgf; individual trials and mean not documented");
    expect(text).not.toMatch(/\d+ trial\(s\)/);
  });

  it("com tentativas registradas informa média, melhor e quantidade; o percentual segue na força", () => {
    const text = describeStrength([{ movement: "Extensão de joelho", leftValue: "34", leftTrials: [{ value: "32" }, { value: "36" }], rightValue: "28", rightTrials: [{ value: "28" }] }]) || "";
    expect(text).toContain("mean 34 kgf, best 36 kgf, 2 trial(s)");
    expect(text).toContain("L/R asymmetry (by mean): 18%");
  });
});

describe("plano: metas ligadas ao que foi medido", () => {
  it("sugere só testes com valor registrado, sem repetir", () => {
    expect(measuredTestNames({
      questionnaires: [{ questionnaireName: "KOOS", percentageScore: 62 }, { questionnaireName: "IKDC" }],
      rom: [{ joint: "Flexão de joelho", leftValue: "120", rightValue: "" }, { joint: "Extensão", leftValue: "", rightValue: "" }],
      strength: [{ movement: "Extensão de joelho", leftTrials: [{ value: "30" }] }, { movement: "Flexão de joelho" }],
      extra: ["TUG", "", "TUG"],
    })).toEqual(["KOOS", "Flexão de joelho", "Extensão de joelho", "TUG"]);
  });
});

describe("termo do relatório emitido por profissional", () => {
  it("é o mesmo texto aprovado nos três idiomas e não fala em geração por IA", () => {
    expect(professionalReportTerm(true, "pt")).toBe("Texto organizado com apoio da Aliv.iA e revisado pelo fisioterapeuta responsável. A decisão clínica é do profissional.");
    for (const lang of ["pt", "en", "es"]) expect(professionalReportTerm(false, lang)).not.toMatch(/IA\b|AI\b|inteligência|intelligence/);
  });
});
