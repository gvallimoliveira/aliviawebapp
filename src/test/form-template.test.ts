import { describe, expect, it } from "vitest";
import {
  ageOn, answersAsText, computeValue, countAnswered, detailKey, fieldEntry, filledSections, gridFooterValue, normalizeSchema, prefillFromPatient,
  type TemplateSchema,
} from "@/lib/formTemplate";

// Generic fixture: the engine is tested with made-up fields, never with a real form.
const schema: TemplateSchema = normalizeSchema({
  sections: [
    { id: "a", title: "Bloco A", fields: [
      { id: "name", label: "Nome", type: "text", source: "patient.full_name" },
      { id: "birth", label: "Nascimento", type: "date", source: "patient.birth_date" },
      { id: "age", label: "Idade", type: "computed", unit: "anos", compute: { op: "age", of: ["birth"] } },
      { id: "fall", label: "Caiu?", type: "boolean", detail: { label: "Quando?", when: ["yes"] } },
      { id: "risk", label: "Riscos", type: "checkbox", options: [{ value: "x", label: "Xis" }, { value: "y", label: "Ípsilon" }] },
      { id: "pain", label: "Escala", type: "scale", min: 0, max: 10 },
      { id: "files", label: "Arquivos", type: "attachment" },
    ] },
    { id: "b", title: "Bloco B", group: "Grupo", fields: [
      { id: "grip", label: "Preensão", type: "grid", cell: { type: "number", unit: "kgf" },
        rows: [{ id: "t1", label: "1ª" }, { id: "t2", label: "2ª" }, { id: "t3", label: "3ª" }],
        columns: [{ id: "r", label: "Direita" }, { id: "l", label: "Esquerda" }],
        footer: [{ id: "mean", label: "Média", op: "mean", decimals: 1 }] },
      { id: "avg", label: "Média de dois", type: "computed", compute: { op: "mean", of: ["grip.t1.r", "grip.t2.r"], decimals: 1 } },
    ] },
    { id: "c", title: "Conclusões", aiExclude: true, fields: [{ id: "concl", label: "Conclusão", type: "textarea" }] },
  ],
});

describe("form templates: computed values", () => {
  it("age counts whole years completed on the assessment day", () => {
    expect(ageOn("1950-06-15", "2026-06-14")).toBe(75);
    expect(ageOn("1950-06-15", "2026-06-15")).toBe(76);
    expect(ageOn("", "2026-06-15")).toBeNull();
    expect(ageOn("2030-01-01", "2026-06-15")).toBeNull();
    expect(computeValue(schema.sections[0].fields[2], { birth: "1946-12-12" }, { assessmentDate: "2026-12-11" })).toBe(79);
  });

  it("mean of the attempts ignores empty cells, accepts decimal comma and stays empty with no attempt", () => {
    const grip = schema.sections[1].fields[0];
    const responses = { grip: { t1: { r: "20", l: "18,5" }, t2: { r: "22" }, t3: { r: "", l: "19,5" } } };
    expect(gridFooterValue(grip, responses, "mean", "r")).toBe(21);
    expect(gridFooterValue(grip, responses, "mean", "l")).toBe(19);
    expect(gridFooterValue(grip, {}, "mean", "r")).toBeNull();
    expect(computeValue(schema.sections[1].fields[1], responses)).toBe(21);
  });
});

describe("form templates: what is printed and what is sent", () => {
  const responses = {
    name: "Pessoa Teste", birth: "1946-12-12", fall: "yes", [detailKey("fall")]: "mês passado", risk: ["y"], pain: 0,
    files: [{ path: "p/1", name: "exame.pdf" }], grip: { t1: { r: "20" } }, concl: "Texto do profissional",
  };

  it("leaves empty fields and empty sections out, and keeps a zero that was answered", () => {
    const sections = filledSections(schema, { pain: 0 }, { assessmentDate: "2026-12-11" });
    expect(sections).toHaveLength(1);
    expect(sections[0].entries.map((e) => e.field.id)).toEqual(["pain"]);
    expect(sections[0].entries[0].value).toBe("0/10");
    expect(filledSections(schema, {}, {})).toEqual([]);
  });

  it("prints choices by their labels, the detail beside them and the computed row of a grid", () => {
    expect(fieldEntry(schema.sections[0].fields[3], responses)).toMatchObject({ value: "Sim", detail: { label: "Quando?", text: "mês passado" } });
    expect(fieldEntry(schema.sections[0].fields[4], responses)?.value).toBe("Ípsilon");
    const grid = fieldEntry(schema.sections[1].fields[0], responses)!.grid!;
    expect(grid.rows).toEqual([{ label: "1ª", cells: ["20", ""] }, { label: "Média", computed: true, cells: ["20,0", ""] }]);
  });

  it("the text sent for suggestions carries no patient name, no excluded section and no file content", () => {
    const text = answersAsText(schema, responses, { assessmentDate: "2026-12-11" });
    expect(text).toContain("Caiu?: Sim");
    expect(text).toContain("Idade: 79 anos");
    expect(text).not.toContain("Pessoa Teste");
    expect(text).not.toContain("Texto do profissional");
    expect(text).not.toContain("exame.pdf");
  });

  it("prefill copies from the patient record once and never overwrites an answer", () => {
    expect(prefillFromPatient(schema, {}, { full_name: "Ana", birth_date: "1950-01-01" })).toEqual({ name: "Ana", birth: "1950-01-01" });
    expect(prefillFromPatient(schema, { name: "Outra" }, { full_name: "Ana" }).name).toBe("Outra");
  });

  it("counts answered fields without the computed ones", () => {
    expect(countAnswered(schema, { pain: 3, concl: "x" }, {})).toEqual({ answered: 2, total: 8 });
  });

  it("a malformed template is reduced to what can be rendered", () => {
    const safe = normalizeSchema({ sections: [{ id: "s", title: "S", fields: [{ id: "ok", label: "Ok", type: "text" }, { id: "ok", label: "Dup", type: "text" }, { id: "g", label: "G", type: "grid" }, { id: "z", label: "Z", type: "unknown" }] }, { title: "sem id" }] });
    expect(safe.sections).toHaveLength(1);
    expect(safe.sections[0].fields.map((f) => f.id)).toEqual(["ok"]);
  });
});
