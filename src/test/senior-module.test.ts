import { describe, expect, it } from "vitest";
import {
  ADL_NONE, SENIOR_REFERENCE_DEFAULTS, ageOnDate, assessmentLinkKind, cleanAnswers, diffFromDefaults,
  hasSeniorUrgentFlag, linkKindFromParam, linkSignals, readSeniorRecord, resolveReferences, respondentComplete,
  sectionComplete, seniorScores, subjectName, suggestsOrthostaticBp, toggleAdl, withLinkKind,
  type SeniorAnswers,
} from "@/lib/seniorModule";
import { buildSeniorAnamnesis } from "@/lib/seniorAnamnesis";
import { PANEL, QUESTIONS, ask, personalize } from "@/constants/seniorModuleTexts";
import { isPreventiveAssessment } from "@/lib/assessmentPurpose";

const base: SeniorAnswers = {
  respondent: "family", relation: "daughter", thirdPartyConsentAt: "2026-12-14T10:00:00.000Z",
  hasPain: "no", falls12m: "1_3", fallInjury: "no", unsteady: "sometimes", fearOfFalling: "no", dizzyOnStanding: "no",
  gaitAid: "cane", sarcfStrength: "some", sarcfAssist: "none", sarcfRise: "a_lot", sarcfClimb: "some",
  medCount: "5_9", riskMeds: "yes", adlHelp: ["bath", "dress"], livesAlone: "no",
  vision: "yes", hearing: "no", weightLoss: "unknown", appetite: "no",
};

describe("link 60+: endereço", () => {
  it("só acrescenta o tipo ao link 60+ e mantém o link padrão idêntico", () => {
    const url = "https://app.test/assessment/professional/abc";
    expect(withLinkKind(url, "padrao")).toBe(url);
    expect(withLinkKind(url, "60mais")).toBe(`${url}?tipo=60mais`);
    expect(withLinkKind(`${url}?patient=tok`, "60mais")).toBe(`${url}?patient=tok&tipo=60mais`);
    expect(linkKindFromParam("60mais")).toBe("60mais");
    expect(linkKindFromParam(null)).toBe("padrao");
    expect(linkKindFromParam("outro")).toBe("padrao");
  });
});

describe("quedas perguntadas uma vez só", () => {
  it("a mesma resposta alimenta a tríade do STEADI e o item de quedas do SARC-F", () => {
    const none = seniorScores({ ...base, falls12m: "none", unsteady: "no" });
    expect(none.steadi.q1).toBe(false);
    expect(none.steadi.positive).toBe(false);
    expect(none.sarcf.total).toBe(4); // 1 + 0 + 2 + 1 + 0
    expect(seniorScores({ ...base, falls12m: "1_3" }).sarcf.total).toBe(5);
    expect(seniorScores({ ...base, falls12m: "4_plus" }).sarcf.total).toBe(6);
    expect(seniorScores({ ...base, falls12m: "1_3", unsteady: "no" }).steadi).toMatchObject({ q1: true, count: 1, positive: true });
  });

  it("STEADI: 'às vezes' conta como instabilidade e guarda quantas das 3 deram positivo", () => {
    const s = seniorScores({ ...base, fearOfFalling: "yes" });
    expect(s.steadi).toMatchObject({ q1: true, q2: true, q3: true, count: 3, positive: true });
  });
});

describe("SARC-F completo", () => {
  it("sinal de atenção a partir de 4 e sem total quando falta um item", () => {
    expect(seniorScores({ ...base, sarcfRise: "none", falls12m: "none" }).sarcf).toEqual({ total: 2, attention: false });
    expect(seniorScores({ ...base, sarcfRise: "some" }).sarcf).toEqual({ total: 4, attention: true });
    expect(seniorScores({ ...base, sarcfClimb: undefined }).sarcf).toEqual({ total: null, attention: false });
  });
});

describe("sinais de atenção do relato", () => {
  it("polifarmácia a partir de 5 medicamentos", () => {
    expect(seniorScores({ ...base, medCount: "1_4" }).polypharmacy).toBe(false);
    expect(seniorScores({ ...base, medCount: "5_9" }).polypharmacy).toBe(true);
    expect(seniorScores({ ...base, medCount: "10_plus" }).polypharmacy).toBe(true);
  });

  it("lista só o que foi positivo, na ordem do card", () => {
    expect(linkSignals(base).map((s) => s.id)).toEqual([
      "falls", "unsteady", "steadi_positive", "sarcf", "polypharmacy", "risk_meds", "adl_help", "vision",
    ]);
    const clean: SeniorAnswers = {
      ...base, falls12m: "none", fallInjury: undefined, unsteady: "no", sarcfStrength: "none", sarcfRise: "none", sarcfClimb: "none",
      medCount: "1_4", riskMeds: "no", adlHelp: [ADL_NONE], vision: "no",
    };
    expect(linkSignals(clean)).toEqual([]);
  });

  it("'não sei' em remédio de risco e em perda de peso não vira sinal", () => {
    const ids = linkSignals({ ...base, riskMeds: "unknown", weightLoss: "unknown" }).map((s) => s.id);
    expect(ids).not.toContain("risk_meds");
    expect(ids).not.toContain("weight_loss");
  });

  it("PA deitado e em pé é sugerida com tontura ao levantar OU queda no ano", () => {
    expect(suggestsOrthostaticBp({ falls12m: "none", dizzyOnStanding: "no" })).toBe(false);
    expect(suggestsOrthostaticBp({ falls12m: "none", dizzyOnStanding: "sometimes" })).toBe(true);
    expect(suggestsOrthostaticBp({ falls12m: "1_3", dizzyOnStanding: "no" })).toBe(true);
  });
});

describe("autonomia", () => {
  it("'não precisa de ajuda' é exclusivo", () => {
    expect(toggleAdl(["bath"], ADL_NONE)).toEqual([ADL_NONE]);
    expect(toggleAdl([ADL_NONE], "dress")).toEqual(["dress"]);
    expect(toggleAdl(["bath", "dress"], "bath")).toEqual(["dress"]);
    expect(seniorScores({ ...base, adlHelp: [ADL_NONE] }).adlCount).toBe(0);
    expect(seniorScores(base).adlCount).toBe(2);
  });
});

describe("quem responde", () => {
  it("terceiro só avança com relação e autorização; a própria pessoa não precisa", () => {
    expect(respondentComplete({ respondent: "self" })).toBe(true);
    expect(respondentComplete({ respondent: "family", relation: "daughter" })).toBe(false);
    expect(respondentComplete({ respondent: "family", thirdPartyConsentAt: "x" })).toBe(false);
    expect(respondentComplete({ respondent: "family", relation: "daughter", thirdPartyConsentAt: "x" })).toBe(true);
    expect(respondentComplete({})).toBe(false);
  });

  it("pronome dinâmico usa o primeiro nome só quando um terceiro responde", () => {
    expect(subjectName("Marina Duarte da Silva", { respondent: "family" })).toBe("Marina");
    expect(subjectName("Marina Duarte", { respondent: "self" })).toBe("");
    expect(ask(QUESTIONS.falls12m, "pt", "Marina")).toBe("Quantas vezes Marina caiu nos últimos 12 meses?");
    expect(ask(QUESTIONS.falls12m, "pt", "")).toBe("Quantas vezes você caiu nos últimos 12 meses?");
    expect(ask(QUESTIONS.unsteady, "pt", "")).toBe("Você se sente sem firmeza quando está em pé ou andando?");
    expect(ask(QUESTIONS.livesAlone, "en", "Marina")).toBe("Does Marina live alone?");
    expect(ask(QUESTIONS.livesAlone, "es", "")).toBe("¿Usted vive solo(a)?");
    expect(personalize("Depois de uma queda recente, você bateu a cabeça?", "pt", "Marina")).toBe("Depois de uma queda recente, Marina bateu a cabeça?");
    expect(personalize("Teve febre?", "pt", "")).toBe("Teve febre?");
  });

  it("limpa respostas que deixaram de se aplicar", () => {
    expect(cleanAnswers({ ...base, falls12m: "none", fallInjury: "yes" }).fallInjury).toBeUndefined();
    const self = cleanAnswers({ ...base, respondent: "self" });
    expect(self.relation).toBeUndefined();
    expect(self.thirdPartyConsentAt).toBeUndefined();
  });
});

describe("etapas do link", () => {
  it("dor relatada exige região e intensidade; sem dor segue direto", () => {
    expect(sectionComplete("pain", { hasPain: "no" }, { regions: [], score: null })).toBe(true);
    expect(sectionComplete("pain", { hasPain: "yes" }, { regions: [], score: 6 })).toBe(false);
    expect(sectionComplete("pain", { hasPain: "yes" }, { regions: ["knee_r"], score: null })).toBe(false);
    expect(sectionComplete("pain", { hasPain: "yes" }, { regions: ["knee_r"], score: 0 })).toBe(true);
  });

  it("a pergunta de lesão só é exigida quando houve queda", () => {
    const pain = { regions: [], score: null };
    expect(sectionComplete("falls", { ...base, falls12m: "none", fallInjury: undefined }, pain)).toBe(true);
    expect(sectionComplete("falls", { ...base, fallInjury: undefined }, pain)).toBe(false);
    expect(sectionComplete("autonomy", { ...base, adlHelp: [] }, pain)).toBe(false);
  });
});

describe("perguntas de segurança do 60+", () => {
  it("só os quatro itens próprios encerram o link", () => {
    expect(hasSeniorUrgentFlag({ "redflags.fever": true })).toBe(false);
    expect(hasSeniorUrgentFlag({ "redflags.senior_stroke_signs": true, "redflags.fever": false })).toBe(true);
    expect(hasSeniorUrgentFlag(null)).toBe(false);
  });
});

describe("tabela de referência", () => {
  it("padrões da especificação", () => {
    const value = (id: string) => SENIOR_REFERENCE_DEFAULTS.find((r) => r.id === id)?.value;
    expect(value("tug_s")).toBe(12);
    expect(value("tandem_s")).toBe(10);
    expect(value("sarcf_min")).toBe(4);
    expect(value("sts5_s")).toBe(15);
    expect(value("grip_male_kgf")).toBe(27);
    expect(value("grip_female_kgf")).toBe(16);
    expect(value("calf_male_cm")).toBe(31);
    expect(value("calf_female_cm")).toBe(31);
    expect(value("ortho_systolic_drop")).toBe(20);
    expect(value("ortho_diastolic_drop")).toBe(10);
    expect(value("polypharmacy_min")).toBe(5);
    expect(value("gds15_min")).toBe(5);
  });

  it("ajuste salvo vale; valor inválido ou fora da faixa volta ao padrão", () => {
    const refs = resolveReferences({ calf_male_cm: { value: 34, source: "AWGS 2019" }, sarcf_min: { value: 99 }, tug_s: { value: Number.NaN } });
    expect(refs.find((r) => r.id === "calf_male_cm")).toMatchObject({ value: 34, source: "AWGS 2019" });
    expect(refs.find((r) => r.id === "sarcf_min")?.value).toBe(4);
    expect(refs.find((r) => r.id === "tug_s")?.value).toBe(12);
  });

  it("o corte editado muda o sinal de atenção", () => {
    expect(seniorScores(base, resolveReferences({ sarcf_min: { value: 6 } })).sarcf.attention).toBe(false);
    expect(seniorScores(base, resolveReferences({ polypharmacy_min: { value: 10 } })).polypharmacy).toBe(false);
    expect(seniorScores({ ...base, unsteady: "no" }, resolveReferences({ steadi_min_positive: { value: 2 } })).steadi.positive).toBe(false);
  });

  it("guarda só o que difere do padrão", () => {
    expect(diffFromDefaults(resolveReferences(null))).toEqual({});
    expect(diffFromDefaults(resolveReferences({ calf_female_cm: { value: 33 } }))).toEqual({ calf_female_cm: { value: 33 } });
  });
});

describe("relato gravado pelo link 60+", () => {
  const now = new Date(2026, 11, 14);
  it("sem dor entra como prevenção, com dor não medida (nunca zero)", () => {
    const data = buildSeniorAnamnesis({ answers: base, sex: "anamnesis.sex.female", birthDate: "1948-03-02", painRegions: [], painScore: null }, now);
    expect(isPreventiveAssessment(data)).toBe(true);
    expect(data.painScore).toBeNull();
    expect(data.painRegions).toEqual([]);
    expect(assessmentLinkKind(data)).toBe("60mais");
    expect(readSeniorRecord(data)?.answers.falls12m).toBe("1_3");
    expect(data.ageRange).toBe("anamnesis.age.over_55");
    expect(data.birthDate).toBe("1948-03-02");
  });

  it("com dor guarda regiões e intensidade no fluxo sintomático", () => {
    const data = buildSeniorAnamnesis({ answers: { ...base, hasPain: "yes" }, sex: "anamnesis.sex.female", birthDate: "1948-03-02", painRegions: ["knee_r"], painScore: 6 }, now);
    expect(isPreventiveAssessment(data)).toBe(false);
    expect(data.painRegions).toEqual(["knee_r"]);
    expect(data.painScore).toBe(6);
  });

  it("avaliações antigas, sem o bloco, continuam como link padrão", () => {
    expect(assessmentLinkKind({})).toBe("padrao");
    expect(assessmentLinkKind(null)).toBe("padrao");
    expect(readSeniorRecord({ painRegions: [] })).toBeNull();
  });

  it("idade pela data de nascimento", () => {
    expect(ageOnDate("1948-03-02", now)).toBe(78);
    expect(ageOnDate("1948-12-15", now)).toBe(77);
    expect(ageOnDate("", now)).toBeNull();
  });
});

describe("mensagem do WhatsApp do link 60+", () => {
  it("não usa o termo vetado com paciente e cita mobilidade e equilíbrio", () => {
    expect(PANEL.whatsapp.pt).not.toMatch(/triagem/i);
    expect(PANEL.whatsapp.pt).toContain("mobilidade e equilíbrio");
    expect(PANEL.whatsapp.pt).toContain("{link}");
  });
});
