import { assessmentAge, balanceReading, gripFacts, medicationList, factNumber } from "../_shared/assessmentFacts.ts";
import { resolveReferences, referenceValue } from "../_shared/seniorReferences.ts";
import { sarcfTotal } from "../_shared/seniorScores.ts";
import { KATZ_DEF, LAWTON_DEF, instrumentScore, meemTotal, meemSchoolingBand, MEEM_REFERENCE_ID, cleanGeneralState, cleanRooms } from "../_shared/seniorInstruments.ts";

export const SENIOR_IMPRESSION_RULE = `When the 60+ functional block exists, integrate falls, walking/transfers, TUG, chair-rise (including arm use), balance by position, SARC-F, grip by hand and orthostatic BP into the impression BEFORE secondary asymmetries. Screening is not diagnosis: reduced strength plus positive SARC-F is a descriptive finding, not confirmed sarcopenia or severity. No pain does not mean low functional need. Balance positions are recorded independently and in any order (0 s = could not hold it); describe each recorded position and never treat an unrecorded one as failed or passed. Missing tandem is an incomplete test, never normal or a proven failure. Use only the criterion provided. Never infer the number of trials from a consolidated value; cite the recorded value and say trials are not documented. Do not assign severity to a flexibility test without a documented protocol/reference. Do not call a difference clinically relevant solely because it exceeds 10%; describe the numbers without unsupported causality. Reconcile conflicting interview and clinician findings with explicit attribution; do not silently discard either. Do not infer medicines, correct drug names/doses, change STEPS phases, goals or referrals. General state and lung auscultation are the clinician's own findings: report them as recorded, in the examination part, without adding signs. Katz, Lawton and MEEM: cite only the totals in "instruments" (a total exists only when every item was answered) and never add items up yourself; they are screening scores, so never state dementia, cognitive decline or a dependence level beyond the recorded reading, and say nothing about MEEM cut-offs when "meemCut" is absent. Room-by-room notes describe the home as the clinician saw it. Use decimal commas in Portuguese and Spanish. Keep the overall narrative concise, without repeating the table.`;

/** Bounded current-assessment facts, recomputed on the server; contains no identity or contact data. */
export function buildSeniorContext(raw: any, extra: { schoolingYears?: number | null } = {}): string {
  const senior = raw?.senior || raw?.patientSnapshot?.senior;
  if (!senior || typeof senior !== "object") return "";
  const base = senior.answers || {};
  const e = senior.exam || {};
  const a = { ...base };
  const override = e.sarcf || {};
  for (const [field, key] of [["sarcfStrength", "strength"], ["sarcfAssist", "assist"], ["sarcfRise", "rise"], ["sarcfClimb", "climb"], ["falls12m", "falls"]]) if (override[key]) a[field] = override[key];
  // Autonomia, sentidos e alimentação perguntados em consulta valem como o relato do link.
  const consult = e.consult || {};
  for (const key of ["adlHelp", "vision", "hearing", "weightLoss", "appetite"]) if (Array.isArray(consult[key]) ? consult[key].length : consult[key]) a[key] = consult[key];
  const refs = resolveReferences(senior.refOverrides);
  const keys = ["falls12m", "fallInjury", "unsteady", "fearOfFalling", "dizzyOnStanding", "gaitAid", "medCount", "riskMeds", "adlHelp", "livesAlone", "vision", "hearing", "weightLoss", "appetite"];
  const answers = Object.fromEntries(keys.filter(k => a[k] != null).map(k => [k, Array.isArray(a[k]) ? a[k].slice(0, 10) : String(a[k]).slice(0, 80)]));
  const examKeys = ["restBp", "hr", "spo2", "rr", "auscultation", "lyingBp", "standing1Bp", "standing3Bp", "orthoSymptoms", "tug", "sts5", "balance", "calf", "environment", "vulnerabilities", "gds15", "cognitive"];
  const exam = Object.fromEntries(examKeys.filter(k => e[k] != null).map(k => [k, e[k]]));
  const general = cleanGeneralState(e.general);
  if (Object.keys(general).length) exam.general = general;
  const rooms = cleanRooms(e.rooms);
  if (Object.keys(rooms).length) exam.rooms = rooms;
  // Somas feitas aqui, nunca pelo modelo; sem todos os itens não há total.
  const scored = (def: typeof KATZ_DEF, answers: unknown) => {
    const r = instrumentScore(def, answers as Record<string, string>);
    return r.total != null ? { total: r.total, min: r.min, max: r.max, reading: r.band } : null;
  };
  const meem = meemTotal(e.cognitive?.domains).total ?? (e.cognitive?.instrument === "meem" ? factNumber(e.cognitive?.score) : null);
  const schooling = factNumber(e.cognitive?.schoolingYears) ?? factNumber(extra.schoolingYears);
  const band = schooling != null ? meemSchoolingBand(schooling) : null;
  const instruments = Object.fromEntries(Object.entries({
    katz: scored(KATZ_DEF, e.katz), lawton: scored(LAWTON_DEF, e.lawton),
    meemTotal: meem, meemCut: meem != null && band ? referenceValue(refs, MEEM_REFERENCE_ID[band]) : null,
  }).filter(([, v]) => v != null));
  const drops = (key: string) => {
    const lying = factNumber(e.lyingBp?.[key]);
    const standing = [e.standing1Bp, e.standing3Bp].map(bp => factNumber(bp?.[key])).filter((n): n is number => n != null);
    return lying != null && standing.length ? Math.max(...standing.map(v => lying - v)) : null;
  };
  const facts = {
    reportDate: senior.completedAt, age: assessmentAge(raw.birthDate || raw.patientSnapshot?.birthDate, String(senior.examAt || senior.completedAt || "").slice(0, 10)),
    answers, exam, ...(Object.keys(instruments).length ? { instruments } : {}), sarcf: sarcfTotal(a), grip: gripFacts(raw.strengthTable),
    balanceReading: balanceReading(e.balance, referenceValue(refs, "tandem_s")),
    orthoSystolicDrop: drops("sys"), orthoDiastolicDrop: drops("dia"),
    medicationsListed: medicationList(raw.medications || raw.continuousMedications).length || null,
    references: refs.map(r => ({ id: r.id, value: r.value, rule: r.rule, unit: r.unit })),
  };
  return `\n60+ MOBILITY AND FALLS — PRIMARY FUNCTIONAL CONTEXT (missing values are not normal results):\n${JSON.stringify(facts).slice(0, 18000)}`;
}