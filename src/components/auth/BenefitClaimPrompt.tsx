import { useEffect, useState } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { hasOpenClaim, normalizeBenefitCode, type BenefitClaimStatus } from "@/lib/benefitClaim";

const TEXTS = {
  pt: {
    title: "Ative o acesso liberado para você",
    desc: "Há um acesso liberado para este e-mail. Digite o código que você recebeu de quem liberou. Ele é pedido uma única vez.",
    label: "Código de ativação",
    confirm: "Ativar",
    later: "Agora não",
    invalid: (n: number) => `Código incorreto. Restam ${n} tentativa${n === 1 ? "" : "s"}.`,
    locked: "Código bloqueado por tentativas erradas. Peça um novo código a quem liberou o acesso.",
    done: "Acesso ativado nesta conta.",
    continue: "Continuar",
    error: "Não foi possível verificar o código. Tente de novo.",
  },
  en: {
    title: "Activate the access granted to you",
    desc: "An access was granted to this email. Enter the code you received from the person who granted it. It is asked only once.",
    label: "Activation code",
    confirm: "Activate",
    later: "Not now",
    invalid: (n: number) => `Wrong code. ${n} attempt${n === 1 ? "" : "s"} left.`,
    locked: "Code locked after wrong attempts. Ask the person who granted the access for a new code.",
    done: "Access activated on this account.",
    continue: "Continue",
    error: "Could not check the code. Try again.",
  },
  es: {
    title: "Activa el acceso liberado para ti",
    desc: "Hay un acceso liberado para este correo. Escribe el código que recibiste de quien lo liberó. Se pide una sola vez.",
    label: "Código de activación",
    confirm: "Activar",
    later: "Ahora no",
    invalid: (n: number) => `Código incorrecto. Queda${n === 1 ? "" : "n"} ${n} intento${n === 1 ? "" : "s"}.`,
    locked: "Código bloqueado por intentos incorrectos. Pide un código nuevo a quien liberó el acceso.",
    done: "Acceso activado en esta cuenta.",
    continue: "Continuar",
    error: "No se pudo verificar el código. Inténtalo de nuevo.",
  },
};

const dismissKey = (uid: string) => `benefit-claim-dismissed:${uid}`;

/** Asks once, right after sign-up or sign-in, for the code of a benefit granted to this email. */
const BenefitClaimPrompt = () => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const t = TEXTS[(language as keyof typeof TEXTS)] ?? TEXTS.pt;
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<BenefitClaimStatus | null>(null);
  const userId = user?.id;

  useEffect(() => {
    setOpen(false); setCode(""); setMessage(null); setStatus(null);
    if (!userId || sessionStorage.getItem(dismissKey(userId))) return;
    let active = true;
    supabase.rpc("my_pending_benefit_claims").then(({ data, error }) => {
      if (active && !error && hasOpenClaim(data)) setOpen(true);
    });
    return () => { active = false; };
  }, [userId]);

  const dismiss = () => {
    if (userId) sessionStorage.setItem(dismissKey(userId), "1");
    setOpen(false);
  };

  const submit = async () => {
    const value = normalizeBenefitCode(code);
    if (!value || busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("claim_benefit_code", { p_code: value });
    setBusy(false);
    if (error) { setMessage(t.error); return; }
    const result = data as { status: BenefitClaimStatus; attempts_left?: number };
    setStatus(result.status);
    if (result.status === "claimed") setMessage(t.done);
    else if (result.status === "invalid") setMessage(t.invalid(result.attempts_left ?? 0));
    else if (result.status === "locked") setMessage(t.locked);
    else setOpen(false);
  };

  const claimed = status === "claimed";
  const locked = status === "locked";

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) dismiss(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />{t.title}</DialogTitle>
          <DialogDescription>{t.desc}</DialogDescription>
        </DialogHeader>
        {!claimed && !locked && (
          <div className="space-y-1.5">
            <Label htmlFor="benefit-claim-code">{t.label}</Label>
            <Input
              id="benefit-claim-code"
              value={code}
              autoComplete="one-time-code"
              autoCapitalize="characters"
              className="font-mono tracking-widest"
              maxLength={16}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
            />
          </div>
        )}
        {message && <p role="status" className={`text-sm ${claimed ? "text-primary" : "text-destructive"}`}>{message}</p>}
        <DialogFooter className="gap-2">
          {claimed ? (
            // Explicit click: reloading re-reads plans and brands with the new access.
            <Button onClick={() => window.location.reload()}>{t.continue}</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={dismiss}>{t.later}</Button>
              {!locked && (
                <Button onClick={() => void submit()} disabled={busy || !normalizeBenefitCode(code)}>
                  {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}{t.confirm}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BenefitClaimPrompt;
