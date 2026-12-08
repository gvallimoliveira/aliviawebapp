import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  PATIENT_LINK_PROOF_ADDED, PATIENT_LINK_VERIFIED, PROOF_RPC,
  forgetPatientLinkProofs, readPatientLinkProofs, type PatientLinkProof,
} from "@/lib/patientLinkProof";
import { sessionProvesEmail } from "@/lib/patientLinkEmail";

/** After sign-in, confirms the account by the e-mail link it came from or by the link proofs kept on this device. */
const PatientLinkProofSync = () => {
  const { user, session } = useAuth();
  const userId = user?.id;
  const cameFromEmail = sessionProvesEmail(session?.access_token);

  useEffect(() => {
    if (!userId || !cameFromEmail) return;
    let active = true;
    // deno-lint-ignore no-explicit-any
    (supabase.rpc as any)("verify_patient_link_by_email").then(({ data, error }: { data: unknown; error: unknown }) => {
      if (active && !error && data === true) window.dispatchEvent(new Event(PATIENT_LINK_VERIFIED));
    });
    return () => { active = false; };
  }, [userId, cameFromEmail]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let running = false;
    const run = async () => {
      if (running) return;
      const proofs = readPatientLinkProofs();
      if (!proofs.length) return;
      running = true;
      const used: PatientLinkProof[] = [];
      for (const proof of proofs) {
        const { fn, arg } = PROOF_RPC[proof.kind];
        // deno-lint-ignore no-explicit-any
        const { data, error } = await (supabase.rpc as any)(fn, { [arg]: proof.value });
        if (!error && data === true) used.push(proof);
      }
      running = false;
      if (!active || !used.length) return;
      forgetPatientLinkProofs(used);
      window.dispatchEvent(new Event(PATIENT_LINK_VERIFIED));
    };
    void run();
    window.addEventListener(PATIENT_LINK_PROOF_ADDED, run);
    return () => { active = false; window.removeEventListener(PATIENT_LINK_PROOF_ADDED, run); };
  }, [userId]);

  return null;
};

export default PatientLinkProofSync;
