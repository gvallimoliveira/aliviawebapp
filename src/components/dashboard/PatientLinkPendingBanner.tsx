import { useEffect, useState } from "react";
import { Link2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { PATIENT_ACCOUNT_LINK_TEXTS } from "@/constants/patientAccountLinkTexts";
import { PATIENT_LINK_VERIFIED } from "@/lib/patientLinkProof";

/** Shown only while a care record exists for the account e-mail and the account has not proved it is the patient's. */
const PatientLinkPendingBanner = ({ userId }: { userId?: string }) => {
  const { language } = useLanguage();
  const t = (PATIENT_ACCOUNT_LINK_TEXTS[(language as keyof typeof PATIENT_ACCOUNT_LINK_TEXTS)] ?? PATIENT_ACCOUNT_LINK_TEXTS.pt).patient;
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setPending(false);
    if (!userId) return;
    let active = true;
    const load = (announce: boolean) =>
      // deno-lint-ignore no-explicit-any
      (supabase.rpc as any)("my_patient_link_status").then(({ data, error }: { data: unknown; error: unknown }) => {
        if (!active || error) return;
        setPending(data === "pending");
        if (announce && data === "verified") toast.success(t.linked);
      });
    void load(false);
    const onVerified = () => void load(true);
    window.addEventListener(PATIENT_LINK_VERIFIED, onVerified);
    return () => { active = false; window.removeEventListener(PATIENT_LINK_VERIFIED, onVerified); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!pending) return null;
  return (
    <div role="status" className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
      <p className="flex items-center gap-2 text-sm font-semibold"><Link2 className="h-4 w-4 shrink-0" />{t.title}</p>
      <p className="mt-1 text-sm">{t.body}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
        <li>{t.wayLink}</li>
        <li>{t.wayPro}</li>
      </ol>
    </div>
  );
};

export default PatientLinkPendingBanner;
