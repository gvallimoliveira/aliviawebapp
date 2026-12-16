import { describe, it, expect } from "vitest";
import { buildAdmReport, dedupeSummary, reportIndicators, reportMeasure, reportOptionLabel, reportSigned, withoutMethodAcronym } from "@/lib/assessmentReportData";
import { councilLabel, isProfessionalAssessmentReport, professionalReportTerm, reportFooterLabel, sentenceCase } from "@/utils/professionalAssessmentReport";
import { generateAssessmentPdfBlob } from "@/utils/generatePdf";

const wrist = [
  { joint: "Flexão de punho", leftValue: "112.5", rightValue: "68.3" },
  { joint: "Extensão de punho", leftValue: "77.3", rightValue: "50.2" },
];

describe("laudo profissional: tabela de mobilidade", () => {
  it("sem reaferição: diferença em graus inteiros e percentual sobre o lado maior", () => {
    const adm = buildAdmReport({ romTable: wrist }, "pt");
    expect(adm.hasFollowUp).toBe(false);
    expect(adm.rows[0].base?.leftText).toBe("113°");
    expect(adm.rows[0].base?.rightText).toBe("68°");
    // 112,5° e 68,3° são impressos 113° e 68°: a diferença acompanha o que está impresso.
    expect(reportMeasure(adm.rows[0].difference, "°", "pt")).toBe("45°");
    expect(adm.rows[0].asymmetry).toBe(39);
  });

  it("com reaferição: última medida, ganho só do lado acometido e assimetria atual (era X%)", () => {
    const adm = buildAdmReport({ romTable: wrist, romEntries: [{ id: "m1", date: "2026-11-16", rows: [
      { joint: "Flexão de punho", leftValue: "112", rightValue: "73" },
      { joint: "Extensão de punho", leftValue: "77", rightValue: "61" },
    ] }] }, "pt");
    expect(adm.hasFollowUp).toBe(true);
    expect(adm.lastDay).toBe("2026-11-16");
    const ext = adm.rows[1];
    expect(ext.affected).toBe("right");
    expect(reportSigned(ext.gain, ext.unit, "pt")).toBe("+11°");
    expect(ext.asymmetry).toBe(21);
    expect(ext.previousAsymmetry).toBe(35);
    expect(adm.rows[0].asymmetry).toBe(35);
    expect(adm.rows[0].previousAsymmetry).toBe(39);
  });

  it("usa a última de várias reaferições, conta todas e não inventa o lado não reaferido", () => {
    const adm = buildAdmReport({ romTable: wrist, romEntries: [
      { id: "m2", date: "2026-12-01", rows: [{ joint: "Extensão de punho", leftValue: "", rightValue: "66" }] },
      { id: "m1", date: "2026-11-16", rows: [{ joint: "Extensão de punho", leftValue: "77", rightValue: "61" }] },
    ] }, "pt");
    expect(adm.followUpCount).toBe(2);
    const ext = adm.rows[1];
    expect(ext.last?.day).toBe("2026-12-01");
    expect(ext.last?.leftText).toBe("");
    expect(ext.carried).toBe(true);
    expect(ext.asymmetry).toBe(15);
    expect(adm.rows[0].last).toBeNull();
  });

  it("medida única (KEPT) fica sem lados e sem assimetria", () => {
    const adm = buildAdmReport({ romTable: [{ joint: "Déficit de extensão de joelho (KEPT)", leftValue: "", rightValue: "", singleValue: "5" }] }, "pt");
    expect(adm.rows[0].single).toBe(true);
    expect(adm.rows[0].base?.singleText).toBe("5°");
    expect(adm.rows[0].asymmetry).toBeNull();
    expect(adm.rows[0].affected).toBeNull();
  });

  it("vírgula decimal fora do inglês e texto digitado preservado", () => {
    expect(reportMeasure(12.5, " cm", "pt")).toBe("12,5 cm");
    expect(reportMeasure(12.5, " cm", "en")).toBe("12.5 cm");
    expect(buildAdmReport({ romTable: [{ joint: "Flexão", leftValue: "Normal", rightValue: "90° com dor" }] }, "pt").rows[0].base?.rightText).toBe("90° com dor");
  });
});

describe("laudo profissional: indicadores e textos", () => {
  it("mostra só o que foi medido, sem cartão de força não medida", () => {
    const anamnesis = { romTable: wrist, painScore: 5 };
    const list = reportIndicators({ anamnesis, painScore: 5, testResults: [{ questionnaireId: "quickdash", questionnaireName: "QuickDASH", percentageScore: 59, interpretation_pt: "Incapacidade moderada" }], adm: buildAdmReport(anamnesis, "pt"), lang: "pt", preventive: false });
    expect(list.map((i) => i.key)).toEqual(["pain", "questionnaire", "rom"]);
    expect(list[2].value).toBe("45");
    expect(list[2].suffix).toBe("°");
  });

  it("avaliação preventiva não mostra dor; força entra quando medida", () => {
    const anamnesis = { painScore: 0, strengthTable: [{ movement: "Extensão de joelho", leftValue: "34", rightValue: "28", unit: "kgf" }] };
    const list = reportIndicators({ anamnesis, adm: buildAdmReport(anamnesis, "pt"), lang: "pt", preventive: true });
    expect(list.map((i) => i.key)).toEqual(["strength"]);
    expect(list[0].value).toBe("18");
  });

  it("o resumo não repete a hipótese na primeira frase", () => {
    const hyp = "Rigidez e déficit de controle motor do punho direito";
    expect(dedupeSummary(`${hyp}. Dor moderada na face lateral do antebraço direito há 25 dias.`, hyp)).toBe("Dor moderada na face lateral do antebraço direito há 25 dias.");
    expect(dedupeSummary("Dor moderada no antebraço, com rigidez do punho, há 25 dias após a cirurgia.", hyp)).toContain("Dor moderada");
  });

  it("a sigla do método não aparece e rótulos de formulário viram resposta", () => {
    expect(withoutMethodAcronym("Há inibição motora (D.I.F.I) no punho.")).toBe("Há inibição motora no punho.");
    expect(withoutMethodAcronym("Déficit relevante segundo o modelo D.I.F.I.")).not.toMatch(/D\.I\.F\.I/);
    expect(reportOptionLabel("Nenhuma dessas")).toBe("Nenhuma");
    expect(sentenceCase("Nível de Dor (EVA)")).toBe("Nível de dor (EVA)");
  });
});

describe("laudo profissional: emissor, rodapé e termo", () => {
  const paula = { name: "Paula Mendes", crefito: "00000-F" };
  it("CREFITO acompanha o nome; outro conselho usa o próprio tipo", () => {
    expect(councilLabel(paula, "pt")).toBe("CREFITO 00000-F");
    expect(councilLabel({ name: "X", councilType: "CREF", councilNumber: "123" }, "pt")).toBe("CREF 123");
    expect(councilLabel({ name: "X" }, "pt")).toBe("");
  });

  it("rodapé por emissor", () => {
    expect(reportFooterLabel({ responsibleProfessional: paula }, "pt")).toBe("Elaborado por Paula Mendes com apoio da Aliv.iA");
    expect(reportFooterLabel({ clinicName: "Clínica X", responsibleProfessional: paula }, "pt")).toBe("Clínica X · Paula Mendes (CREFITO 00000-F) · Aliv.iA");
  });

  it("o termo atribui a revisão e a decisão ao fisioterapeuta, sem alegar hipótese da IA", () => {
    expect(professionalReportTerm(true, "pt")).toContain("revisado pelo fisioterapeuta responsável");
    expect(professionalReportTerm(false, "pt")).toContain("Texto organizado com apoio da Aliv.iA");
    expect(professionalReportTerm(false, "pt")).not.toContain("Hipóteses clínicas e sugestões");
  });

  it("autoavaliação pura mantém o modelo próprio", () => {
    const diagnosis = { hypothesis: "h", confidence: "high", summary: "s", disclaimer: "" };
    expect(isProfessionalAssessmentReport({ diagnosis, language: "pt", responsibleProfessional: { name: "G", platformResponsible: true } })).toBe(false);
    expect(isProfessionalAssessmentReport({ diagnosis, language: "pt" })).toBe(false);
    expect(isProfessionalAssessmentReport({ diagnosis, language: "pt", responsibleProfessional: paula })).toBe(true);
  });

  it("gera o laudo em pt, en e es com reaferição, medida única e plano", async () => {
    for (const language of ["pt", "en", "es"]) {
      const blob = await generateAssessmentPdfBlob({
        language, userName: "Paciente fictício", assessmentDate: "2026-10-19T15:00:00Z", responsibleProfessional: paula,
        finalHypothesis: "Hipótese fictícia definida pelo profissional",
        diagnosis: { hypothesis: "Dados fictícios", confidence: "high", summary: "Dados fictícios. Validação do laudo.", reasoning: "Texto fictício.\n\nSegundo parágrafo fictício.", disclaimer: "" },
        anamnesisData: { chiefComplaint: "Fictício", painScore: 4, romTable: [...wrist, { joint: "KEPT", leftValue: "", rightValue: "", singleValue: "5" }], romEntries: [{ id: "m1", date: "2026-11-16", rows: [{ joint: "Extensão de punho", leftValue: "77", rightValue: "61" }] }] } as never,
        treatmentPlan: { phases: [{ id: "short_term", duration: "2 semanas", goal: "Fictício", focus: "Fictício", exercises: [{ name: "Exercício fictício", description: "Descrição", sets: "3", reps: "10", frequency: "diária", category: "mobility" }] }], generalGuidelines: ["Fictício"], progressionCriteria: "Fictício", disclaimer: "" },
      });
      expect(blob.size).toBeGreaterThan(20000);
    }
  });
});
