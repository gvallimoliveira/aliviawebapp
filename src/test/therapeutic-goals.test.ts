import { describe, expect, it } from "vitest";
import { suggestGoals, goalFinding, goalLine } from "@/lib/therapeuticGoals";
import { readProfessionalPlan, PLAN_GOAL_LIMIT, fallbackImpressionObjectives } from "@/lib/professionalPlan";
import { buildCareSnapshot } from "@/lib/patientCareSnapshot";
import { buildPatientProfileBlock, cleanPatientProfile, profileAge } from "@/lib/patientProfile";
import { auditCoherence, coherenceFacts } from "@/lib/clinicalCoherence";

// Marina Duarte (fictícia), 60+: TUG e sentar e levantar acima da referência, pés juntos abaixo, queda no ano.
const marina = {
  purpose: "prevention", sex: "female",
  senior: {
    answers: { falls12m: "1_3" },
    exam: { tug: { seconds: 17.3 }, sts5: { seconds: 50.2 }, balance: { feetTogether: 4, semiTandem: 10 }, environment: ["rugs", "night_light"] },
  },
  strengthTable: [{ movement: "Preensão palmar", leftValue: "14", rightValue: "15" }],
};
const ctx = { lang: "pt" as const };

describe("objetivos terapêuticos ligados aos achados", () => {
  it("sugere só a partir do que foi medido e fora da referência, com o número do campo", () => {
    const list = suggestGoals(marina, ctx);
    const byRef = Object.fromEntries(list.map((s) => [s.ref, s]));
    expect(byRef["senior:sts5"]).toMatchObject({ test: "Sentar e levantar 5x", value: "50,2 s" });
    expect(byRef["senior:tug"].value).toBe("17,3 s");
    expect(byRef["senior:balance"].value).toBe("Pés juntos: 4 s");
    expect(byRef["senior:grip"].value).toBe("15 kgf");
    expect(byRef["senior:falls"].value).toBe("1 a 3 vezes");
    expect(byRef["senior:environment"].value).toBe("2 barreiras registradas");
    // Avaliação preventiva não sugere meta de dor; nada sobre o que não foi medido.
    expect(list.some((s) => s.ref === "pain")).toBe(false);
  });

  it("não sugere teste dentro da referência nem inventa meta sem dado", () => {
    const ok = { senior: { answers: { falls12m: "none" }, exam: { tug: { seconds: 9 }, balance: { feetTogether: 10, semiTandem: 10, tandem: 10 } } } };
    expect(suggestGoals(ok, ctx)).toEqual([]);
    expect(suggestGoals({}, ctx)).toEqual([]);
    expect(suggestGoals(null, ctx)).toEqual([]);
  });

  it("avaliação com dor sugere dor, função, mobilidade e força com os valores registrados", () => {
    const knee = {
      painScore: 7, painRegions: ["left_knee"],
      romTable: [{ joint: "Flexão de joelho", leftValue: "90", rightValue: "120" }],
      strengthTable: [{ movement: "Extensão de joelho", leftValue: "12", rightValue: "18" }],
    };
    const list = suggestGoals(knee, { lang: "pt", testResults: [{ questionnaireId: "koos", questionnaireName: "KOOS", percentageScore: 54 }] });
    expect(list.map((s) => s.ref)).toEqual(["pain", "q:koos", "rom:Flexão de joelho", "strength:Extensão de joelho"]);
    expect(list[0].value).toBe("7/10");
    expect(list[1].value).toBe("54%");
    expect(list[2].value).toBe("E 90° · D 120°");
    expect(list[3].value).toBe("E 12 kgf · D 18 kgf");
  });

  it("o valor ao lado da meta acompanha o campo: medida corrigida muda a linha, campo apagado some", () => {
    const goal = { goal: "Melhorar a mobilidade", test: "TUG", ref: "senior:tug" };
    expect(goalLine(goal, marina, ctx)).toBe("Melhorar a mobilidade · Teste: TUG (17,3 s)");
    const corrected = { ...marina, senior: { ...marina.senior, exam: { ...marina.senior.exam, tug: { seconds: 11 } } } };
    // Dentro da referência deixa de ser sugerido, mas a meta escolhida continua mostrando o valor atual.
    expect(suggestGoals(corrected, ctx).some((s) => s.ref === "senior:tug")).toBe(false);
    expect(goalLine(goal, corrected, ctx)).toBe("Melhorar a mobilidade · Teste: TUG (11 s)");
    expect(goalLine(goal, {}, ctx)).toBe("Melhorar a mobilidade · Teste: TUG");
    expect(goalFinding(undefined, marina, ctx)).toBe("");
    expect(goalLine({ goal: "Ganhar mobilidade: Flexão de joelho", test: "Flexão de joelho", ref: "rom:Flexão de joelho" }, { romTable: [{ joint: "Flexão de joelho", leftValue: "90", rightValue: "120" }] }, ctx)).toBe("Ganhar mobilidade: Flexão de joelho (E 90° · D 120°)");
    expect(goalLine({ goal: "Subir escadas sem apoio", test: "" }, marina, ctx)).toBe("Subir escadas sem apoio");
  });

  it("o plano guarda a origem da meta e mantém o limite de cinco", () => {
    const plan = readProfessionalPlan({ goals: Array.from({ length: 8 }, (_, i) => ({ goal: `Meta ${i}`, test: "TUG", ref: i === 0 ? "senior:tug" : undefined })) });
    expect(PLAN_GOAL_LIMIT).toBe(5);
    expect(plan.goals).toHaveLength(5);
    expect(plan.goals[0]).toEqual({ goal: "Meta 0", test: "TUG", ref: "senior:tug" });
    expect(plan.goals[1]).toEqual({ goal: "Meta 1", test: "TUG" });
    // Plano antigo, sem origem, continua lido.
    expect(readProfessionalPlan({ goals: [{ goal: "Andar sem bengala", test: "" }] }).goals).toEqual([{ goal: "Andar sem bengala", test: "" }]);
  });

  it("metas preenchidas substituem a lista genérica sem apagar o histórico", () => {
    const objectives = ["mobilidade", "força"];
    expect(fallbackImpressionObjectives({ goals: [{ goal: "Subir escadas", test: "TUG" }] }, objectives)).toEqual([]);
    expect(objectives).toEqual(["mobilidade", "força"]);
    for (const plan of [null, {}, { phase: "1", goals: [] }, { goals: [{ goal: " ", test: "TUG" }] }]) {
      expect(fallbackImpressionObjectives(plan, objectives)).toEqual(["Mobilidade", "Força"]);
    }
    expect(fallbackImpressionObjectives({}, [null, 42, "", "  mobilidade  "])).toEqual(["Mobilidade"]);
  });

  it("a aba Hoje do paciente mostra só as metas escolhidas, sem número", () => {
    const row = { id: "a1", professional_id: "p1", created_at: "2026-12-17T12:00:00Z", anamnesis_data: { ...marina, professionalPlan: { goals: [{ goal: "Melhorar o equilíbrio em pé", test: "Equilíbrio em 4 posições", ref: "senior:balance" }] } } };
    expect(buildCareSnapshot(row, "pt")!.goals).toEqual([{ goal: "Melhorar o equilíbrio em pé", test: "Equilíbrio em 4 posições" }]);
    expect(buildCareSnapshot({ ...row, anamnesis_data: marina }, "pt")!.goals).toEqual([]);
  });
});

describe("cadastro na impressão clínica", () => {
  it("envia só o que foi preenchido e a idade exata no dia da avaliação", () => {
    const block = buildPatientProfileBlock({ birth_date: "1942-03-10", occupation: "Professora aposentada", schooling_years: 11, marital_status: "widowed", living_situation: "Mora com a filha", birthplace: "" }, "2026-12-17");
    expect(block).toContain("84 years");
    expect(block).toContain("Professora aposentada");
    expect(block).toContain("11 year(s)");
    expect(block).toContain("widowed");
    expect(block).toContain("Mora com a filha");
    expect(block).not.toContain("Place of birth");
  });

  it("cadastro em branco não cria bloco e valores inválidos somem", () => {
    expect(buildPatientProfileBlock({}, "2026-12-17")).toBe("");
    expect(buildPatientProfileBlock(null, "2026-12-17")).toBe("");
    expect(cleanPatientProfile({ birth_date: "10/03/1942", marital_status: "outro", schooling_years: 99, full_name: "Marina", email: "m@x.com" })).toEqual({});
    expect(profileAge({ birthDate: "1942-12-18" }, "2026-12-17")).toBe(83);
  });

  it("acusa idade diferente da registrada, sem confundir com tempo de queixa", () => {
    const facts = coherenceFacts({}, { age: 84 });
    const audit = (text: string) => auditCoherence(text, facts, "pt");
    expect(audit("Paciente de 74 anos, professora aposentada.")[0]).toMatchObject({ kind: "value", item: "age", recorded: "84 anos" });
    expect(audit("Paciente atendida, com 84 anos, viúva.")).toEqual([]);
    expect(audit("Paciente com 10 anos de dor lombar, piora há 2 anos.")).toEqual([]);
    expect(audit("Paciente com dor no joelho há 12 anos.")).toEqual([]);
    expect(audit("Idosa de 84 anos de idade.")).toEqual([]);
    expect(audit("Tem 80 anos de idade.")).toHaveLength(1);
    // Sem nascimento conhecido a regra fica calada.
    expect(auditCoherence("Paciente de 74 anos.", coherenceFacts({}), "pt")).toEqual([]);
  });
});

describe("novos campos do 60+ na impressão clínica", () => {
  it("envia Katz e MEEM já somados, só quando completos, e o estado geral marcado", async () => {
    const { buildSeniorContext } = await import("../../supabase/functions/generate-clinical-impression/seniorContext");
    const { KATZ_DEF, MEEM_DOMAINS } = await import("@/lib/seniorInstruments");
    const katz = Object.fromEntries(KATZ_DEF.items.map((item, i) => [item.id, item.levels[i === 0 ? item.levels.length - 1 : 0].value]));
    const domains = Object.fromEntries(MEEM_DOMAINS.map((d) => [d.id, d.max]));
    const exam = { rr: 18, general: { lucid: true }, auscultation: "Murmúrio vesicular presente.", rooms: { bathroom: "Sem barras no box." }, katz, cognitive: { instrument: "meem", domains } };
    const full = buildSeniorContext({ senior: { answers: {}, exam } }, { schoolingYears: 11 });
    const expected = KATZ_DEF.items.reduce((sum, item, i) => sum + item.levels[i === 0 ? item.levels.length - 1 : 0].points, 0);
    expect(full).toContain(`"katz":{"total":${expected}`);
    expect(full).toContain('"meemTotal":30');
    expect(full).toContain('"meemCut":');
    expect(full).toContain('"rr":18');
    expect(full).toContain("Sem barras no box.");
    // Instrumento incompleto não gera total; sem escolaridade não há corte do MEEM.
    const partial = buildSeniorContext({ senior: { answers: {}, exam: { katz: { [KATZ_DEF.items[0].id]: KATZ_DEF.items[0].levels[0].value }, cognitive: { instrument: "meem", domains } } } });
    expect(partial).not.toContain('"katz":{"total"');
    expect(partial).not.toContain('"meemCut"');
  });
});
