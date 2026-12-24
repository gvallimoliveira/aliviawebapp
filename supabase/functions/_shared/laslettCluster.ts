/**
 * Laslett cluster for sacroiliac joint pain: recorded results and their reading.
 * Pure and deterministic (no AI), shared by screen, reports and AI prompts.
 *
 * Source read in full: Laslett M, Aprill CN, McDonald B, Young SB. Manual Therapy
 * 2005;10:207-218. Two rules, never to be mixed:
 *  - 2 or more positives among 4 tests (distraction, thigh thrust, compression,
 *    sacral thrust): sensitivity 88%, specificity 78% (Table 6). Gaenslen is not
 *    part of this rule; testing may stop at the second positive.
 *  - 3 or more positives among 6 tests (those 4 + Gaenslen right + Gaenslen left):
 *    sensitivity 94%, specificity 78% (Table 4).
 *  - All six negative: the joint is unlikely as the source of the current pain.
 * A test is positive only when it reproduces the patient's familiar pain.
 * A test that was not done is never read as negative.
 */
export type LaslettLang = "pt" | "en" | "es";
export type LaslettResult = "positive" | "negative";

export const LASLETT_CORE = ["distraction", "thighThrust", "compression", "sacralThrust"] as const;
export const LASLETT_GAENSLEN = ["gaenslenRight", "gaenslenLeft"] as const;
export const LASLETT_TESTS = [...LASLETT_CORE, ...LASLETT_GAENSLEN] as const;
export type LaslettTestId = (typeof LASLETT_TESTS)[number];
export type LaslettCluster = Partial<Record<LaslettTestId, LaslettResult>>;

export const LASLETT_MIN_OF_4 = 2;
export const LASLETT_MIN_OF_6 = 3;

/** Keeps only known tests with a recorded result; anything else is "not done". */
export function cleanLaslett(raw: unknown): LaslettCluster {
  const out: LaslettCluster = {};
  if (!raw || typeof raw !== "object") return out;
  for (const id of LASLETT_TESTS) {
    const v = (raw as Record<string, unknown>)[id];
    if (v === "positive" || v === "negative") out[id] = v;
  }
  return out;
}

export const hasLaslett = (raw: unknown): boolean => Object.keys(cleanLaslett(raw)).length > 0;

export type LaslettStatus = "positive" | "negative" | "incomplete";

export interface LaslettReading {
  /** How many of the 4 core tests were done, and how many reproduced the familiar pain. */
  done4: number;
  positive4: number;
  /** positive: 2+ of 4. negative: 2 can no longer be reached. incomplete: still undecided. */
  status: LaslettStatus;
  /** Present only when both Gaenslen sides were recorded. */
  six: null | {
    done: number;
    positive: number;
    /** true: 3+ of 6. false: 3 can no longer be reached. null: undecided (core tests missing). */
    rule: boolean | null;
    /** All six done and none reproduced the familiar pain. */
    allNegative: boolean;
  };
}

export function laslettReading(raw: unknown): LaslettReading | null {
  const c = cleanLaslett(raw);
  const done = (ids: readonly LaslettTestId[]) => ids.filter((id) => c[id]).length;
  const pos = (ids: readonly LaslettTestId[]) => ids.filter((id) => c[id] === "positive").length;
  const done4 = done(LASLETT_CORE);
  const doneAll = done(LASLETT_TESTS);
  if (doneAll === 0) return null;
  const positive4 = pos(LASLETT_CORE);
  const status: LaslettStatus = positive4 >= LASLETT_MIN_OF_4
    ? "positive"
    : positive4 + (LASLETT_CORE.length - done4) < LASLETT_MIN_OF_4 ? "negative" : "incomplete";
  let six: LaslettReading["six"] = null;
  if (done(LASLETT_GAENSLEN) === LASLETT_GAENSLEN.length) {
    const positive = pos(LASLETT_TESTS);
    const missing = LASLETT_TESTS.length - doneAll;
    six = {
      done: doneAll,
      positive,
      rule: positive >= LASLETT_MIN_OF_6 ? true : positive + missing < LASLETT_MIN_OF_6 ? false : null,
      allNegative: missing === 0 && positive === 0,
    };
  }
  return { done4, positive4, status, six };
}

const pick = <T,>(lang: LaslettLang, v: Record<LaslettLang, T>): T => v[lang] ?? v.pt;

const NAMES: Record<LaslettTestId, Record<LaslettLang, string>> = {
  distraction: { pt: "Distração", en: "Distraction", es: "Distracción" },
  thighThrust: { pt: "Thigh thrust", en: "Thigh thrust", es: "Thigh thrust" },
  compression: { pt: "Compressão", en: "Compression", es: "Compresión" },
  sacralThrust: { pt: "Sacral thrust", en: "Sacral thrust", es: "Sacral thrust" },
  gaenslenRight: { pt: "Gaenslen direito", en: "Gaenslen right", es: "Gaenslen derecho" },
  gaenslenLeft: { pt: "Gaenslen esquerdo", en: "Gaenslen left", es: "Gaenslen izquierdo" },
};
export const laslettTestName = (id: LaslettTestId, lang: LaslettLang = "pt"): string => pick(lang, NAMES[id]);

export const laslettTitle = (lang: LaslettLang = "pt"): string => pick(lang, {
  pt: "Cluster de Laslett (sacroilíaca)",
  en: "Laslett cluster (sacroiliac)",
  es: "Clúster de Laslett (sacroilíaca)",
});

export const laslettResultLabel = (r: LaslettResult, lang: LaslettLang = "pt"): string => pick(lang, r === "positive"
  ? { pt: "positivo", en: "positive", es: "positivo" }
  : { pt: "negativo", en: "negative", es: "negativo" });

/** Printed wherever the reading is shown: both rules, each with its own figures. */
export const laslettReference = (lang: LaslettLang = "pt"): string => pick(lang, {
  pt: "Laslett et al., 2005. 2 de 4 testes: sensibilidade 88%, especificidade 78%. 3 de 6 testes: sensibilidade 94%, especificidade 78%.",
  en: "Laslett et al., 2005. 2 of 4 tests: sensitivity 88%, specificity 78%. 3 of 6 tests: sensitivity 94%, specificity 78%.",
  es: "Laslett et al., 2005. 2 de 4 pruebas: sensibilidad 88%, especificidad 78%. 3 de 6 pruebas: sensibilidad 94%, especificidad 78%.",
});

/** `screen` speaks to the examiner; `report` is read by third parties and drops the direct address. */
export type LaslettAudience = "screen" | "report";

/** Descriptive sentences for a reading, in order. Never a diagnosis. */
export function laslettSentences(reading: LaslettReading, lang: LaslettLang = "pt", audience: LaslettAudience = "report"): string[] {
  const out: string[] = [];
  const { done4, positive4, status, six } = reading;
  if (six?.allNegative) {
    out.push(pick(lang, {
      pt: "Nenhum dos 6 testes reproduziu a dor conhecida. Pelo estudo original, isso torna a sacroilíaca improvável como fonte da dor atual.",
      en: "None of the 6 tests reproduced the familiar pain. According to the original study, this makes the sacroiliac joint unlikely as the source of the current pain.",
      es: "Ninguna de las 6 pruebas reprodujo el dolor conocido. Según el estudio original, esto hace improbable la sacroilíaca como fuente del dolor actual.",
    }));
    return out;
  }
  if (status === "positive") {
    const tail = audience === "screen"
      ? pick(lang, { pt: "; a decisão clínica é sua.", en: "; the clinical decision is yours.", es: "; la decisión clínica es suya." })
      : ".";
    out.push(pick(lang, {
      pt: `Cluster de Laslett positivo (${positive4} de 4; regra de 2 ou mais de 4). Apoia a sacroilíaca como fonte provável da dor`,
      en: `Laslett cluster positive (${positive4} of 4; rule of 2 or more of 4). Supports the sacroiliac joint as a likely source of the pain`,
      es: `Clúster de Laslett positivo (${positive4} de 4; regla de 2 o más de 4). Apoya la sacroilíaca como fuente probable del dolor`,
    }) + tail);
  } else if (status === "negative") {
    out.push(pick(lang, {
      pt: `Cluster de Laslett negativo (${positive4} de 4 positivo${positive4 === 1 ? "" : "s"}; ${done4} de 4 testes realizados).`,
      en: `Laslett cluster negative (${positive4} of 4 positive; ${done4} of 4 tests done).`,
      es: `Clúster de Laslett negativo (${positive4} de 4 positivo${positive4 === 1 ? "" : "s"}; ${done4} de 4 pruebas realizadas).`,
    }));
  } else if (done4 > 0) {
    out.push(pick(lang, {
      pt: `${done4} de 4 testes realizados, ${positive4} positivo${positive4 === 1 ? "" : "s"}. Ainda sem leitura do cluster: teste não feito não conta como negativo.`,
      en: `${done4} of 4 tests done, ${positive4} positive. No cluster reading yet: a test not done does not count as negative.`,
      es: `${done4} de 4 pruebas realizadas, ${positive4} positiva${positive4 === 1 ? "" : "s"}. Aún sin lectura del clúster: una prueba no realizada no cuenta como negativa.`,
    }));
  }
  if (six && six.rule !== null) {
    out.push(pick(lang, six.rule
      ? {
        pt: `Com Gaenslen direito e esquerdo: ${six.positive} de 6 positivos (regra de 3 ou mais de 6 atendida).`,
        en: `With Gaenslen right and left: ${six.positive} of 6 positive (rule of 3 or more of 6 met).`,
        es: `Con Gaenslen derecho e izquierdo: ${six.positive} de 6 positivas (regla de 3 o más de 6 cumplida).`,
      }
      : {
        pt: `Com Gaenslen direito e esquerdo: ${six.positive} de 6 positivo${six.positive === 1 ? "" : "s"} (regra de 3 ou mais de 6 não atendida).`,
        en: `With Gaenslen right and left: ${six.positive} of 6 positive (rule of 3 or more of 6 not met).`,
        es: `Con Gaenslen derecho e izquierdo: ${six.positive} de 6 positiva${six.positive === 1 ? "" : "s"} (regla de 3 o más de 6 no cumplida).`,
      }));
  }
  return out;
}

/** "Distração: positivo · Compressão: negativo": only the tests that were done. */
export function laslettResultsLine(raw: unknown, lang: LaslettLang = "pt"): string {
  const c = cleanLaslett(raw);
  return LASLETT_TESTS.filter((id) => c[id]).map((id) => `${laslettTestName(id, lang)}: ${laslettResultLabel(c[id]!, lang)}`).join(" · ");
}

/** Full block for reports and summaries; empty when nothing was recorded. */
export function laslettReportText(raw: unknown, lang: LaslettLang = "pt"): string {
  const reading = laslettReading(raw);
  if (!reading) return "";
  return [
    `${laslettTitle(lang)}: ${laslettResultsLine(raw, lang)}.`,
    ...laslettSentences(reading, lang, "report"),
    laslettReference(lang),
  ].join("\n");
}

/** Free-text exam findings followed by the recorded cluster, for every reader of that text. */
export function withLaslettText(functionalTests: unknown, raw: unknown, lang: LaslettLang = "pt"): string {
  const text = typeof functionalTests === "string" ? functionalTests.trim() : "";
  const block = laslettReportText(raw, lang);
  return [text, block].filter(Boolean).join("\n\n");
}

export const LASLETT_RULE =
  "LASLETT CLUSTER: the recorded results and their reading below are computed by the system from the examiner's entries (Laslett et al., 2005: 2 or more of 4 tests = sensitivity 88%, specificity 78%; 3 or more of 6 tests = sensitivity 94%, specificity 78%). Quote the counts exactly as given, never mix the two rules and never state other accuracy figures. A positive cluster supports the sacroiliac joint as a likely pain source; it is not a confirmed diagnosis. A test that was not done is not negative.";

/** English block for AI prompts; empty when nothing was recorded. */
export function laslettPromptBlock(raw: unknown): string {
  const text = laslettReportText(raw, "en");
  return text ? `- **LASLETT CLUSTER (recorded by the physiotherapist, read by fixed rule):**\n${text}\n${LASLETT_RULE}` : "";
}
