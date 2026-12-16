import { describe, expect, it } from "vitest";
import { answersWithExam, examSignals, isPendingSeniorPreAssessment, type SeniorAnswers, type SeniorExam } from "@/lib/seniorModule";
import {
  SENIOR_DOMAINS, domainSynthesis, isSeniorTagged, latestSeniorAssessment, offersSeniorAddOn, previousSeniorAssessment,
  lastSeniorReport, priorSeniorReportAmong, recordReferences, seniorComparison, seniorMeasures,
} from "@/lib/seniorSynthesis";
import { pdfSafe, seniorEvolutionSection, seniorReportSection, seniorView } from "@/lib/seniorPresentation";
import { withSeniorAddOn, withSeniorAddOnSafety } from "@/lib/seniorAnamnesis";
import { suggestStepsStep } from "@/lib/stepsPhase";
import { resolveReferences } from "@/lib/seniorModule";

const link: SeniorAnswers = {
  respondent: "family", relation: "daughter", hasPain: "no",
  falls12m: "1_3", fallInjury: "no", unsteady: "yes", fearOfFalling: "yes", dizzyOnStanding: "sometimes",
  gaitAid: "cane", sarcfStrength: "some", sarcfAssist: "some", sarcfRise: "some", sarcfClimb: "a_lot",
  medCount: "5_9", riskMeds: "no", adlHelp: ["none"], livesAlone: "no",
  vision: "no", hearing: "no", weightLoss: "no", appetite: "no",
};
const exam: SeniorExam = {
  lyingBp: { sys: 140, dia: 80 }, standing1Bp: { sys: 116, dia: 76 },
  tug: { seconds: 14.2 }, sts5: { seconds: 17.8 },
  balance: { feetTogether: 10, semiTandem: 10, tandem: 4 },
  environment: ["rugs"],
};
const record = (answers: SeniorAnswers, e?: SeniorExam, extra: Record<string, any> = {}) => ({
  ...extra,
  senior: { version: 1, answers, completedAt: "2026-12-01T12:00:00Z", ...(e ? { exam: e } : {}) },
});

describe("síntese por domínio (60+)", () => {
  it("cobre os 9 domínios na ordem aprovada e só mostra humor e cognição quando preenchido", () => {
    const rows = domainSynthesis(record(link, exam));
    expect(rows.map((r) => r.domain)).toEqual(SENIOR_DOMAINS.filter((d) => d !== "mood"));
    const withMood = domainSynthesis(record(link, { ...exam, gds15: 3 }));
    expect(withMood.map((r) => r.domain)).toEqual(SENIOR_DOMAINS);
    expect(withMood.find((r) => r.domain === "mood")!.status).toBe("clear");
  });

  it("domínio com dado e sem achado sai sem sinais de atenção; com achado, sinal de atenção", () => {
    const rows = Object.fromEntries(domainSynthesis(record(link, exam)).map((r) => [r.domain, r.status]));
    expect(rows.falls).toBe("attention");
    expect(rows.muscle).toBe("attention");
    expect(rows.meds).toBe("attention");
    expect(rows.autonomy).toBe("clear");
    expect(rows.senses).toBe("clear");
    expect(rows.nutrition).toBe("clear");
    expect(rows.environment).toBe("attention");
    expect(rows.frailty).toBe("unassessed");
  });

  it("domínio sem nenhum dado sai como não avaliado, nunca como sem sinais", () => {
    const rows = Object.fromEntries(domainSynthesis(record({}, { tug: { seconds: 9 } })).map((r) => [r.domain, r.status]));
    expect(rows.falls).toBe("clear");
    expect(rows.senses).toBe("unassessed");
    expect(rows.autonomy).toBe("unassessed");
    expect(rows.nutrition).toBe("unassessed");
  });

  it("só o relato do link (pendente) não marca fragilidade como vista", () => {
    const rows = Object.fromEntries(domainSynthesis(record(link)).map((r) => [r.domain, r.status]));
    expect(rows.frailty).toBe("unassessed");
    expect(rows.environment).toBe("unassessed");
  });
});

describe("medidas e antes e depois (60+)", () => {
  it("lê TUG, sentar e levantar, equilíbrio somado, preensão da dinamometria e SARC-F", () => {
    const an = record(link, exam, { strengthTable: [{ movement: "Preensão manual", leftValue: "14", rightValue: "15,5" }] });
    const m = Object.fromEntries(seniorMeasures(an, { sex: "female" }).map((x) => [x.id, x]));
    expect(m.tug).toMatchObject({ value: 14.2, attention: true, reference: 12 });
    expect(m.sts5).toMatchObject({ value: 17.8, attention: true });
    expect(m.balance).toMatchObject({ value: 4, stage: "tandem", attention: true });
    expect(m.grip).toMatchObject({ value: 15.5, attention: true, reference: 16 });
    expect(m.sarcf).toMatchObject({ value: 6, attention: true });
  });

  it("teste não realizado ou sem medida nunca gera valor nem sinal", () => {
    const m = Object.fromEntries(seniorMeasures(record({}, { tug: { notDone: "pain" } })).map((x) => [x.id, x]));
    expect(m.tug).toMatchObject({ value: null, notDone: "pain", attention: false });
    expect(m.sarcf.value).toBeNull();
    expect(m.grip.value).toBeNull();
  });

  it("menor tempo e menor SARC-F são melhora; mais equilíbrio e mais preensão são melhora", () => {
    const before = record(link, exam, { strengthTable: [{ movement: "Preensão manual", leftValue: "14", rightValue: "15" }] });
    const after = record({}, {
      tug: { seconds: 11.5 }, sts5: { seconds: 19 }, balance: { feetTogether: 10, semiTandem: 10, tandem: 10, oneLeg: 3 },
      sarcf: { strength: "none", assist: "some", rise: "some", climb: "some", falls: "none" },
    }, { strengthTable: [{ movement: "Preensão manual", leftValue: "15", rightValue: "15" }] });
    const rows = Object.fromEntries(seniorComparison(before, after).map((r) => [r.id, r]));
    expect(rows.tug).toMatchObject({ before: 14.2, after: 11.5, delta: -2.7, trend: "better" });
    expect(rows.sts5).toMatchObject({ trend: "worse" });
    expect(rows.balance).toMatchObject({ before: 4, after: 10, trend: "better" });
    expect(rows.grip).toMatchObject({ delta: 0, trend: "same" });
    expect(rows.sarcf).toMatchObject({ before: 6, after: 3, trend: "better" });
  });

  it("sem os dois valores não há variação nem tendência", () => {
    const rows = seniorComparison(record({}, { tug: { seconds: 12 } }), record({}, { sts5: { seconds: 14 } }));
    expect(rows.every((r) => r.delta === null && r.trend === null)).toBe(true);
  });

  it("SARC-F perguntado em consulta prevalece sobre o relato do link e gera o sinal", () => {
    const merged = answersWithExam(link, { sarcf: { strength: "none", falls: "none" } });
    expect(merged.sarcfStrength).toBe("none");
    expect(merged.falls12m).toBe("none");
    const signals = examSignals({ sarcf: { strength: "a_lot", assist: "a_lot", rise: "none", climb: "none", falls: "none" } });
    expect(signals.find((s) => s.id === "sarcf")).toMatchObject({ value: 4, reference: 4 });
    expect(examSignals({ sarcf: { strength: "some", assist: "none", rise: "none", climb: "none", falls: "none" } }).some((s) => s.id === "sarcf")).toBe(false);
  });
});

describe("etiqueta 60+, avaliação anterior e referências do laudo", () => {
  const list = [
    { id: "a", created_at: "2026-10-01T10:00:00Z", anamnesis_data: { painScore: 4 } },
    { id: "b", created_at: "2026-11-01T10:00:00Z", anamnesis_data: record(link, exam) },
    { id: "c", created_at: "2026-12-01T10:00:00Z", anamnesis_data: { linkKind: "60mais", ...record(link) } },
  ];

  it("etiqueta aparece com relato ou avaliação presencial do módulo, e ignora arquivadas", () => {
    expect(isSeniorTagged(list)).toBe(true);
    expect(isSeniorTagged([list[0]])).toBe(false);
    expect(isSeniorTagged([{ ...list[1], archived_at: "2026-12-02" }])).toBe(false);
  });

  it("a pré-avaliação pendente alimenta o painel e a anterior é a última com medidas", () => {
    expect(isPendingSeniorPreAssessment(list[2])).toBe(true);
    expect(latestSeniorAssessment(list)!.id).toBe("c");
    expect(previousSeniorAssessment(list, list[2])!.id).toBe("b");
    expect(previousSeniorAssessment(list, list[1])).toBeNull();
  });

  it("o laudo usa os cortes gravados na consulta; sem eles, os atuais do consultório", () => {
    const stored = record({}, { tug: { seconds: 13 } });
    (stored.senior as any).refOverrides = { tug_s: { value: 14 } };
    expect(recordReferences(stored, { tug_s: { value: 10 } }).find((r) => r.id === "tug_s")!.value).toBe(14);
    expect(recordReferences(record({}), { tug_s: { value: 10 } }).find((r) => r.id === "tug_s")!.value).toBe(10);
    expect(recordReferences(record({})).find((r) => r.id === "tug_s")!.value).toBe(12);
    expect(seniorMeasures(stored, { refs: recordReferences(stored) })[0].attention).toBe(false);
  });
});

describe("convite 60+ no link padrão", () => {
  it("aparece com 60 anos ou mais ou na reavaliação de quem já tem o módulo, nunca no link 60+", () => {
    expect(offersSeniorAddOn({ age: 60, isSeniorLink: false })).toBe(true);
    expect(offersSeniorAddOn({ age: 59, isSeniorLink: false })).toBe(false);
    expect(offersSeniorAddOn({ age: null, isSeniorLink: false })).toBe(false);
    expect(offersSeniorAddOn({ age: 72, isSeniorLink: true })).toBe(false);
    expect(offersSeniorAddOn({ age: 45, isSeniorLink: false, originalAnamnesis: record(link) })).toBe(true);
  });

  it("acrescenta o relato sem alterar a avaliação e grava padrao+60mais, que não fica pendente", () => {
    const base = { chiefComplaint: "dor no joelho", painScore: 6, birthDate: "1950-03-02", diagnosisKept: true };
    const out = withSeniorAddOn(base, { ...link, hasPain: "yes" }, new Date("2026-12-14T12:00:00Z"), { sex: "anamnesis.sex.female", birthDate: "1999-01-01" });
    expect(out).toMatchObject({ chiefComplaint: "dor no joelho", painScore: 6, birthDate: "1950-03-02", diagnosisKept: true, linkKind: "padrao+60mais", sex: "anamnesis.sex.female" });
    expect(out.senior.answers.hasPain).toBeUndefined();
    expect(out.senior.answers.falls12m).toBe("1_3");
    expect(isPendingSeniorPreAssessment({ anamnesis_data: out })).toBe(false);
    expect(isSeniorTagged([{ anamnesis_data: out }])).toBe(true);
  });

  it("pergunta de segurança com Sim fica registrada sem apagar as anteriores", () => {
    const out = withSeniorAddOnSafety({ linkRedFlags: ["redflags.fever"], painScore: 3 }, ["redflags.senior_stroke_signs", "redflags.fever"]);
    expect(out.linkRedFlags).toEqual(["redflags.fever", "redflags.senior_stroke_signs"]);
    expect(out.painScore).toBe(3);
  });
});

describe("apresentação: tela e laudo com a mesma montagem", () => {
  const an = record(link, exam, { sex: "anamnesis.sex.female", strengthTable: [{ movement: "Preensão manual", leftValue: "14", rightValue: "15" }] });

  it("sem linguagem de diagnóstico ou risco nos textos do painel e do laudo", () => {
    for (const lang of ["pt", "en", "es"] as const) {
      const view = seniorView(an, { lang, refs: resolveReferences(null), sex: "female" });
      const section = seniorReportSection(an, lang);
      const all = [
        ...view.measures.flatMap((m) => [m.label, m.value, m.reference]),
        ...view.domains.flatMap((d) => [d.label, d.statusText, ...d.details]),
        section.title, section.note, section.linkLine, ...section.rows.flatMap((r) => [r.label, r.value, r.reference, r.reading]),
        ...section.domains.flatMap((d) => [d.label, d.text]),
      ].join(" | ").toLowerCase();
      expect(all).not.toMatch(/sarcopenia|disfagia|dysphagia|\brisco\b|\brisk\b|riesgo|alerta|\balert\b|diagn[oó]stico confirmado/);
      expect(all).not.toMatch(/\{[a-z]\}/);
    }
  });

  it("o laudo lista só o que foi medido ou marcado como não realizado e não usa símbolos fora da fonte", () => {
    const section = seniorReportSection(record({}, { tug: { seconds: 14.2 }, sts5: { notDone: "pain" } }), "pt");
    expect(section.rows.map((r) => r.label)).toEqual(["TUG", "Sentar e levantar 5x"]);
    expect(section.rows[0]).toMatchObject({ value: "14,2 s", reference: "< 12 s", reading: "sinal de atenção", attention: true });
    expect(section.rows[1]).toMatchObject({ value: "não realizado (dor)", reference: "", reading: "" });
    expect(JSON.stringify(seniorReportSection(an, "pt"))).not.toMatch(/[≤≥−₂→]/);
    expect(pdfSafe("≥ 16 kgf −2")).toBe("a partir de 16 kgf -2");
    expect(pdfSafe("≤ 15 s", "en")).toBe("up to 15 s");
  });

  it("o laudo informa quem preencheu o link", () => {
    expect(seniorReportSection(an, "pt").linkLine).toMatch(/Preenchido por: .*filha/i);
  });

  it("relatório de evolução: antes e depois só com duas avaliações medidas", () => {
    const first = { created_at: "2026-11-01T10:00:00Z", anamnesis_data: record(link, exam) };
    const last = { created_at: "2026-12-10T10:00:00Z", anamnesis_data: record({}, { tug: { seconds: 11.5 }, sts5: { seconds: 15 } }) };
    expect(seniorEvolutionSection([first], "pt")).toBeNull();
    const section = seniorEvolutionSection([first, last], "pt")!;
    expect(section.rows.map((r) => r.label)).toEqual(["TUG", "Sentar e levantar 5x"]);
    expect(section.rows[0]).toMatchObject({ before: "14,2 s", after: "11,5 s", change: "-2,7 s (melhora)" });
  });
});

describe("fase STEPS sugerida", () => {
  it("60+ sem dor relatada sugere Acompanhamento e prevenção", () => {
    expect(suggestStepsStep({ pain_score: null, anamnesis_data: { assessmentPurpose: "prevention", ...record(link) } })).toBe("maintenance");
  });
});

describe("reavaliação: último relato do link nos domínios sem dado (60+)", () => {
  const reported: SeniorAnswers = { ...link, vision: "yes", adlHelp: ["bathing"], weightLoss: "no", appetite: "no" };
  const linkRow = { id: "a", created_at: "2026-12-14T12:00:00Z", patient_email: "m@x.com", anamnesis_data: { linkKind: "60mais", senior: { version: 1, answers: reported, completedAt: "2026-12-14T12:00:00Z" } } };
  const revisit = { id: "b", created_at: "2027-01-20T12:00:00Z", patient_email: "m@x.com", anamnesis_data: { manualEntry: true, senior: { version: 1, exam: { tug: { seconds: 11.5 } } } } };
  const prior = lastSeniorReport([linkRow, revisit], revisit);

  it("encontra o relato anterior e nunca um posterior ou o da própria avaliação", () => {
    expect(prior).toEqual({ answers: reported, date: "2026-12-14T12:00:00Z" });
    expect(lastSeniorReport([linkRow, revisit], linkRow)).toBeNull();
    expect(lastSeniorReport([revisit], revisit)).toBeNull();
    expect(priorSeniorReportAmong([revisit, { ...linkRow, patient_email: "outra@x.com" }], revisit)).toBeNull();
    expect(priorSeniorReportAmong([revisit, linkRow], revisit)?.date).toBe("2026-12-14T12:00:00Z");
  });
  it("sem relato anterior o domínio continua 'não avaliado'", () => {
    const rows = Object.fromEntries(domainSynthesis(revisit.anamnesis_data).map((r) => [r.domain, r.status]));
    expect(rows.senses).toBe("unassessed");
    expect(rows.autonomy).toBe("unassessed");
  });
  it("mostra o último relato com a data só onde a reavaliação não registrou nada", () => {
    const rows = Object.fromEntries(domainSynthesis(revisit.anamnesis_data, { priorReport: prior }).map((r) => [r.domain, r]));
    expect(rows.senses.status).toBe("reported");
    expect(rows.senses.reported.map((s) => s.id)).toEqual(["vision"]);
    expect(rows.senses.link).toEqual([]);
    expect(rows.senses.reportedAt).toBe("2026-12-14T12:00:00Z");
    expect(rows.nutrition.status).toBe("reported");
    expect(rows.nutrition.reported).toEqual([]);
    // Fragilidade só existe em consulta: registrada hoje, sem relato a herdar.
    expect(rows.frailty.status).toBe("unassessed");
    expect(rows.frailty.reportedAt).toBeUndefined();
  });
  it("teste dentro da referência hoje não apaga a queda relatada no link", () => {
    const rows = Object.fromEntries(domainSynthesis(revisit.anamnesis_data, { priorReport: prior }).map((r) => [r.domain, r]));
    expect(rows.falls.exam).toEqual([]);
    expect(rows.falls.status).toBe("reported");
    expect(rows.falls.reported.map((s) => s.id)).toContain("falls");
  });
  it("achado de hoje continua sendo o sinal de atenção; o relato antigo entra só como detalhe datado", () => {
    const slow = { manualEntry: true, senior: { version: 1, exam: { tug: { seconds: 14.2 } } } };
    const view = seniorView(slow, { lang: "pt", refs: resolveReferences(null), priorReport: prior });
    const falls = view.domains.find((d) => d.domain === "falls")!;
    expect(falls.status).toBe("attention");
    expect(falls.statusText).toBe("1 sinal de atenção");
    expect(falls.details.some((t) => t.includes("relatado em 14/12/2026"))).toBe(true);
  });
  it("perguntas refeitas em consulta valem as de hoje, sem herdar o relato", () => {
    const asked = { manualEntry: true, senior: { version: 1, exam: { sarcf: { strength: "none", assist: "none", rise: "none", climb: "none" } } } };
    const rows = Object.fromEntries(domainSynthesis(asked, { priorReport: prior }).map((r) => [r.domain, r]));
    expect(rows.muscle.status).toBe("clear");
    expect(rows.muscle.reported).toEqual([]);
  });
  it("texto traz o achado e a data, sem parecer avaliação de hoje", () => {
    const view = seniorView(revisit.anamnesis_data, { lang: "pt", refs: resolveReferences(null), priorReport: prior, shortDates: true });
    const senses = view.domains.find((d) => d.domain === "senses")!;
    expect(senses.statusText).toBe("1 sinal no relato de 14/12");
    expect(senses.details).toEqual(["Dificuldade para enxergar, mesmo com óculos (relatado em 14/12/2026)"]);
    expect(senses.hasSignals).toBe(true);
    const nutrition = view.domains.find((d) => d.domain === "nutrition")!;
    expect(nutrition.statusText).toBe("sem sinais no relato de 14/12");
    expect(nutrition.hasSignals).toBe(false);
    const section = seniorReportSection(revisit.anamnesis_data, "pt", undefined, prior);
    const row = section.domains.find((d) => d.label === senses.label)!;
    expect(row.text).toContain("relatado em 14/12/2026");
    expect(row.attention).toBe(false);
  });
});
