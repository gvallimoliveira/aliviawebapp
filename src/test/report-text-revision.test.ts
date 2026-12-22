import { describe, expect, it } from "vitest";
import { activeRevisions, revisableFields, revisionKeepsFacts, withApprovedRevisions, withReportText } from "@/lib/reportTextRevision";

const typed = {
  history: "Fez retirada de utero em 2010 e tem pressao alta. Dor no joelho esquerdo ha 3 meses.",
  medications: "bnik 8,mg",
  additionalClinicalNotes: "ok",
  chiefComplaint: "knee_pain",
};
const revised = "Histerectomia em 2010 e hipertensão arterial. Dor no joelho esquerdo há 3 meses.";

describe("revisão do texto para o relatório", () => {
  it("revisa só textos livres; medicamentos e campos de opção ficam fora", () => {
    expect(Object.keys(revisableFields(typed))).toEqual(["history"]);
    expect(revisableFields(null)).toEqual({});
  });

  it("aceita ortografia e termo técnico, recusa mudança de número, lado ou negação", () => {
    expect(revisionKeepsFacts(typed.history, revised)).toBe(true);
    expect(revisionKeepsFacts(typed.history, revised.replace("2010", "2011"))).toBe(false);
    expect(revisionKeepsFacts(typed.history, revised.replace("3 meses", "três meses"))).toBe(false);
    expect(revisionKeepsFacts(typed.history, revised.replace("esquerdo", "direito"))).toBe(false);
    expect(revisionKeepsFacts("Nega quedas. Toma losartana 50 mg.", "Relata quedas. Toma losartana 50 mg.")).toBe(false);
    expect(revisionKeepsFacts(typed.history, "Histerectomia.")).toBe(false);
    expect(revisionKeepsFacts(typed.history, "")).toBe(false);
  });

  it("guarda a revisão ao lado do texto digitado e só o relatório a usa", () => {
    const saved = withApprovedRevisions(typed, { history: revised }, "2026-12-21T12:00:00Z");
    expect(saved.history).toBe(typed.history);
    expect(activeRevisions(saved)).toEqual([{ key: "history", original: typed.history, revised }]);
    const report = withReportText(saved);
    expect(report.history).toBe(revised);
    expect(report.medications).toBe(typed.medications);
    expect(saved.history).toBe(typed.history);
  });

  it("revisão que muda um número nunca é gravada, mesmo aprovada", () => {
    const saved = withApprovedRevisions(typed, { history: revised.replace("2010", "2001") }, "2026-12-21T12:00:00Z");
    expect("reportText" in saved).toBe(false);
    expect(withReportText(saved)).toBe(saved);
  });

  it("texto digitado alterado depois desliga a revisão antiga", () => {
    const saved = withApprovedRevisions(typed, { history: revised }, "2026-12-21T12:00:00Z");
    const edited = { ...saved, history: `${typed.history} Piora ao subir escadas.` };
    expect(activeRevisions(edited)).toEqual([]);
    expect(withReportText(edited).history).toBe(edited.history);
  });

  it("voltar ao original remove o bloco e mantém o resto", () => {
    const saved = withApprovedRevisions(typed, { history: revised }, "2026-12-21T12:00:00Z");
    const restored = withApprovedRevisions(saved, {}, "2026-12-22T12:00:00Z");
    expect("reportText" in restored).toBe(false);
    expect(restored.history).toBe(typed.history);
    expect(restored.medications).toBe(typed.medications);
  });
});
