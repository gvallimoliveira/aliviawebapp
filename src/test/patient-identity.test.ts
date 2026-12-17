import { describe, it, expect } from "vitest";
import { belongsToPatient, buildPatientIdentity, normalizePersonName, officialPatientName } from "@/lib/patientIdentity";

// Caso real: o link 60+ foi respondido como "Carlos" e o cadastro tem o nome completo.
const carlos = buildPatientIdentity({
  name: "Carlos Alberto Vereza de Almeida",
  patientRecord: { id: "reg-carlos", full_name: "Carlos Alberto vereza de almeida" },
  assessments: [{ id: "a-link", patient_name: "Carlos" }],
});

describe("vínculo de registros ao prontuário", () => {
  it("programa do Agente ligado só pela avaliação aparece mesmo com o nome diferente", () => {
    expect(belongsToPatient({ patient_id: null, assessment_id: "a-link", patient_name: "Carlos Alberto vereza de almeida" }, carlos)).toBe(true);
    expect(belongsToPatient({ assessment_id: "a-link", patient_name: "Outro Nome Qualquer" }, carlos)).toBe(true);
  });

  it("programa ligado ao cadastro aparece seja qual for o nome gravado", () => {
    expect(belongsToPatient({ patient_id: "reg-carlos", patient_name: "C. Alberto" }, carlos)).toBe(true);
  });

  it("vínculo gravado de outro paciente nunca é vencido por nome igual", () => {
    expect(belongsToPatient({ patient_id: "reg-outro", patient_name: "Carlos" }, carlos)).toBe(false);
    expect(belongsToPatient({ assessment_id: "a-de-outro", patient_name: "Carlos" }, carlos)).toBe(false);
  });

  it("registro antigo sem vínculo vale por qualquer nome que a cadeia já usou", () => {
    expect(belongsToPatient({ patient_name: "Carlos" }, carlos)).toBe(true);
    expect(belongsToPatient({ patient_name: "  CARLOS  ALBERTO VEREZA DE ALMEIDA " }, carlos)).toBe(true);
    expect(belongsToPatient({ patient_name: "Carlos Alberto" }, carlos)).toBe(false);
    expect(belongsToPatient({ patient_name: "" }, carlos)).toBe(false);
  });

  it("sem cadastro, um registro com cadastro gravado não entra", () => {
    const semCadastro = buildPatientIdentity({ name: "Ana", assessments: [{ id: "a1", patient_name: "Ana" }] });
    expect(belongsToPatient({ patient_id: "reg-ana", patient_name: "Ana" }, semCadastro)).toBe(false);
    expect(belongsToPatient({ assessment_id: "a1" }, semCadastro)).toBe(true);
  });

  it("nome é comparado sem acento, caixa ou espaços repetidos", () => {
    expect(normalizePersonName(" João  da Silva. ")).toBe(normalizePersonName("joao da silva"));
  });

  it("o nome do cadastro é o oficial do prontuário", () => {
    expect(officialPatientName("Carlos Alberto vereza de almeida", "Carlos")).toBe("Carlos Alberto vereza de almeida");
    expect(officialPatientName("  ", "Carlos")).toBe("Carlos");
  });
});
