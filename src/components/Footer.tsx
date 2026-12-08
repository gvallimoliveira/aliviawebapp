import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import logoAlivia from "@/assets/logo-alivia.png";
import AppVersionBadge from "@/components/AppVersionBadge";

type Lang = "pt" | "en" | "es";
const tr = (pt: string, en: string, es: string) => ({ pt, en, es });

/** Same crawlable links on every public page, so each one is reachable from the others. */
export const FOOTER_LINKS = [
  { to: "/", label: tr("Início", "Home", "Inicio") },
  { to: "/profissionais", label: tr("Para fisioterapeutas", "For physiotherapists", "Para fisioterapeutas") },
  { to: "/clinica", label: tr("Para clínicas", "For clinics", "Para clínicas") },
  { to: "/para-pacientes", label: tr("Para pacientes", "For patients", "Para pacientes") },
  { to: "/inclinometro", label: tr("Inclinômetro", "Inclinometer", "Inclinómetro") },
  { to: "/academico", label: tr("Para estudantes", "For students", "Para estudiantes") },
  { to: "/blog", label: tr("Blog", "Blog", "Blog") },
  { to: "/privacidade", label: tr("Privacidade", "Privacy", "Privacidad") },
  { to: "/termos", label: tr("Termos de Uso", "Terms of Use", "Términos de Uso") },
] as const;

export const CLINICAL_DECISION_NOTE = tr(
  "Sugestões automáticas. A decisão clínica é sempre sua.",
  "Automated suggestions. The clinical decision is always yours.",
  "Sugerencias automáticas. La decisión clínica es siempre suya.",
);

interface FooterProps {
  /** Replaces the patient-facing disclaimer (professional and clinic pages). */
  note?: string;
}

const Footer = ({ note }: FooterProps) => {
  const { t, language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as Lang;

  return (
    <footer className="relative z-10 border-t border-border/40 bg-muted/20 py-10">
      <div className="container text-center">
        <img src={logoAlivia} alt="Aliv.iA" className="mx-auto mb-4 h-10 w-10 opacity-70" />
        <nav aria-label={lang === "pt" ? "Rodapé" : lang === "es" ? "Pie de página" : "Footer"} className="mb-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.to} to={link.to} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              {link.label[lang]}
            </Link>
          ))}
          <a
            href="mailto:aliviawebapp@gmail.com"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <Mail className="h-3.5 w-3.5" />
            {lang === "pt" ? "Contato" : lang === "es" ? "Contacto" : "Contact"}
          </a>
        </nav>

        <p className="mb-3 text-sm text-muted-foreground">{note ?? t("footer.disclaimer")}</p>
        <p className="text-xs text-muted-foreground/60">
          © {new Date().getFullYear()} Aliv.iA. {t("footer.rights")}
        </p>
        <div className="mt-3">
          <AppVersionBadge />
        </div>
      </div>
    </footer>
  );
};

export default Footer;
