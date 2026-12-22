import { describe, expect, it } from "vitest";
import { auditCoherence, coherenceCorrection, coherenceFacts } from "@/lib/clinicalCoherence";

// Casos reais apontados pelo Guilherme (laudos 60+): o texto precisa bater com os campos.
const mary = {
  senior: { exam: { balance: { feetTogether: 1, semiTandem: 10 }, tug: { seconds: 17.3 }, sts5: { seconds: 18 } } },
  strengthTable: [{ movement: "Preensão palmar", leftValue: "16.6", rightValue: "19.4", leftTrials: [{ value: 16 }, { value: 16.6 }, { value: 17.2 }], rightTrials: [{ value: 19 }, { value: 19.4 }, { value: 19.8 }] }],
};
const audit = (text: string, data: unknown = mary, lang = "pt") => auditCoherence(text, coherenceFacts(data), lang);

describe("coerência entre texto e dados medidos", () => {
  it("acusa tempo de equilíbrio diferente do campo e informa o registrado", () => {
    const [issue, ...rest] = audit("No equilíbrio, manteve os pés juntos por 10 s e o semi-tandem por 10 s.");
    expect(rest).toHaveLength(0);
    expect(issue).toMatchObject({ kind: "balance_time", item: "feetTogether", recorded: "1 s" });
    expect(issue.excerpt).toContain("pés juntos");
  });

  it("aceita o texto fiel aos campos, com arredondamento e valor de referência citado", () => {
    expect(audit("Pés juntos sustentados por 1 s (abaixo de 10 s); semi-tandem por 10 s; tandem não testado. TUG de 17,3 s, acima do corte de 12 s. Sentar e levantar em 18 s.")).toEqual([]);
    expect(audit("TUG em 17 s.")).toEqual([]);
    // Tempo escrito antes da posição (redação real da IA).
    expect(audit("No equilíbrio estático, sustentou 1 s com pés juntos e 10 s em semitandem (posição tandem não documentada).")).toEqual([]);
    expect(audit("No equilíbrio, atingiu 10 s com pés juntos e semitandem.")[0]).toMatchObject({ kind: "balance_time", item: "feetTogether", recorded: "1 s" });
    expect(audit("No equilíbrio, atingiu 10 s com pés juntos e semitandem.")).toHaveLength(1);
  });

  it("acusa posição não registrada citada com tempo", () => {
    expect(audit("Tandem mantido por 10 s.")[0]).toMatchObject({ kind: "balance_untested", item: "tandem", recorded: "" });
  });

  it("não chama de dentro da referência sem o tandem sustentado, nem aceita a soma", () => {
    expect(audit("Equilíbrio estático dentro da referência.")[0]).toMatchObject({ kind: "balance_reference" });
    expect(audit("Semi-tandem dentro da referência.")[0]).toMatchObject({ kind: "balance_reference", item: "semiTandem" });
    expect(audit("Equilíbrio: 11 de 40 s.")[0]).toMatchObject({ kind: "balance_sum" });
    expect(audit("O equilíbrio não está dentro da referência.")).toEqual([]);
    const withTandem = { senior: { exam: { balance: { feetTogether: 10, semiTandem: 10, tandem: 12 } } } };
    expect(audit("Equilíbrio dentro da referência, com tandem por 12 s.", withTandem)).toEqual([]);
  });

  it("acusa 'tentativa única' e número de tentativas que os campos desmentem", () => {
    expect(audit("Preensão palmar em tentativa única.")[0]).toMatchObject({ kind: "trials", recorded: "E 3 · D 3" });
    expect(audit("Preensão palmar em duas tentativas.")[0]).toMatchObject({ kind: "trials" });
    expect(audit("Preensão palmar em 3 tentativas por mão.")).toEqual([]);
    // Valor consolidado, sem tentativas guardadas: afirmar tentativa única é inferência.
    const consolidated = { strengthTable: [{ movement: "Preensão palmar", leftValue: "16.6", rightValue: "19.4" }] };
    expect(audit("Preensão medida em tentativa única.", consolidated)[0]).toMatchObject({ kind: "trials" });
    expect(audit("Preensão: tentativas não documentadas.", consolidated)).toEqual([]);
  });

  it("acusa 'não documentado' sobre dado existente, sem confundir com outro assunto", () => {
    expect(audit("O TUG não foi documentado.")[0]).toMatchObject({ kind: "undocumented", item: "tug", recorded: "17,3 s" });
    expect(audit("Preensão: tentativas não documentadas.")[0]).toMatchObject({ kind: "undocumented", item: "trials" });
    expect(audit("TUG de 17,3 s, sem registro de quedas no período.")).toEqual([]);
    expect(audit("Tandem não testado.")).toEqual([]);
  });

  it("acusa valor e lado trocado da preensão", () => {
    expect(audit("Preensão palmar de 22 kgf à direita.")[0]).toMatchObject({ kind: "value", item: "grip" });
    expect(audit("Preensão palmar: direita 16,6 kgf e esquerda 19,4 kgf.").map((i) => i.kind)).toEqual(["side", "side"]);
    expect(audit("A preensão registrou 16,6 kgf à esquerda e 19,4 kgf à direita.")).toEqual([]);
    expect(audit("A preensão registrou 19,4 kgf à esquerda e 16,6 kgf à direita.").map((i) => i.kind)).toEqual(["side", "side"]);
    expect(audit("Preensão palmar: esquerda com melhor de 17,2 kgf e média de 16,6 kgf; direita 19,8 kgf, abaixo de 27 kgf, diferença de 2,6 kgf.")).toEqual([]);
  });

  it("fica calada quando os campos não guardam o dado", () => {
    const text = "Tandem por 8 s, TUG em 30 s e preensão de 12 kgf em tentativa única.";
    expect(audit(text, {})).toEqual([]);
    expect(audit("", mary)).toEqual([]);
  });

  it("lê inglês e espanhol e monta a instrução de correção", () => {
    const en = audit("Feet together held for 10 s. Grip strength from a single trial.", mary, "en");
    expect(en.map((i) => i.kind)).toEqual(["balance_time", "trials"]);
    expect(en[1].recorded).toBe("L 3 · R 3");
    expect(audit("Pies juntos por 10 s.", mary, "es")[0]).toMatchObject({ kind: "balance_time" });
    expect(coherenceCorrection(en)).toContain("recorded: 1 s");
    expect(coherenceCorrection([])).toBe("");
  });
});
