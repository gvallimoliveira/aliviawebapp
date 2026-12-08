import { Link } from "react-router-dom";
import { Check, ArrowRight } from "lucide-react";
import Footer, { CLINICAL_DECISION_NOTE } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { STEPS_STEPS, STEPS_MAINTENANCE, type StepsLang } from "@/lib/stepsPhase";
import PricingSection from "./professional/sections/PricingSection";
import { ReportVsDataSection } from "./professional/sections/NarrativeSections";
import { journeyCopy, journeyItems, journeyFaq } from "./professional/journeyCopy";
import { useProfessionalCta } from "./professional/useProfessionalCta";

const List = ({ items }: { items: string[] }) => <ul className="space-y-3">{items.map(item => <li key={item} className="flex items-start gap-2 text-sm leading-relaxed"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{item}</li>)}</ul>;
const ProfessionalLandingBody = () => {
  const { language } = useLanguage();
  const lang: StepsLang = language === "en" || language === "es" ? language : "pt";
  const c = journeyCopy(language);
  const faq = journeyFaq(language);
  const { scrollToPricing } = useProfessionalCta();
  const sectionClass = "container mx-auto max-w-5xl px-4";
  return (
    <>
      <section data-testid="pro-journey-before" className="py-14 md:py-20">
        <div className={`${sectionClass} grid items-start gap-8 md:grid-cols-[1.2fr_1fr]`}>
          <div><p className="mb-3 text-sm font-semibold text-primary">02 · {c.before}</p><h2 className="text-3xl font-bold leading-tight">{c.beforeTitle}</h2><p className="mt-5 leading-relaxed text-muted-foreground">{c.beforeBody}</p></div>
          <div className="rounded-2xl border border-border bg-muted/20 p-6"><List items={journeyItems("before", language)} /><div className="mt-6 rounded-xl border border-border bg-card p-4"><p className="font-medium">Marina Duarte · {c.before}</p><p className="mt-3 text-sm text-muted-foreground">{journeyItems("before", language)[1]} · KOOS</p><p className="mt-4 text-[10px] text-muted-foreground">{c.simulated}</p></div></div>
        </div>
      </section>
      <section data-testid="pro-journey-during" className="bg-muted/30 py-14 md:py-20">
        <div className={`${sectionClass} grid gap-8 md:grid-cols-2`}>
          <div><p className="mb-3 text-sm font-semibold text-primary">03 · {c.during}</p><h2 className="text-3xl font-bold">{c.duringTitle}</h2><p className="mt-5 leading-relaxed text-muted-foreground">{c.duringBody}</p><p className="mt-6 border-l-2 border-primary pl-4 text-sm font-medium">“{c.complement}”</p></div>
          <div className="rounded-2xl border border-border bg-card p-6"><List items={journeyItems("during", language)} /></div>
        </div>
      </section>
      <section data-testid="pro-journey-between" className="py-14 md:py-20">
        <div className={sectionClass}>
          <p className="mb-3 text-sm font-semibold text-primary">04 · {c.between}</p><h2 className="max-w-3xl text-3xl font-bold md:text-4xl">{c.betweenTitle}</h2><p className="mt-5 max-w-3xl leading-relaxed text-muted-foreground">{c.betweenBody}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">{(["patient", "professional"] as const).map(key => <article key={key} className="rounded-2xl border border-border bg-muted/20 p-6"><h3 className="mb-5 text-lg font-semibold">{c[key]}</h3><List items={journeyItems(key, language)} /></article>)}</div>
          <p className="mt-5 text-sm font-medium text-primary">{c.releaseNote}</p>
          <ReportVsDataSection bare />
          <Button className="mt-6 rounded-xl" onClick={scrollToPricing}>{c.trial}</Button>
        </div>
      </section>
      <section data-testid="pro-journey-reassessment" className="bg-muted/30 py-14 md:py-20">
        <div className={`${sectionClass} grid gap-8 md:grid-cols-2`}>
          <div><p className="mb-3 text-sm font-semibold text-primary">05 · {c.reassessment}</p><h2 className="text-3xl font-bold">{c.reassessmentTitle}</h2><p className="mt-5 leading-relaxed text-muted-foreground">{c.reassessmentBody}</p></div>
          <div className="rounded-2xl border border-border bg-card p-6"><p className="mb-4 text-lg font-semibold">Marina Duarte · {c.reassessment}</p><div className="grid grid-cols-3 gap-2 border-b border-border pb-3 text-xs text-muted-foreground"><span>KOOS</span><span>{lang === "pt" ? "Inicial" : lang === "en" ? "Initial" : "Inicial"}</span><span>{c.reassessment}</span></div><div className="grid grid-cols-3 gap-2 py-4 text-sm"><span>{lang === "pt" ? "Resultado" : lang === "en" ? "Score" : "Resultado"}</span><span>52/100</span><span className="font-semibold text-primary">74/100</span></div><p className="text-[10px] text-muted-foreground">{c.simulated}</p></div>
        </div>
      </section>
      <section data-testid="pro-journey-method" className="py-14 md:py-20">
        <div className={sectionClass}><p className="mb-3 text-sm font-semibold text-primary">06 · {c.method}</p><h2 className="text-3xl font-bold">{c.methodTitle}</h2><p className="mt-5 max-w-3xl leading-relaxed text-muted-foreground">{c.methodBody}</p><p className="mt-6 rounded-xl border border-border bg-muted/20 p-5 text-sm leading-relaxed">{c.difi}</p><p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">{c.steps}</p>
          <div className="mt-6 flex snap-x gap-3 overflow-x-auto pb-3" aria-label="STEPS">{STEPS_STEPS.map(step => <article key={step.step} className="w-44 shrink-0 snap-start rounded-xl border border-border bg-card p-4"><p className="mb-3 text-2xl font-bold text-primary">{step.step}</p><h3 className="min-h-16 text-sm font-semibold">{step.technical[lang]}</h3><p className="mt-3 text-xs text-muted-foreground">{c.sees}</p><p className="mt-1 text-sm font-medium text-primary">{step.lay[lang]}</p></article>)}</div>
          <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-4"><h3 className="text-sm font-semibold">{STEPS_MAINTENANCE.technical[lang]}</h3><p className="mt-1 text-xs text-muted-foreground">{c.sees} {STEPS_MAINTENANCE.lay[lang]}</p></div>
        </div>
      </section>
      <PricingSection />
      <section data-testid="pro-journey-faq" className="py-14 md:py-20">
        <div className={sectionClass}><p className="mb-3 text-sm font-semibold text-primary">08</p><h2 className="mb-7 text-3xl font-bold">{c.faq}</h2><div className="grid gap-x-8 gap-y-6 md:grid-cols-2">{faq.map(({ question, answer }) => <article key={question} className="border-b border-border pb-5"><h3 className="mb-2 text-sm font-semibold">{question}</h3><p className="text-sm leading-relaxed text-muted-foreground">{answer}</p></article>)}</div>
          <p className="mt-8 text-sm text-muted-foreground">{c.safety} <Link className="underline" to="/privacidade">{lang === "pt" ? "Privacidade" : lang === "en" ? "Privacy" : "Privacidad"}</Link></p>
          <div className="mt-12 rounded-2xl border border-primary/20 bg-secondary/30 p-6 text-center md:p-10"><h3 className="mx-auto max-w-2xl text-2xl font-bold md:text-3xl">{c.closing}</h3><Button size="lg" className="mt-6 gap-2 rounded-xl" onClick={scrollToPricing}>{c.trial}<ArrowRight className="h-4 w-4" /></Button><p className="mt-4 text-xs text-muted-foreground">{c.decision}</p></div>
        </div>
      </section>
      <Footer note={CLINICAL_DECISION_NOTE[lang]} />
    </>
  );
};
export default ProfessionalLandingBody;
