import { describe, it, expect } from "vitest";
import { dedupeSummary, stripColumnWidths, tidyTypedText } from "@/lib/assessmentReportData";
import { agreedSex, knownSex } from "@/lib/patientSex";
import { wholeDegrees, describeRom, WHOLE_DEGREES_RULE } from "../../supabase/functions/_shared/objective-tests";
import { buildMeasurementEvolutionBlock } from "../../supabase/functions/_shared/measurementEvolution";
import { CERTAINTY_PRESERVATION_RULE, CLINICAL_HYPOTHESIS_POLICY } from "../../supabase/functions/_shared/clinical-hypothesis-policy";

describe("laudo: resumo sem repetir a hipótese", () => {
  const hyp = "Possível tendinopatia do manguito rotador direito";
  it("primeira linha igual à hipótese não é impressa", () => {
    expect(dedupeSummary(`${hyp}\nDor ao elevar o braço há 3 meses.`, hyp)).toBe("Dor ao elevar o braço há 3 meses.");
    expect(dedupeSummary(`${hyp}.\n\nDor ao elevar o braço.`, hyp)).toBe("Dor ao elevar o braço.");
  });
  it("resumo que é só a hipótese fica vazio; texto diferente é mantido", () => {
    expect(dedupeSummary(hyp, hyp)).toBe("");
    expect(dedupeSummary("Dor ao elevar o braço há 3 meses.", hyp)).toBe("Dor ao elevar o braço há 3 meses.");
  });
});

describe("laudo: texto digitado", () => {
  it("tira o espaço antes de vírgula e ponto, sem mexer no conteúdo", () => {
    expect(tidyTypedText("Dor no ombro , piora ao elevar o braço .")).toBe("Dor no ombro, piora ao elevar o braço.");
    expect(tidyTypedText("Dor 7,5 e déficit de .5 kg")).toBe("Dor 7,5 e déficit de .5 kg");
    expect(tidyTypedText("Sem alterações.")).toBe("Sem alterações.");
  });
});

describe("laudo: faixa de dados", () => {
  it("o nome do fisioterapeuta recebe a largura de que precisa e o total não muda", () => {
    // Paciente, Data, Região, Fisioterapeuta (mm que cada texto pede)
    const widths = stripColumnWidths([58, 30, 52, 74], 170, [1, 3, 0, 2]);
    expect(widths[3]).toBeGreaterThanOrEqual(74);
    expect(widths[1]).toBeGreaterThanOrEqual(30);
    expect(widths.reduce((s, w) => s + w, 0)).toBeCloseTo(170, 5);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(28);
    // Paciente e Região dividem o que sobra na proporção do que falta a cada um.
    expect(widths[0]).toBeGreaterThan(widths[2]);
  });
  it("com textos curtos a sobra é repartida em proporção", () => {
    const widths = stripColumnWidths([30, 30, 30, 45], 170, [1, 3, 0, 2]);
    expect(widths[3]).toBeGreaterThan(widths[0]);
    expect(widths.reduce((s, w) => s + w, 0)).toBeCloseTo(170, 5);
  });
});

describe("redação da IA: graus inteiros como na tabela", () => {
  it("número isolado vira grau inteiro; texto com unidade ou observação fica como digitado", () => {
    expect(wholeDegrees("68.3")).toBe("68°");
    expect(wholeDegrees("112,5°")).toBe("113°");
    expect(wholeDegrees("12 cm")).toBe("12 cm");
    expect(wholeDegrees("90° com dor")).toBe("90° com dor");
    expect(wholeDegrees("")).toBe("—");
  });
  it("a tabela de mobilidade enviada à IA não leva decimais", () => {
    const text = describeRom([{ joint: "Flexão de punho", leftValue: "112.5", rightValue: "68.3" }]) || "";
    expect(text).toContain("L 113° | R 68°");
    expect(text).not.toMatch(/\d[.,]\d°?\s*\|/);
  });
  it("reaferições datadas saem em graus inteiros; medidas em cm mantêm a casa decimal", () => {
    const block = buildMeasurementEvolutionBlock({
      rom: [
        { movement: "Flexão de punho", points: [{ date: "2026-10-19", source: "assessment", left: 112.5, right: 68.3 }, { date: "2026-12-10", source: "entry", right: 80 }] },
        { movement: "Lunge", unit: "cm", points: [{ date: "2026-10-19", source: "assessment", left: 9.5, right: 7.5 }, { date: "2026-12-10", source: "entry", left: 10, right: 9 }] },
      ],
      strength: [],
    });
    expect(block).toContain("R 68° → 80° (+12°)");
    expect(block).not.toContain("68.3");
    expect(block).toContain("7.5 cm → 9 cm (+1.5 cm)");
  });
  it("a regra fixa proíbe graus decimais", () => {
    expect(WHOLE_DEGREES_RULE).toMatch(/whole number of degrees/);
  });
});

describe("redação da IA: grau de certeza do fisioterapeuta", () => {
  it("a regra vale para todo texto que usa a política da hipótese", () => {
    expect(CERTAINTY_PRESERVATION_RULE).toContain('"possível"');
    expect(CERTAINTY_PRESERVATION_RULE).toMatch(/indicativo de/);
    expect(CLINICAL_HYPOTHESIS_POLICY).toContain(CERTAINTY_PRESERVATION_RULE);
  });
});

describe("redação da IA: sexo do paciente", () => {
  it("lê a resposta da avaliação e o valor do cadastro", () => {
    expect(knownSex("anamnesis.sex.female")).toBe("female");
    expect(knownSex("anamnesis.sex.male")).toBe("male");
    expect(knownSex("female")).toBe("female");
    expect(knownSex("Masculino")).toBe("male");
  });
  it("sem informação, 'outro', 'prefiro não informar' ou homônimos em conflito: texto neutro", () => {
    expect(knownSex("other")).toBeUndefined();
    expect(knownSex("prefer_not")).toBeUndefined();
    expect(knownSex(null)).toBeUndefined();
    expect(agreedSex(["female", null])).toBe("female");
    expect(agreedSex(["female", "male"])).toBeUndefined();
    expect(agreedSex([null])).toBeUndefined();
  });
});
