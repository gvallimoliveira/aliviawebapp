import { describe, it, expect } from "vitest";
import { groupPatients } from "@/lib/patientGrouping";
import { manualDraftScope, registrationIdOrNull } from "@/lib/manualDraftScope";
import { buildPatientIdentity, belongsToPatient } from "@/lib/patientIdentity";

const reg = (id: string, full_name: string, email: string | null = null) => ({ id, full_name, email, created_at: "2026-01-01T00:00:00Z" });
const assessment = (id: string, patient_name: string | null, patient_email: string | null, patient_id: string | null = null, created_at = "2026-02-01T00:00:00Z") =>
  ({ id, patient_name, patient_email, patient_id, created_at });
const ids = (g: any) => g.assessments.map((a: any) => a.id);

describe("um cartão por paciente", () => {
  it("resposta do link com nome abreviado e sem e-mail fica no cadastro que ela guarda", () => {
    const groups = groupPatients(
      [assessment("a1", "Carlos", null, "p1"), assessment("a2", "Carlos Alberto Vereza de Almeida", null, "p1", "2026-03-01T00:00:00Z")],
      [reg("p1", "Carlos Alberto Vereza de Almeida")],
    );
    expect(groups).toHaveLength(1);
    expect(ids(groups[0])).toEqual(["a1", "a2"]);
    expect(groups[0].name).toBe("Carlos Alberto Vereza de Almeida");
    expect(groups[0].patientRecord.id).toBe("p1");
  });

  it("resposta com outro e-mail fica no cadastro que ela guarda, e a chave do cartão continua a do cadastro", () => {
    const groups = groupPatients([assessment("a1", "Bia", "pessoal@x.com", "p1")], [reg("p1", "Beatriz Nunes", "trabalho@x.com")]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ groupKey: "trabalho@x.com", email: "trabalho@x.com", name: "Beatriz Nunes" });
  });

  it("homônimos com cadastros distintos e e-mail não se misturam, mesmo com o mesmo nome digitado", () => {
    const groups = groupPatients(
      [assessment("a1", "Ana Lima", null, "p1"), assessment("a2", "Ana Lima", null, "p2")],
      [reg("p1", "Ana Lima", "ana1@x.com"), reg("p2", "Ana Lima", "ana2@x.com")],
    );
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => [g.groupKey, ids(g)])).toEqual(expect.arrayContaining([["ana1@x.com", ["a1"]], ["ana2@x.com", ["a2"]]]));
  });

  it("avaliação sem cadastro gravado segue a regra antiga: e-mail, depois nome", () => {
    const groups = groupPatients(
      [assessment("a1", "Rui", "rui@x.com"), assessment("a2", "Rui Castro", "rui@x.com"), assessment("a3", "Pedro", null), assessment("a4", null, null)],
      [reg("p1", "Rui Castro", "rui@x.com"), reg("p2", "Pedro"), reg("p3", "Sem Avaliação")],
    );
    const by = Object.fromEntries(groups.map((g) => [g.groupKey, g]));
    expect(ids(by["rui@x.com"])).toEqual(["a1", "a2"]);
    expect(by["rui@x.com"].patientRecord.id).toBe("p1");
    expect(by["Pedro"].patientRecord.id).toBe("p2");
    expect(by["Sem Avaliação"].assessments).toEqual([]);
    expect(by["a4"].name).toBe("Sem nome");
    expect(groups).toHaveLength(4);
  });

  it("cadastro gravado que não está na lista (excluído, estudo de caso) cai na regra antiga, sem sumir", () => {
    const groups = groupPatients([assessment("a1", "Lia", "lia@x.com", "apagado")], []);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ groupKey: "lia@x.com", name: "Lia" });
  });

  it("cadastros duplicados de mesmo nome sem e-mail continuam em um cartão só e o prontuário reconhece os dois", () => {
    const groups = groupPatients([assessment("a1", "Joana", null, "p1")], [reg("p1", "Joana"), reg("p2", "Joana")]);
    expect(groups).toHaveLength(1);
    expect(groups[0].registrationIds).toEqual(["p1", "p2"]);
    const identity = buildPatientIdentity(groups[0]);
    expect(belongsToPatient({ patient_id: "p1" }, identity)).toBe(true);
    expect(belongsToPatient({ patient_id: "p2" }, identity)).toBe(true);
    expect(belongsToPatient({ patient_id: "p9", patient_name: "Joana" }, identity)).toBe(false);
  });
});

describe("rascunho da avaliação manual", () => {
  it("com cadastro, a chave é o cadastro e a chave antiga (e-mail, senão nome) é lida para não soltar o rascunho", () => {
    expect(manualDraftScope("pro", { patientId: "P1", patientEmail: " Ana@X.com ", patientName: "Ana" }))
      .toEqual({ primary: "pro:p1", legacy: ["pro:ana@x.com"] });
    expect(manualDraftScope("pro", { patientId: "p1", patientEmail: "", patientName: "Ana Lima" }).legacy).toEqual(["pro:ana lima"]);
  });
  it("sem cadastro, a chave continua a de antes e não há chave antiga", () => {
    expect(manualDraftScope("pro", { patientEmail: "ana@x.com", patientName: "Ana" })).toEqual({ primary: "pro:ana@x.com", legacy: [] });
    expect(manualDraftScope("pro", { patientName: "Ana" })).toEqual({ primary: "pro:ana", legacy: [] });
  });
  it("só um ID real de cadastro é gravado na avaliação", () => {
    expect(registrationIdOrNull("cb822d30-c119-4930-a10a-dbe140d386f4")).toBe("cb822d30-c119-4930-a10a-dbe140d386f4");
    expect(registrationIdOrNull("demo-registration:Ana")).toBeNull();
    expect(registrationIdOrNull(undefined)).toBeNull();
  });
});
