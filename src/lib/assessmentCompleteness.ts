/**
 * Completeness helpers for assessments.
 *
 * The clinical hypothesis is optional. An assessment the professional closed in
 * consultation with clinical content and no hypothesis is complete and is
 * classified as a functional assessment (`isFunctionalOnly`), never "incomplete".
 * "Incomplete" is kept for records without content (e.g. an imported strength
 * table alone) and for answers nobody closed in consultation.
 *
 * Generating only a clinical impression (which writes into `diagnosis`)
 * still does not count as a hypothesis.
 */

import { isPreventiveAssessment } from "./assessmentPurpose";
import { hasLaslett } from "./laslettCluster";

export function hasAnamnesisCore(assessment: any): boolean {
  const ad: any = assessment?.anamnesis_data || {};
  if (isPreventiveAssessment(ad)) return !!ad.preventionGoals?.length || !!ad.preventionGoalDetails?.trim();
  return !!(
    ad.chiefComplaint ||
    (Array.isArray(ad.chiefComplaints) && ad.chiefComplaints.length > 0) ||
    ad.customComplaint ||
    ad.painDuration ||
    ad.onset ||
    ad.evolution ||
    (Array.isArray(assessment?.pain_regions) && assessment.pain_regions.length > 0) ||
    assessment?.pain_score != null
  );
}

export type CompletenessLang = "pt" | "en" | "es";

/** Classification shown wherever the hypothesis would be, when the professional saved without one. */
export const FUNCTIONAL_ONLY_LABEL: Record<CompletenessLang, string> = {
  pt: "Avaliação funcional sem hipótese preliminar",
  en: "Functional assessment without a preliminary hypothesis",
  es: "Evaluación funcional sin hipótesis preliminar",
};

export function functionalOnlyLabel(lang?: string | null): string {
  return FUNCTIONAL_ONLY_LABEL[lang === "en" || lang === "es" ? lang : "pt"];
}

/** The stored diagnosis carries the classification instead of a hypothesis. */
export function isFunctionalOnlyDiagnosis(dx: any): boolean {
  return !!dx && typeof dx === "object" && dx.functionalOnly === true;
}

export function hasClinicalReasoning(assessment: any): boolean {
  const dx: any = assessment?.diagnosis || {};
  if (assessment?.final_hypothesis?.trim?.()) return true;
  if (isFunctionalOnlyDiagnosis(dx)) return false;
  return !!(dx.hypothesis || dx.title);
}

/** Closed by the professional in consultation (manual assessment or a link answer completed in person). */
function closedInConsultation(assessment: any): boolean {
  const ad: any = assessment?.anamnesis_data || {};
  return assessment?.status === "completed" && !!(ad.manualEntry || ad.completedInPerson);
}

/** Clinical content beyond an imported strength table: anamnesis, functional tests, questionnaires or 60+ data. */
function hasFunctionalRecord(assessment: any): boolean {
  const ad: any = assessment?.anamnesis_data || {};
  const exam = ad.senior?.exam;
  const answers = ad.senior?.answers;
  return (
    hasAnamnesisCore(assessment) ||
    (typeof ad.functionalTests === "string" && !!ad.functionalTests.trim()) ||
    hasLaslett(ad.laslettCluster) ||
    (Array.isArray(assessment?.test_results) && assessment.test_results.length > 0) ||
    (!!exam && typeof exam === "object" && Object.keys(exam).length > 0) ||
    (!!answers && typeof answers === "object" && Object.keys(answers).length > 0)
  );
}

/**
 * Complete assessment without a hypothesis: the classification is "functional assessment".
 * Also recognises records saved before the classification existed.
 */
export function isFunctionalOnly(assessment: any): boolean {
  if (!assessment || hasClinicalReasoning(assessment)) return false;
  return closedInConsultation(assessment) && hasFunctionalRecord(assessment);
}

/** Text for the hypothesis slot in lists: the hypothesis in force, else the functional classification. */
export function hypothesisOrClassification(assessment: any, lang?: string | null): string | null {
  const final = assessment?.final_hypothesis?.trim?.();
  if (final) return final;
  if (isFunctionalOnly(assessment)) return functionalOnlyLabel(lang);
  const h = assessment?.diagnosis?.hypothesis;
  return h ? String(h) : null;
}

export function hasOnlyClinicalImpression(assessment: any): boolean {
  const dx: any = assessment?.diagnosis || {};
  return !!dx.clinicalImpression && !hasClinicalReasoning(assessment);
}

export function isAssessmentIncomplete(assessment: any): boolean {
  if (!assessment) return false;
  if (isFunctionalOnly(assessment)) return false;
  return !hasClinicalReasoning(assessment) || !hasAnamnesisCore(assessment);
}
