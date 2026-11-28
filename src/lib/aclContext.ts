import { KNEE_REGION_IDS } from "./kneeQuestionnaireSelection";

/** ACL-RSI is an optional complement for ACL rehabilitation: it measures
 *  psychological readiness, not knee function, so it never competes with the
 *  single knee instrument (KOOS/IKDC/VISA-P/Kujala). Pure rule, no AI. */
export const ACL_RSI_ID = "acl_rsi";

/** "acl" = the record mentions the ACL; "knee" = knee marked without that
 *  mention (offered one tap away); null = not offered. */
export type AclRelevance = "acl" | "knee" | null;

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Whole-word match: "lca" also lives inside common words such as "alcançar".
const ACL_RE = /\blca\b|\bacl\b|cruzado anterior|anterior cruciate/;

export const mentionsAcl = (text: string | null | undefined): boolean => ACL_RE.test(norm(text || ""));

const TEXT_KEYS = [
  "chiefComplaint", "customComplaint", "additionalComplaint", "complaintDescription", "history",
  "previousSurgeries", "previousTreatments", "surgeryDetails", "aggravatingFactors", "clinicalNotes", "notes",
];

type AssessmentLike = { anamnesis_data?: any; pain_regions?: string[] | null };

export function aclRelevance(assessments: AssessmentLike[] | null | undefined): AclRelevance {
  let knee = false;
  for (const a of assessments || []) {
    const an = a?.anamnesis_data || {};
    const text = [...TEXT_KEYS.map((k) => an[k]), ...(Array.isArray(an.chiefComplaints) ? an.chiefComplaints : [])]
      .filter((v) => typeof v === "string")
      .join(" ");
    if (mentionsAcl(text)) return "acl";
    const regions: string[] = [...(Array.isArray(a?.pain_regions) ? a.pain_regions : []), ...(Array.isArray(an.painRegions) ? an.painRegions : [])];
    if (regions.some((r) => KNEE_REGION_IDS.includes(r))) knee = true;
  }
  return knee ? "knee" : null;
}
