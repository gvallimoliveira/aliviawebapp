/**
 * Proofs that this device received something only the professional's patient gets (exercise link,
 * personal assessment link, the assessment it answered). They are replayed after sign-in so the
 * account is linked to the patient record without typing anything.
 */
export type PatientLinkProof = { kind: "hep" | "assessment" | "patientToken"; value: string };

export const PATIENT_LINK_PROOF_KEY = "alivia:patient-link-proofs";
export const PATIENT_LINK_PROOF_ADDED = "patient-link-proof-added";
export const PATIENT_LINK_VERIFIED = "patient-link-verified";
const MAX_PROOFS = 12;

export const PROOF_RPC: Record<PatientLinkProof["kind"], { fn: string; arg: string }> = {
  hep: { fn: "verify_patient_link_by_hep", arg: "_token" },
  assessment: { fn: "verify_patient_link_by_assessment", arg: "_assessment_id" },
  patientToken: { fn: "verify_patient_link_by_patient_token", arg: "_token" },
};

export function mergeProof(list: PatientLinkProof[], proof: PatientLinkProof): PatientLinkProof[] {
  if (!proof.value || proof.value.length < 8) return list;
  const rest = list.filter((p) => !(p.kind === proof.kind && p.value === proof.value));
  return [...rest, proof].slice(-MAX_PROOFS);
}

export function readPatientLinkProofs(): PatientLinkProof[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PATIENT_LINK_PROOF_KEY) || "[]");
    return Array.isArray(raw)
      ? raw.filter((p) => p && typeof p.value === "string" && p.kind in PROOF_RPC)
      : [];
  } catch {
    return [];
  }
}

export function rememberPatientLinkProof(proof: PatientLinkProof) {
  try {
    const next = mergeProof(readPatientLinkProofs(), proof);
    localStorage.setItem(PATIENT_LINK_PROOF_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(PATIENT_LINK_PROOF_ADDED));
  } catch {
    /* private mode: the professional can still confirm the account */
  }
}

export function forgetPatientLinkProofs(used: PatientLinkProof[]) {
  try {
    const left = readPatientLinkProofs().filter((p) => !used.some((u) => u.kind === p.kind && u.value === p.value));
    localStorage.setItem(PATIENT_LINK_PROOF_KEY, JSON.stringify(left));
  } catch {
    /* nothing to clean */
  }
}
