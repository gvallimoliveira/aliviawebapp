import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  PATIENT_LINK_PROOF_ADDED, PATIENT_LINK_VERIFIED, PROOF_RPC,
  forgetPatientLinkProofs, readPatientLinkProofs, type PatientLinkProof,
} from "@/lib/patientLinkProof";

/** After sign-in, replays the link proofs kept on this device so the patient record follows the account. */
const PatientLinkProofSync = () => {
  const { user } = useAuth();
  const userId = user?.id;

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
