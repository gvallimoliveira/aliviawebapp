import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Play } from "lucide-react";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { setOrganizationJsonLd, setSeo, setSoftwareJsonLd, setFAQPageJsonLd } from "@/lib/seo";
import ProfessionalLandingBody from "./ProfessionalLandingBody";
import JourneyPreview from "./professional/JourneyPreview";
import { journeyCopy, journeyFaq } from "./professional/journeyCopy";
import { useProfessionalCta } from "./professional/useProfessionalCta";

const ProfessionalLandingShell = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const c = journeyCopy(language);
  const { scrollToPricing } = useProfessionalCta();
  useEffect(() => {
    setSeo({
      title: "Software para fisioterapeutas: prontuário, avaliação e IA | Aliv.iA",
      description: "Prontuário com IA especializada em fisioterapia: pré-avaliação, exercícios por link, painel do paciente e reavaliação comparativa. Teste PRO por 7 dias.",
      url: "https://aliviawebapp.com.br/profissionais", type: "website",
    });
    setSoftwareJsonLd({ name: "Aliv.iA PRO", url: "https://aliviawebapp.com.br/profissionais", description: "Prontuário eletrônico e raciocínio clínico com IA especializada em fisioterapia para fisioterapeutas autônomos.", audience: "Fisioterapeutas autônomos", features: ["Pré-avaliação online", "Questionários validados", "Triagem de sinais de alerta", "STEPS e D.I.F.I.", "Programa de exercícios por link", "Painel do paciente", "Reavaliação comparativa", "Agenda"] });
    setOrganizationJsonLd();
    setFAQPageJsonLd(journeyFaq(language));
  }, [language]);
  return (
    <div className="overflow-x-clip bg-background">
      <Header />
      <main>
        <section data-testid="pro-journey-top" className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-background to-secondary/30 py-12 md:py-20">
          <div className="container mx-auto max-w-5xl px-4">
            <div className="mx-auto max-w-3xl text-center">
              <p className="mb-5 text-xs font-semibold uppercase tracking-widest text-primary">{c.eyebrow}</p>
              <h1 className="text-4xl font-bold leading-tight text-foreground md:text-6xl">{c.hero}</h1>
              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">{c.subtitle}</p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Button size="lg" onClick={scrollToPricing} className="gap-2 rounded-xl">{c.trial}<ArrowRight className="h-4 w-4" /></Button>
                <Button size="lg" variant="outline" onClick={() => navigate("/profissionais/demo")} className="gap-2 rounded-xl"><Play className="h-4 w-4" />{c.demo}</Button>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{c.note}</p>
            </div>
            <div className="mx-auto mt-10 max-w-3xl"><JourneyPreview language={language} /></div>
          </div>
        </section>
        <ProfessionalLandingBody />
      </main>
    </div>
  );
};
export default ProfessionalLandingShell;
