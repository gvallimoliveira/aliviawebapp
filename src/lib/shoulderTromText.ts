// Wording of the shoulder total rotation arc for screens and reports (pt/en/es). The numbers come only from
// `shoulderTrom.ts`; the reading stays descriptive (bands set by the clinical lead), never a diagnosis.
import type { ShoulderTrom, TromBand, TromSide } from "@/lib/shoulderTrom";

type Tri = { pt: string; en: string; es: string };
const tri = (t: Tri, lang: string) => (lang === "en" ? t.en : lang === "es" ? t.es : t.pt);

const TITLE: Tri = { pt: "Arco total de rotação do ombro (TROM)", en: "Shoulder total rotation arc (TROM)", es: "Arco total de rotación del hombro (TROM)" };
const FORMULA: Tri = { pt: "Rotação externa + rotação interna de cada lado", en: "External + internal rotation of each side", es: "Rotación externa + rotación interna de cada lado" };
const LEFT: Tri = { pt: "Esquerdo", en: "Left", es: "Izquierdo" };
const RIGHT: Tri = { pt: "Direito", en: "Right", es: "Derecho" };
const DIFF: Tri = { pt: "Diferença entre os lados", en: "Side difference", es: "Diferencia entre lados" };
const ER: Tri = { pt: "RE", en: "ER", es: "RE" };
const IR: Tri = { pt: "RI", en: "IR", es: "RI" };
const BAND: Record<TromBand, Tri> = {
  desired: { pt: "até 5° · faixa desejável", en: "up to 5° · desirable range", es: "hasta 5° · rango deseable" },
  reference: { pt: "acima de 5° e até 10° · dentro do limite de referência", en: "above 5° and up to 10° · within the reference limit", es: "más de 5° y hasta 10° · dentro del límite de referencia" },
  above: { pt: "acima de 10° · além do limite de referência", en: "above 10° · beyond the reference limit", es: "más de 10° · por encima del límite de referencia" },
};
const AMBIGUOUS: Tri = {
  pt: "TROM não calculado: há mais de uma linha de rotação interna ou externa do ombro. Mantenha uma linha de cada rotação para o cálculo.",
  en: "TROM not computed: there is more than one internal or external shoulder rotation row. Keep one row of each rotation for the calculation.",
  es: "TROM no calculado: hay más de una fila de rotación interna o externa del hombro. Mantenga una fila de cada rotación para el cálculo.",
};

export const tromTitle = (lang: string) => tri(TITLE, lang);
export const tromFormula = (lang: string) => tri(FORMULA, lang);
export const tromAmbiguous = (lang: string) => tri(AMBIGUOUS, lang);
export const tromBandText = (band: TromBand, lang: string) => tri(BAND[band], lang);
export const tromSideText = (side: "left" | "right", value: TromSide, lang: string) =>
  `${tri(side === "left" ? LEFT : RIGHT, lang)} ${value.total}° (${tri(ER, lang)} ${value.er}° + ${tri(IR, lang)} ${value.ir}°)`;
export const tromDifferenceLabel = (lang: string) => tri(DIFF, lang);

/** One report line: both arcs, the difference and its band. */
export const tromLine = (t: Extract<ShoulderTrom, { status: "ok" }>, lang: string) =>
  `${tromSideText("left", t.left, lang)} · ${tromSideText("right", t.right, lang)} · ${tri(DIFF, lang)} ${t.difference}° (${tromBandText(t.band, lang)})`;
