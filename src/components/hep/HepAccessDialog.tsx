import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidEmailFormat } from "@/lib/emailValidation";
import { isExistingAccountError } from "@/lib/authErrors";
import { hepAccessMode, type HepPatientContext } from "@/lib/hepVideo";

type Lang = "pt" | "en" | "es";
const TEXTS: Record<string, Record<Lang, string>> = {
  login_title: { pt: "Entrar no meu painel", en: "Sign in to my panel", es: "Entrar en mi panel" },
  signup_title: { pt: "Criar acesso ao meu painel", en: "Create access to my panel", es: "Crear acceso a mi panel" },
  login_desc: { pt: "Informe sua senha para ver exercícios, check-in e evolução em um só lugar.", en: "Enter your password to see exercises, check-in and progress in one place.", es: "Ingrese su contraseña para ver ejercicios, check-in y evolución en un solo lugar." },
  signup_desc: { pt: "Escolha uma senha. Seu e-mail já está no cadastro feito pelo seu fisioterapeuta.", en: "Choose a password. Your e-mail is already in the record made by your physiotherapist.", es: "Elija una contraseña. Su correo ya está en el registro hecho por su fisioterapeuta." },
  signup_desc_blank: { pt: "Informe seu e-mail e escolha uma senha.", en: "Enter your e-mail and choose a password.", es: "Ingrese su correo y elija una contraseña." },
  email: { pt: "E-mail", en: "E-mail", es: "Correo" },
  password: { pt: "Senha", en: "Password", es: "Contraseña" },
  new_password: { pt: "Crie uma senha (mínimo 6 caracteres)", en: "Create a password (at least 6 characters)", es: "Cree una contraseña (mínimo 6 caracteres)" },
  login_cta: { pt: "Entrar", en: "Sign in", es: "Entrar" },
  signup_cta: { pt: "Ativar meu painel", en: "Activate my panel", es: "Activar mi panel" },
  to_signup: { pt: "Primeiro acesso? Criar senha", en: "First time? Create a password", es: "¿Primer acceso? Crear contraseña" },
  to_login: { pt: "Já tenho senha", en: "I already have a password", es: "Ya tengo contraseña" },
  forgot: { pt: "Esqueci minha senha", en: "I forgot my password", es: "Olvidé mi contraseña" },
  reset_sent: { pt: "Enviamos um link para redefinir a senha no seu e-mail.", en: "We sent a password reset link to your e-mail.", es: "Enviamos un enlace para restablecer la contraseña a su correo." },
  bad_email: { pt: "E-mail inválido. Confira e tente de novo.", en: "Invalid e-mail. Check it and try again.", es: "Correo inválido. Revíselo e intente de nuevo." },
  short_password: { pt: "A senha precisa ter pelo menos 6 caracteres.", en: "The password needs at least 6 characters.", es: "La contraseña necesita al menos 6 caracteres." },
  bad_login: { pt: "E-mail ou senha incorretos.", en: "Wrong e-mail or password.", es: "Correo o contraseña incorrectos." },
  exists: { pt: "Este e-mail já tem acesso. Entre com a sua senha.", en: "This e-mail already has access. Sign in with your password.", es: "Este correo ya tiene acceso. Entre con su contraseña." },
  generic: { pt: "Não foi possível concluir. Tente de novo.", en: "Could not finish. Please try again.", es: "No fue posible concluir. Intente de nuevo." },
  optional: { pt: "Opcional: seus exercícios continuam abertos neste link sem senha.", en: "Optional: your exercises stay open on this link without a password.", es: "Opcional: sus ejercicios siguen abiertos en este enlace sin contraseña." },
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: HepPatientContext | null;
  patientName: string;
  language: string;
}

/** Optional sign-in from the exercise link: the e-mail comes from the patient record, so only the password is typed. */
const HepAccessDialog = ({ open, onOpenChange, context, patientName, language }: Props) => {
  const lang: Lang = language === "en" || language === "es" ? language : "pt";
  const tx = (key: string) => TEXTS[key][lang];
  const navigate = useNavigate();
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMode(hepAccessMode(context));
    setEmail(context?.email ?? "");
    setPassword("");
    setError(null);
    setNotice(null);
    setBusy(false);
  }, [open, context]);

  const enter = (session: { user?: { user_metadata?: Record<string, unknown> } } | null | undefined) => {
    if (session?.user?.user_metadata?.force_password_reset) {
      navigate("/reset-password", { replace: true, state: { forceReset: true } });
      return;
    }
    navigate("/dashboard");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const normalized = email.trim().toLowerCase();
    setError(null);
    setNotice(null);
    if (!isValidEmailFormat(normalized)) { setError(tx("bad_email")); return; }
    if (password.length < 6) { setError(tx("short_password")); return; }
    setBusy(true);
    try {
      if (mode === "login") {
        const { error: err, session } = await signIn(normalized, password);
        if (err || !session) { setError(err && !/invalid login/i.test(String(err.message)) ? err.message || tx("generic") : tx("bad_login")); return; }
        enter(session);
        return;
      }
      const { error: err, session } = await signUp(normalized, password, patientName.trim());
      if (err && isExistingAccountError(err)) { setMode("login"); setPassword(""); setNotice(tx("exists")); return; }
      if (err) { setError(err.message || tx("generic")); return; }
      if (session) { enter(session); return; }
      const retry = await signIn(normalized, password);
      if (retry.error || !retry.session) { setError(tx("generic")); return; }
      enter(retry.session);
    } catch {
      setError(tx("generic"));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    const normalized = email.trim().toLowerCase();
    setError(null);
    if (!isValidEmailFormat(normalized)) { setError(tx("bad_email")); return; }
    setBusy(true);
    const { error: err } = await resetPassword(normalized);
    setBusy(false);
    if (err) setError(err.message || tx("generic")); else setNotice(tx("reset_sent"));
  };

  const prefilled = Boolean(context?.email);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-sm"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (prefilled ? passwordRef : emailRef).current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{tx(mode === "login" ? "login_title" : "signup_title")}</DialogTitle>
          <DialogDescription>
            {mode === "login" ? tx("login_desc") : tx(prefilled ? "signup_desc" : "signup_desc_blank")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="hep-access-email">{tx("email")}</Label>
            <Input id="hep-access-email" ref={emailRef} type="email" inputMode="email" autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hep-access-password">{tx(mode === "login" ? "password" : "new_password")}</Label>
            <Input id="hep-access-password" ref={passwordRef} type="password" minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"} value={password}
              onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm text-foreground">{notice}</p>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {tx(mode === "login" ? "login_cta" : "signup_cta")}
          </Button>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            <button type="button" className="text-primary hover:underline" disabled={busy}
              onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); setNotice(null); }}>
              {tx(mode === "login" ? "to_signup" : "to_login")}
            </button>
            {mode === "login" && (
              <button type="button" className="text-muted-foreground hover:underline" disabled={busy} onClick={forgot}>
                {tx("forgot")}
              </button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">{tx("optional")}</p>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default HepAccessDialog;
