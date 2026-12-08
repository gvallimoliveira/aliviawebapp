import { useCallback, useEffect, useRef, useState } from "react";
import { Info, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PATIENT_ACCOUNT_LINK_TEXTS } from "@/constants/patientAccountLinkTexts";
import { PATIENT_LINK_VERIFIED } from "@/lib/patientLinkProof";
import { cooldownLeft, lastLinkEmailAt, sendPatientLinkEmail } from "@/lib/patientLinkEmail";

type SendState = "idle" | "sending" | "sent" | "rate_limited" | "error";

/**
 * Shown only while a care record exists for the account e-mail and the account has not proved it is
 * the patient's. The e-mail link is the default way; the received links and the care team are the reserve.
 */
const PatientLinkPendingBanner = ({ userId, email }: { userId?: string; email?: string | null }) => {
  const { language } = useLanguage();
  const t = (PATIENT_ACCOUNT_LINK_TEXTS[(language as keyof typeof PATIENT_ACCOUNT_LINK_TEXTS)] ?? PATIENT_ACCOUNT_LINK_TEXTS.pt).patient;
  const [pending, setPending] = useState(false);
  const [sendState, setSendState] = useState<SendState>("idle");
  const [lastAt, setLastAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const autoSentFor = useRef<string | null>(null);

  const send = useCallback(async (manual: boolean) => {
    if (!userId || !email) return;
    setSendState("sending");
    const result = await sendPatientLinkEmail(userId, email);
    if (result === "verified") { window.dispatchEvent(new Event(PATIENT_LINK_VERIFIED)); return; }
    if (result === "sent") {
      setLastAt(Date.now());
      setNow(Date.now());
      setSendState("sent");
      if (manual) toast.success(t.resent);
      return;
    }
    setSendState(result === "none" ? "idle" : result);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, email]);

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

  // The first time this device sees the account waiting, the confirmation e-mail goes out by itself.
  useEffect(() => {
    if (!pending || !userId || !email || autoSentFor.current === userId) return;
    autoSentFor.current = userId;
    const at = lastLinkEmailAt(userId);
    if (at) { setLastAt(at); setSendState("sent"); } else void send(false);
  }, [pending, userId, email, send]);

  const left = cooldownLeft(lastAt, now);
  useEffect(() => {
    if (!pending || left <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pending, left > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pending) return null;
  const message = sendState === "sending" ? t.sending
    : sendState === "rate_limited" ? t.rateLimited
    : sendState === "error" ? t.sendError
    : t.body(email || "");
  return (
    <div role="status" className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
      <div className="flex items-start gap-2">
        <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="min-w-0 flex-1 text-sm font-semibold">{t.title}</p>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label={t.whyLabel} className="shrink-0 rounded-full p-0.5 hover:bg-amber-200/60 dark:hover:bg-amber-500/20">
              <Info className="h-4 w-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 text-xs leading-relaxed">
            <p className="mb-1 font-semibold">{t.whyLabel}</p>
            {t.why}
          </PopoverContent>
        </Popover>
      </div>
      <p className="mt-1 break-words text-sm">{message}</p>
      <p className="mt-1 text-xs opacity-80">{t.spam}</p>
      <Button
        type="button" size="sm" variant="outline"
        className="mt-2 h-8 border-amber-400 bg-transparent"
        disabled={sendState === "sending" || left > 0 || !email}
        onClick={() => void send(true)}
      >
        {sendState === "sending" && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
        {left > 0 ? t.resendIn(Math.ceil(left / 1000)) : t.resend}
      </Button>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-medium">{t.otherWays}</summary>
        <ol className="mt-1 list-decimal space-y-1 pl-5">
          <li>{t.wayLink}</li>
          <li>{t.wayPro}</li>
        </ol>
      </details>
    </div>
  );
};

export default PatientLinkPendingBanner;
