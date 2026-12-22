import { describe, expect, it } from "vitest";
import {
  answersWithExam, cleanExam, currentAssessment, effectiveVulnerabilities, environmentHighlighted, examSignals,
  gripFromStrengthRows, isPendingSeniorPreAssessment, linkSafetyYes, offersSeniorExam, orthoStartsOpen, orthostaticResult,
  restVitalsFilled,
  resolveReferences, seniorCardItems, vulnerabilitiesAutoOpen, type SeniorAnswers,
} from "@/lib/seniorModule";
import { findPendingPreAssessment, mergeAnamnesisOnUpdate } from "@/lib/preAssessmentContinuation";
import { examSignalText, linkSignalText } from "@/constants/seniorModuleTexts";

const link60 = (extra: Record<string, unknown> = {}) => ({ linkKind: "60mais", senior: { version: 1, answers: { respondent: "family" }, completedAt: "x" }, ...extra });
const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe("pré-avaliação 60+ pendente de complementação", () => {
  it("a resposta do link fica pendente e nunca é a avaliação Atual", () => {
    const manual = { id: "m", created_at: "2026-11-23", anamnesis_data: { manualEntry: true } };
    const link = { id: "l", created_at: "2026-12-14", anamnesis_data: link60() };
    expect(isPendingSeniorPreAssessment(link)).toBe(true);
    expect(currentAssessment([manual, link])?.id).toBe("m");
    // O modal de continuação precisa encontrá-la.
    expect(findPendingPreAssessment([manual, link])?.id).toBe("l");
  });

  it("depois de complementada em consulta passa a ser a Atual", () => {
    const manual = { id: "m", anamnesis_data: { manualEntry: true } };
    const done = { id: "l", anamnesis_data: link60({ manualEntry: true, completedInPerson: { at: "x" } }) };
    expect(isPendingSeniorPreAssessment(done)).toBe(false);
    expect(currentAssessment([manual, done])?.id).toBe("l");
  });

  it("link padrão não é tratado como pendente; só com a pré-avaliação 60+, ela continua em foco", () => {
    expect(isPendingSeniorPreAssessment({ anamnesis_data: { chiefComplaint: "x" } })).toBe(false);
    const only = { id: "l", anamnesis_data: link60() };
    expect(currentAssessment([only])?.id).toBe("l");
    expect(currentAssessment([])).toBeNull();
  });
});

describe("card-resumo do link", () => {
  const answers: SeniorAnswers = {
    respondent: "family", relation: "daughter", falls12m: "1_3", fallInjury: "no", unsteady: "no", fearOfFalling: "yes",
    dizzyOnStanding: "no", sarcfStrength: "some", sarcfAssist: "some", sarcfRise: "a_lot", sarcfClimb: "some",
    medCount: "5_9", riskMeds: "no", adlHelp: ["none"], livesAlone: "no", vision: "yes", hearing: "no", weightLoss: "no", appetite: "no",
  };

  it("mostra só positivos, na ordem aprovada, com quem respondeu primeiro", () => {
    const { items, hidden } = seniorCardItems(answers);
    expect(items[0]).toEqual({ kind: "respondent" });
    expect(items.slice(1).map((i) => (i as any).id)).toEqual(["falls", "fear_of_falling", "steadi_positive", "sarcf", "polypharmacy", "vision"]);
    expect(hidden).toBe(0);
    expect(linkSignalText("steadi_positive", answers, undefined, "pt")).toBe("Rastreio de quedas (STEADI) positivo: 2/3");
    expect(linkSignalText("sarcf", answers, undefined, "pt")).toBe("SARC-F 6/10");
  });

  it("um Sim nas 8 perguntas de segurança do link aparece como sinal de atenção", () => {
    const yes = linkSafetyYes({ "redflags.sphincter": true, "redflags.fever": false });
    expect(yes).toEqual(["redflags.sphincter"]);
    expect(seniorCardItems(answers, yes).items[1]).toEqual({ kind: "safety", key: "redflags.sphincter" });
  });

  it("no máximo 8 itens; o resto fica em ver tudo", () => {
    const many: SeniorAnswers = { ...answers, fallInjury: "yes", unsteady: "yes", dizzyOnStanding: "yes", riskMeds: "yes", adlHelp: ["bath"], livesAlone: "yes", hearing: "yes", weightLoss: "yes", appetite: "yes" };
    const { items, hidden } = seniorCardItems(many);
    expect(items).toHaveLength(8);
    expect(hidden).toBeGreaterThan(0);
  });

  it("continuar em consulta guarda os Sim do link, que a coluna deixa de ter", () => {
    const merged = mergeAnamnesisOnUpdate(link60(), { manualEntry: true }, { continuation: true, previousRedFlags: { "redflags.cancer": true, "redflags.fever": false } });
    expect(merged.linkRedFlags).toEqual(["redflags.cancer"]);
    expect(linkSafetyYes(null, merged)).toEqual(["redflags.cancer"]);
    // As respostas originais do link continuam no retrato.
    expect(merged.patientSnapshot.senior.answers.respondent).toBe("family");
    // Formato da avaliação manual não é confundido com o do link.
    expect(mergeAnamnesisOnUpdate({}, {}, { continuation: false, previousRedFlags: { detected: ["x"] } }).linkRedFlags).toBeUndefined();
  });
});

describe("Parte B — cortes aprovados", () => {
  it("TUG: sinal de atenção a partir de 12 s", () => {
    expect(ids(examSignals({ tug: { seconds: 11.9 } }))).toEqual([]);
    expect(ids(examSignals({ tug: { seconds: 12 } }))).toEqual(["tug"]);
    expect(examSignalText(examSignals({ tug: { seconds: 14.2 } })[0], "pt")).toBe("TUG 14,2 s (referência < 12 s)");
  });

  it("sentar e levantar 5x: acima de 15 s ou sem conseguir sem os braços", () => {
    expect(ids(examSignals({ sts5: { seconds: 15 } }))).toEqual([]);
    expect(ids(examSignals({ sts5: { seconds: 15.1 } }))).toEqual(["sts5"]);
    expect(ids(examSignals({ sts5: { usedArms: true } }))).toEqual(["sts5_arms"]);
  });

  it("equilíbrio: tandem abaixo de 10 s; cada posição é registrada por si, sem depender da anterior", () => {
    expect(ids(examSignals({ balance: { feetTogether: 10, semiTandem: 10, tandem: 6 } }))).toEqual(["balance"]);
    expect(ids(examSignals({ balance: { feetTogether: 10, semiTandem: 10, tandem: 10, oneLeg: 3 } }))).toEqual([]);
    // Não sustentou os pés juntos e sustentou o semi-tandem: as duas medidas ficam gravadas.
    expect(cleanExam({ balance: { feetTogether: 0, semiTandem: 10 } }).balance).toEqual({ feetTogether: 0, semiTandem: 10 });
    expect(cleanExam({ balance: { semiTandem: 10 } }).balance).toEqual({ semiTandem: 10 });
    expect(cleanExam({ balance: { feetTogether: 10, semiTandem: 7, tandem: 9 } }).balance).toEqual({ feetTogether: 10, semiTandem: 7, tandem: 9 });
  });
  it("autonomia, sentidos e alimentação perguntados em consulta somam ao relato sem reescrever o link", () => {
    const link = { vision: "no" as const };
    const merged = answersWithExam(link, { consult: { adlHelp: ["bath"], hearing: "yes", appetite: "no" } });
    expect(merged).toMatchObject({ vision: "no", adlHelp: ["bath"], hearing: "yes", appetite: "no" });
    expect(merged.weightLoss).toBeUndefined();
    expect(link).toEqual({ vision: "no" });
    expect(cleanExam({ consult: { adlHelp: [] } }).consult).toBeUndefined();
    expect(cleanExam({ consult: { weightLoss: "yes" } }).consult).toEqual({ weightLoss: "yes" });
  });

  it("PA ortostática: queda sistólica de 20 ou diastólica de 10, em 1 ou 3 min", () => {
    const base = { lyingBp: { sys: 140, dia: 80 } };
    expect(orthostaticResult({ ...base, standing1Bp: { sys: 125, dia: 75 } }).positive).toBe(false);
    expect(orthostaticResult({ ...base, standing1Bp: { sys: 130, dia: 78 }, standing3Bp: { sys: 116, dia: 76 } })).toMatchObject({ positive: true, systolicDrop: 24 });
    expect(orthostaticResult({ ...base, standing1Bp: { sys: 135, dia: 70 } }).positive).toBe(true);
    expect(orthostaticResult({ standing1Bp: { sys: 100, dia: 60 } }).measured).toBe(false);
    const signal = examSignals({ ...base, standing3Bp: { sys: 116, dia: 76 } })[0];
    expect(examSignalText(signal, "pt")).toBe("Queda de pressão ao ficar em pé: −24 mmHg (critério ortostático positivo)");
  });

  it("preensão: abaixo de 27 kgf homens e 16 kgf mulheres; com SARC-F positivo vira força reduzida", () => {
    expect(ids(examSignals({}, { gripKgf: 16, sex: "female" }))).toEqual([]);
    expect(ids(examSignals({}, { gripKgf: 14, sex: "female" }))).toEqual(["grip"]);
    expect(ids(examSignals({}, { gripKgf: 26.5, sex: "male" }))).toEqual(["grip"]);
    // Sem sexo conhecido não há referência a aplicar.
    expect(ids(examSignals({}, { gripKgf: 10 }))).toEqual([]);
    const sarcf: SeniorAnswers = { falls12m: "1_3", sarcfStrength: "a_lot", sarcfAssist: "some", sarcfRise: "none", sarcfClimb: "none" };
    expect(ids(examSignals({}, { gripKgf: 14, sex: "female", answers: sarcf }))).toEqual(["grip", "grip_sarcf"]);
    expect(gripFromStrengthRows([{ movement: "Extensão de joelho", leftValue: "30", rightValue: "32" }, { movement: "Preensão manual", leftValue: "12,5", rightValue: "14" }])).toBe(14);
    expect(gripFromStrengthRows([{ movement: "Extensão de joelho", leftValue: "30" }])).toBeNull();
  });

  it("panturrilha: padrão abaixo de 31 cm; referência alterada na tabela é respeitada", () => {
    expect(ids(examSignals({ calf: { cm: 29.5 } }, { sex: "female" }))).toEqual(["calf"]);
    expect(ids(examSignals({ calf: { cm: 31 } }, { sex: "female" }))).toEqual([]);
    const refs = resolveReferences({ calf_male_cm: { value: 34 }, calf_female_cm: { value: 33 } });
    expect(ids(examSignals({ calf: { cm: 33.5 } }, { sex: "male", refs }))).toEqual(["calf"]);
    expect(ids(examSignals({ calf: { cm: 33.5 } }, { sex: "female", refs }))).toEqual([]);
    // Referências diferentes por sexo e sexo desconhecido: sem sinal.
    expect(ids(examSignals({ calf: { cm: 20 } }, { refs }))).toEqual([]);
  });

  it("GDS-15 a partir de 5; MEEM lido pela escolaridade; outros rastreios cognitivos são só registro", () => {
    expect(ids(examSignals({ gds15: 4 }))).toEqual([]);
    expect(ids(examSignals({ gds15: 5 }))).toEqual(["gds15"]);
    expect(ids(examSignals({ cognitive: { instrument: "meem", score: 12, schoolingYears: 4 } }))).toEqual(["meem"]);
    expect(ids(examSignals({ cognitive: { instrument: "meem", score: 26, schoolingYears: 4 } }))).toEqual([]);
    expect(ids(examSignals({ cognitive: { instrument: "meem", score: 12 } }))).toEqual([]);
    expect(ids(examSignals({ cognitive: { instrument: "moca", score: 12, schoolingYears: 4 } }))).toEqual([]);
  });

  it("teste não realizado nunca gera sinal e descarta a medida", () => {
    const exam = { tug: { seconds: 30, notDone: "refusal" as const }, sts5: { seconds: 40, notDone: "pain" as const } };
    expect(examSignals(exam)).toEqual([]);
    expect(cleanExam(exam)).toEqual({ tug: { notDone: "refusal" }, sts5: { notDone: "pain" } });
  });

  it("ambiente e vulnerabilidades: contagem, perda de peso herdada do link e abertura automática", () => {
    const signals = examSignals({ environment: ["rugs", "night_light", "no_grab_bars"] });
    expect(signals).toEqual([{ id: "environment", domain: "environment", value: 3 }]);
    expect(examSignalText(signals[0], "pt", ["rugs", "night_light", "no_grab_bars"])).toContain("Ambiente: 3 barreira(s)");
    expect(effectiveVulnerabilities({}, { weightLoss: "yes" })).toEqual(["weight_loss"]);
    expect(ids(examSignals({ vulnerabilities: ["choking"] }))).toEqual(["vuln_choking"]);
    expect(examSignalText(examSignals({ vulnerabilities: ["choking"] })[0], "pt")).toContain("Pode merecer avaliação de outro profissional");
    expect(vulnerabilitiesAutoOpen({ adlHelp: ["bath", "dress"] }, 70)).toBe(true);
    expect(vulnerabilitiesAutoOpen({ gaitAid: "walker" }, 70)).toBe(true);
    expect(vulnerabilitiesAutoOpen({}, 80)).toBe(true);
    expect(vulnerabilitiesAutoOpen({ adlHelp: ["bath"], gaitAid: "cane" }, 79)).toBe(false);
    expect(environmentHighlighted({ livesAlone: "yes", falls12m: "1_3" })).toBe(true);
    expect(environmentHighlighted({ livesAlone: "no", falls12m: "1_3" })).toBe(false);
  });

  it("a Parte B é oferecida a quem respondeu o módulo ou tem 60 anos ou mais", () => {
    expect(offersSeniorExam(link60(), null)).toBe(true);
    expect(offersSeniorExam({}, 60)).toBe(true);
    expect(offersSeniorExam({}, 59)).toBe(false);
    expect(offersSeniorExam(null, null)).toBe(false);
  });

  it("PA deitado e em pé no início: aberta com tontura ou queda no relato, ou com medida; recolhida nos demais", () => {
    expect(orthoStartsOpen({}, {})).toBe(false);
    expect(orthoStartsOpen(undefined, undefined)).toBe(false);
    expect(orthoStartsOpen({ falls12m: "1_3" }, {})).toBe(true);
    expect(orthoStartsOpen({ falls12m: "none" }, {})).toBe(false);
    expect(orthoStartsOpen({}, { lyingBp: { sys: 130, dia: null } })).toBe(true);
    expect(orthoStartsOpen({}, { orthoSymptoms: true })).toBe(true);
    // A PA de repouso sozinha não abre o bloco ortostático.
    expect(orthoStartsOpen({}, { restBp: { sys: 130, dia: 80 } })).toBe(false);
    expect(restVitalsFilled({ restBp: { sys: 130, dia: 80 } })).toBe(true);
    expect(restVitalsFilled({ spo2: 97 })).toBe(true);
    expect(restVitalsFilled({ tug: { seconds: 12 } })).toBe(false);
  });
});
