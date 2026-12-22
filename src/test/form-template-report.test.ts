import { describe, expect, it } from "vitest";
import { normalizeSchema, type TemplateSchema } from "@/lib/formTemplate";
import { composeReport, draftKeepsFigures, draftableBlocks, fillPlaceholders, listItems, missingRequired, readReportLayout } from "@/lib/formTemplateReport";
import { assessmentDay, collectFacts, hasImportMapping, liveOrigins, planImport, suggestSource } from "@/lib/assessmentFactCatalog";
import { buildBrandedReportDoc } from "@/utils/formTemplateBrandedReport";

// Generic fixture: made-up fields only, never a stored form.
const schema: TemplateSchema = normalizeSchema({
  sections: [
    { id: "a", title: "Bloco A", fields: [
      { id: "sex", label: "Sexo", type: "radio", source: "patient.sex", options: [{ value: "female", label: "Feminino" }] },
      { id: "story", label: "Relato", type: "textarea", import: "assessment.complaint" },
      { id: "walk", label: "Caminhada", type: "number", unit: "s", import: "senior.tug_s" },
      { id: "hr", label: "Pulso", type: "number", unit: "bpm", import: "vitals.hr" },
      { id: "grip", label: "Aperto", type: "grid", cell: { type: "number", unit: "kgf" }, rows: [{ id: "t1", label: "1ª" }], columns: [{ id: "r", label: "Direita" }, { id: "l", label: "Esquerda" }], importCells: { "t1.r": "grip.right.trial1", "t1.l": "grip.left.trial1" } },
    ] },
    { id: "c", title: "Conclusões", aiExclude: true, fields: [{ id: "concl", label: "Conclusão", type: "textarea" }, { id: "goals", label: "Metas", type: "textarea", import: "plan.goals" }] },
  ],
  report: {
    title: "Documento", identity: ["Linha 1", "Linha 2"], issuerLine: "Cargo - {conselho}", theme: { primary: "#00654E", accent: "#B8A163" },
    blocks: [
      { id: "intro", template: "Dados {de_paciente}, colhidos em {data}." },
      { id: "story", heading: "Parte um", fields: ["story"] },
      { id: "tests", heading: "Parte dois", lead: "Caminhada:", fields: ["walk"], fixed: "Mede o deslocamento." },
      { id: "grip", heading: "Parte dois", lead: "Aperto:", fields: ["grip"] },
      { id: "concl", heading: "Fecho", fields: ["concl"], manual: true, required: true },
      { id: "goals", heading: "Metas", fields: ["goals"], style: "numbered", manual: true },
    ],
  },
});
const layout = readReportLayout(schema)!;
const ctx = { assessmentDate: "2026-12-17", lang: "pt" as const, patientName: "Pessoa Teste", sex: "female" };

describe("report blocks", () => {
  it("a template without a layout has no report", () => {
    expect(readReportLayout(normalizeSchema({ sections: [] }))).toBeNull();
    expect(layout.blocks).toHaveLength(6);
  });

  it("builds each block from the answers only; an unanswered block has no text and is not printed", () => {
    const blocks = composeReport(layout, schema, { walk: "17,3" }, null, ctx);
    const byId = Object.fromEntries(blocks.map((b) => [b.def.id, b]));
    expect(byId.intro.text).toBe("Dados da Sra. Pessoa Teste, colhidos em 17/12/2026.");
    expect(byId.tests.text).toBe("Mede o deslocamento. Caminhada: 17,3 s.");
    expect(byId.story.printed).toBe(false);
    expect(byId.grip.text).toBe("");
    expect(blocks.filter((b) => b.printed).map((b) => b.def.id)).toEqual(["intro", "tests"]);
  });

  it("the placeholder sentence disappears without the name instead of printing a broken phrase", () => {
    expect(fillPlaceholders("Dados {de_paciente}.", { assessmentDate: "2026-12-17" })).toBe("");
    expect(fillPlaceholders("Dados {de_paciente}.", { patientName: "Fulano", sex: "male" })).toBe("Dados do Sr. Fulano.");
  });

  it("the professional's text replaces the rule-built one, hiding removes the block, and restoring brings the answers back", () => {
    const responses = { walk: "17,3", concl: "Texto dele" };
    const edited = composeReport(layout, schema, responses, { blocks: { tests: { text: "Realizado em 17,3 segundos." }, concl: { hidden: true } } }, ctx);
    expect(edited.find((b) => b.def.id === "tests")).toMatchObject({ text: "Realizado em 17,3 segundos.", edited: true, printed: true });
    expect(edited.find((b) => b.def.id === "concl")).toMatchObject({ hidden: true, printed: false });
    const restored = composeReport(layout, schema, responses, { blocks: {} }, ctx);
    expect(restored.find((b) => b.def.id === "tests")!.edited).toBe(false);
  });

  it("a required block without text blocks the issue; typing it in the report or in the form releases it", () => {
    expect(missingRequired(composeReport(layout, schema, {}, null, ctx)).map((b) => b.def.id)).toEqual(["concl"]);
    expect(missingRequired(composeReport(layout, schema, { concl: "Texto" }, null, ctx))).toEqual([]);
    expect(missingRequired(composeReport(layout, schema, {}, { blocks: { concl: { text: "Direto no relatório" } } }, ctx))).toEqual([]);
  });

  it("only non-manual blocks with answers may be drafted, and a draft with a new figure is refused", () => {
    const blocks = composeReport(layout, schema, { walk: "17,3", story: "Dor ao subir escadas", concl: "Texto dele", goals: "Meta 1" }, null, ctx);
    expect(draftableBlocks(blocks).map((b) => b.id)).toEqual(["story", "tests"]);
    expect(draftKeepsFigures("Realizou o percurso em 17,3 segundos.", "Caminhada: 17,3 s.")).toBe(true);
    expect(draftKeepsFigures("Realizou o percurso em 17.3 segundos.", "Caminhada: 17,3 s.")).toBe(true);
    expect(draftKeepsFigures("Realizou em 17,3 segundos, acima de 12 segundos.", "Caminhada: 17,3 s.")).toBe(false);
  });

  it("list blocks take one item per line and drop typed markers", () => {
    expect(listItems("1. Um\n- Dois\n\n• Três")).toEqual(["Um", "Dois", "Três"]);
  });
});

describe("importing measured facts", () => {
  const assessment = {
    id: "as-1", created_at: "2026-12-18T01:30:00Z", pain_score: 3,
    anamnesis_data: {
      chiefComplaint: "Insegurança ao caminhar",
      senior: { exam: { hr: 72, tug: { seconds: 17.3 } } },
      strengthTable: [{ movement: "Preensão palmar", leftValue: "14", rightValue: "15" }],
      professionalPlan: { goals: [{ goal: "Melhorar transferências", test: "TUG" }, { goal: "Fortalecer", test: "" }] },
    },
  };
  const source = { assessmentId: "as-1", date: assessmentDay(assessment.created_at) };

  it("dates an evening visit on the Brazilian calendar day", () => {
    expect(source.date).toBe("2026-12-17");
  });

  it("collects only what was recorded", () => {
    const facts = collectFacts(assessment, { schooling_years: 11, marital_status: "widowed" });
    expect(facts).toMatchObject({ "senior.tug_s": 17.3, "vitals.hr": 72, "grip.left.trial1": 14, "grip.right.trial1": 15, "plan.goals": "Melhorar transferências\nFortalecer", "patient.schooling_years": 11, "patient.marital_status": "Viúvo(a)" });
    expect(facts["vitals.spo2"]).toBeUndefined();
    expect(facts["senior.sts5_s"]).toBeUndefined();
    expect(collectFacts(null, null)).toEqual({});
  });

  it("fills blank fields with the source day and never replaces what the professional typed", () => {
    expect(hasImportMapping(schema)).toBe(true);
    const facts = collectFacts(assessment, null);
    const plan = planImport(schema, { hr: "80" }, {}, facts, source);
    expect(plan.responses).toMatchObject({ hr: "80", walk: "17,3", story: "Insegurança ao caminhar", grip: { t1: { r: "15", l: "14" } } });
    expect(plan.origins.walk).toEqual({ assessmentId: "as-1", date: "2026-12-17", value: "17,3" });
    expect(plan.origins.hr).toBeUndefined();
    expect(plan.origins["grip.t1.r"].date).toBe("2026-12-17");
    expect(plan.filled).toBe(5);
  });

  it("an imported answer the professional changed loses its origin label and is not overwritten again", () => {
    const facts = collectFacts(assessment, null);
    const first = planImport(schema, {}, {}, facts, source);
    const changed = { ...first.responses, walk: "16" };
    expect(liveOrigins(changed, first.origins).walk).toBeUndefined();
    expect(liveOrigins(changed, first.origins).hr).toBeDefined();
    const again = planImport(schema, changed, first.origins, { ...facts, "senior.tug_s": 20, "vitals.hr": 75 }, { assessmentId: "as-2", date: "2026-12-20" });
    expect(again.responses.walk).toBe("16");
    expect(again.responses.hr).toBe("75");
    expect(again.origins.hr.date).toBe("2026-12-20");
  });

  it("suggests the most recent assessment and warns past 30 days", () => {
    const older = { ...assessment, id: "as-0", created_at: "2026-10-01T12:00:00Z" };
    expect(suggestSource([older, assessment], "2026-12-22")).toMatchObject({ assessment: { id: "as-1" }, stale: false });
    expect(suggestSource([older], "2026-12-22")).toMatchObject({ stale: true });
    expect(suggestSource([], "2026-12-22")).toBeNull();
  });
});

describe("issued document", () => {
  it("prints only the blocks with text, keeps long content flowing to new pages and does not mention AI", () => {
    const long = Array.from({ length: 60 }, (_, i) => `Frase número ${i + 1} do relato registrado na ficha.`).join(" ");
    const blocks = composeReport(layout, schema, { story: long, walk: "17,3", concl: "Fecho do profissional", goals: "Meta um\nMeta dois" }, null, ctx).filter((b) => b.printed);
    const doc = buildBrandedReportDoc({ layout, blocks, issuer: { name: "Profissional Teste", council: "Cargo - CREFITO 0", city: "Cidade" }, issuedOn: new Date(2026, 11, 22), compress: false });
    const all = doc.output();
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(all).toContain("(Parte dois)");
    expect(all).toContain("(Cargo - CREFITO 0)");
    expect(all).toContain("(60)");
    expect(all).toContain("(Cidade, 22 de dezembro de 2026.)");
    expect(all).not.toContain("(Aperto:)");
    expect(all).not.toMatch(/\bIA\b|intelig/i);
  });
});
