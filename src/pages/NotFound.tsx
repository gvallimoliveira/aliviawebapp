import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { applyRobots } from "@/lib/seo";
import Footer from "@/components/Footer";
import { forgetNotFoundLocation } from "@/lib/sessionPersistence";

const COPY = {
  pt: { title: "Página não encontrada", text: "O endereço não existe ou mudou de lugar. Escolha por onde seguir:", pro: "Sou fisioterapeuta", clinic: "Tenho uma clínica", patient: "Estou com dor", home: "Voltar ao início" },
  en: { title: "Page not found", text: "This address does not exist or has moved. Choose where to go next:", pro: "I'm a physiotherapist", clinic: "I run a clinic", patient: "I'm in pain", home: "Back to home" },
  es: { title: "Página no encontrada", text: "La dirección no existe o cambió de lugar. Elija por dónde seguir:", pro: "Soy fisioterapeuta", clinic: "Tengo una clínica", patient: "Tengo dolor", home: "Volver al inicio" },
};

const NotFound = () => {
  const location = useLocation();
  const { language } = useLanguage();
  const c = COPY[language as keyof typeof COPY] ?? COPY.pt;

  useEffect(() => {
    document.title = `${c.title} | Aliv.iA`;
    // Unknown address: noindex and no canonical (the host cannot answer with a 404 status).
    applyRobots(location.pathname);
    // Never bring a visitor back to an address that does not exist.
    forgetNotFoundLocation(location.pathname);
  }, [location.pathname, c.title]);

  const card = "rounded-xl border border-border bg-card px-5 py-4 text-base font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary";
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-xl text-center">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-primary">404</p>
          <h1 className="mb-3 text-3xl font-bold text-foreground">{c.title}</h1>
          <p className="mb-8 text-muted-foreground">{c.text}</p>
          <nav className="grid gap-3 sm:grid-cols-3">
            <Link to="/profissionais" className={card}>{c.pro}</Link>
            <Link to="/clinica" className={card}>{c.clinic}</Link>
            <Link to="/para-pacientes" className={card}>{c.patient}</Link>
          </nav>
          <Link to="/" className="mt-8 inline-block text-sm text-primary underline">{c.home}</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
