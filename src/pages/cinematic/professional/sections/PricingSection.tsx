import { useState } from "react";
import { Link } from "react-router-dom";
import CreditsSufficiency from "@/components/CreditsSufficiency";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { PRO_PLAN_ANNUAL_PRICE, PRO_PLAN_ANNUAL_TOTAL, PRO_PLAN_PRICE } from "@/constants/pricing";
import { useProfessionalCta } from "../useProfessionalCta";
import { journeyCopy } from "../journeyCopy";

const PricingSection = () => {
  const { t, language } = useLanguage();
  const c = journeyCopy(language);
  const { handleCTA } = useProfessionalCta();
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const [loading, setLoading] = useState<null | "trial" | "now">(null);
  const go = (trial: boolean) => {
    setLoading(trial ? "trial" : "now");
    void handleCTA(billing, trial).finally(() => setLoading(null));
  };
  const annualNote = language === "en" ? `R$ ${PRO_PLAN_ANNUAL_TOTAL}/year · equivalent to R$ ${PRO_PLAN_ANNUAL_PRICE}/month · save 31%` : language === "es" ? `R$ ${PRO_PLAN_ANNUAL_TOTAL}/año · equivale a R$ ${PRO_PLAN_ANNUAL_PRICE}/mes · ahorra 31%` : `R$ ${PRO_PLAN_ANNUAL_TOTAL}/ano · equivale a R$ ${PRO_PLAN_ANNUAL_PRICE}/mês · economize 31%`;
  return (
    <section id="pricing" data-testid="pro-journey-pricing" className="scroll-mt-20 bg-muted/30 py-14 md:py-20">
      <div className="container mx-auto max-w-2xl px-4">
        <p className="mb-3 text-sm font-semibold text-primary">07 · {language === "pt" ? "Preço e teste" : language === "en" ? "Pricing and trial" : "Precio y prueba"}</p>
        <h2 className="mb-7 text-3xl font-bold">{c.priceTitle}</h2>
        <div className="rounded-2xl border border-primary/30 bg-card p-6 md:p-8">
          <div className="mb-6 inline-flex rounded-full border border-border bg-muted/40 p-1">
            <Button variant={billing === "monthly" ? "default" : "ghost"} aria-pressed={billing === "monthly"} className="rounded-full" onClick={() => setBilling("monthly")}>{t("b2b.plan_monthly")}</Button>
            <Button variant={billing === "annual" ? "default" : "ghost"} aria-pressed={billing === "annual"} className="rounded-full" onClick={() => setBilling("annual")}>{t("b2b.plan_annual")}</Button>
          </div>
          <p className="text-4xl font-bold">R$ {billing === "monthly" ? PRO_PLAN_PRICE : PRO_PLAN_ANNUAL_TOTAL}<span className="text-base font-normal text-muted-foreground">/{billing === "monthly" ? t("b2b.per_month") : language === "en" ? "year" : language === "es" ? "año" : "ano"}</span></p>
          <p className="mt-3 text-sm font-medium text-primary">{annualNote}</p>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{c.included}</p>
          <Dialog>
            <DialogTrigger asChild><Button variant="link" className="mt-3 h-auto whitespace-normal px-0 text-sm">{c.ai}</Button></DialogTrigger>
            <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl">
              <DialogTitle>{c.ai}</DialogTitle>
              <DialogDescription>{c.decision}</DialogDescription>
              <CreditsSufficiency plan="pro" annual={billing === "annual"} />
            </DialogContent>
          </Dialog>
          <p className="mt-5 text-xs leading-relaxed text-muted-foreground">{t("b2b.annual_no_refund")}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{language === "pt" ? "Cancelar a renovação não gera reembolso automático; direitos legais preservados." : language === "en" ? "Canceling renewal does not automatically issue a refund; statutory rights are preserved." : "Cancelar la renovación no genera reembolso automático; se preservan los derechos legales."}</p>
          <Button onClick={() => go(true)} disabled={loading !== null} size="lg" className="mt-7 w-full rounded-xl">{c.trial}</Button>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{c.trialTerms}</p>
          <Button variant="link" onClick={() => go(false)} disabled={loading !== null} className="mt-3 h-auto whitespace-normal px-0 text-sm">{t("b2b.subscribe_now_cta")}</Button>
          <p className="text-xs text-muted-foreground">{t("b2b.subscribe_now_note")}</p>
        </div>
        <Link className="mt-5 block text-sm text-primary underline" to="/academico">{c.academic} →</Link>
      </div>
    </section>
  );
};
export default PricingSection;
