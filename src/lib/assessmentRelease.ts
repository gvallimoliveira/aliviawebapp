import { supabase } from "@/integrations/supabase/client";

export const ASSESSMENT_RELEASE_EVENT = "alivia:assessment-release-changed";

/** A new assessment, or an incomplete one being finished, gets the closing reminder. */
export const shouldOfferReleaseAfterSave = (
  editAssessment?: { id?: string | null; status?: string | null } | null,
) => !editAssessment?.id || editAssessment.status !== "completed";

/**
 * The server RPC is the only write path for patient release. Direct table
 * writes are blocked by the database trigger; the event keeps open controls
 * for this same assessment in sync.
 */
export const setAssessmentPatientRelease = async (assessmentId: string, released: boolean) => {
  const { error } = await (supabase.rpc as any)("set_assessment_patient_release", {
    _assessment_id: assessmentId,
    _released: released,
  });
  if (!error && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ASSESSMENT_RELEASE_EVENT, {
      detail: { id: assessmentId, released },
    }));
  }
  return { error };
};
