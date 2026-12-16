import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { editedClinicalImpression, savedClinicalImpression } from "@/lib/clinicalImpression";
import { SENIOR_REFERENCE_DEFAULTS, hasSeniorUrgentFlag, seniorWithExam } from "@/lib/seniorModule";
import { linkSafetyQuestionKeys } from "@/lib/linkSafetyQuestions";
import { RED_FLAG_QUESTION_KEYS } from "@/lib/redFlags";
import RedFlagContinueScreen from "@/components/assessment/RedFlagContinueScreen";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (key: string) => key }) }));

describe("ajuste das medidas 60+ pelo prontuário", () => {
  const stored = {
    version: 1, answers: { falls12m: "4_plus" }, completedAt: "2026-12-15T23:43:59.359Z",
    exam: { restBp: { sys: 117, dia: 82 } }, examAt: "2026-12-15T23:50:00.000Z", refOverrides: { tug_seconds: { value: 13 } }, sex: "male",
  };

  it("correção preserva o relato do link, a data da medida, os cortes e o sexo da consulta", () => {
    const out = seniorWithExam(stored, { ...stored.exam, tug: { seconds: 19.6 } }, { refs: SENIOR_REFERENCE_DEFAULTS, sex: "female", correction: true, now: "2026-12-20T10:00:00.000Z" });
    expect(out.answers).toEqual(stored.answers);
    expect(out.exam).toEqual({ restBp: { sys: 117, dia: 82 }, tug: { seconds: 19.6 } });
    expect(out.examAt).toBe(stored.examAt);
    expect(out.refOverrides).toEqual(stored.refOverrides);
    expect(out.sex).toBe("male");
  });

  it("primeira medida anotada pelo prontuário recebe data, cortes e sexo", () => {
    const out = seniorWithExam({ version: 1, answers: {} }, { tug: { seconds: 11 } }, { refs: SENIOR_REFERENCE_DEFAULTS, sex: "female", correction: true, now: "2026-12-20T10:00:00.000Z" });
    expect(out.examAt).toBe("2026-12-20T10:00:00.000Z");
    expect(out.refOverrides).toEqual({});
    expect(out.sex).toBe("female");
  });

  it("na avaliação manual, a data da medida é a do salvamento", () => {
    const out = seniorWithExam(stored, stored.exam, { refs: SENIOR_REFERENCE_DEFAULTS, now: "2026-12-20T10:00:00.000Z" });
    expect(out.examAt).toBe("2026-12-20T10:00:00.000Z");
  });
});

describe("impressão clínica editada à mão", () => {
  const generated = { overview: "Texto gerado.", therapeuticObjectives: ["mobilidade"], sections: [{ titulo: "Quadro", texto: "Texto gerado." }] };

  it("texto corrigido substitui as seções geradas, para o laudo imprimir o que o profissional escreveu", () => {
    const out = editedClinicalImpression(generated, "  Texto do profissional.  ", "força\n\n equilíbrio \nforça");
    expect(out).toEqual({ overview: "Texto do profissional.", therapeuticObjectives: ["força", "equilíbrio"], editedByProfessional: true });
  });

  it("só os objetivos mudaram: o texto e as seções geradas ficam", () => {
    const out = editedClinicalImpression(generated, "Texto gerado.", "força");
    expect(out?.sections).toEqual(generated.sections);
    expect(out?.therapeuticObjectives).toEqual(["força"]);
    expect(out?.editedByProfessional).toBeUndefined();
  });

  it("escrita do zero funciona sem geração anterior; texto vazio remove a impressão", () => {
    expect(editedClinicalImpression(null, "Sem queixas.", "")).toEqual({ overview: "Sem queixas.", therapeuticObjectives: [], editedByProfessional: true });
    expect(editedClinicalImpression(generated, "   ", "força")).toBeUndefined();
  });

  it("texto alterado na avaliação manual também descarta as seções antigas", () => {
    expect((savedClinicalImpression("Outro texto.", generated) as any).sections).toBeUndefined();
    expect((savedClinicalImpression("Texto gerado.", generated) as any).sections).toEqual(generated.sections);
  });
});

describe("perguntas de segurança no link do profissional ou da clínica", () => {
  it("câncer e cirurgia usam a pergunta específica, com chave própria; as outras seis não mudam", () => {
    const keys = linkSafetyQuestionKeys();
    expect(keys).toHaveLength(RED_FLAG_QUESTION_KEYS.length);
    expect(keys).toContain("redflags.cancer_recent");
    expect(keys).toContain("redflags.surgery_recent");
    expect(keys).not.toContain("redflags.cancer");
    expect(keys).not.toContain("redflags.recent_surgery");
    expect(keys.filter((k) => (RED_FLAG_QUESTION_KEYS as readonly string[]).includes(k))).toHaveLength(6);
  });

  it("um \"Sim\" nunca encerra: a tela mostra a resposta e o botão de continuar", () => {
    const onContinue = vi.fn();
    render(<RedFlagContinueScreen flaggedItems={{ "redflags.cancer_recent": true, "redflags.fever": false }} professionalName="Guilherme" onContinue={onContinue} />);
    expect(screen.getByText("redflags.cancer_recent")).toBeInTheDocument();
    expect(screen.queryByText("redflags.fever")).toBeNull();
    expect(screen.queryByTestId("link-safety-urgent")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("pergunta urgente do 60+ mostra a orientação de atendimento e ainda deixa continuar", () => {
    const flags = { "redflags.senior_faint_chest": true };
    const onContinue = vi.fn();
    render(<RedFlagContinueScreen flaggedItems={flags} urgent={hasSeniorUrgentFlag(flags)} onContinue={onContinue} />);
    expect(screen.getByTestId("link-safety-urgent")).toHaveTextContent("192");
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
