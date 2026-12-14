import { useState } from "react";
import { Check, Copy, Info, Link2, MessageCircle, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import AssessmentLinkKindToggle from "@/components/dashboard/AssessmentLinkKindToggle";
import SeniorReferenceDialog from "@/components/dashboard/SeniorReferenceDialog";
import { withLinkKind } from "@/lib/seniorModule";
import type { SeniorReferenceScope } from "@/lib/seniorReferenceData";
import { PANEL as SENIOR_PANEL, tri as seniorTri } from "@/constants/seniorModuleTexts";
import { PRO_HOME, tri } from "@/constants/proHomeTexts";
import { createShortAppLink } from "@/lib/shortLink";
import { openWhatsAppDeferred } from "@/lib/whatsappShare";

interface Props {
  /** Endereço completo do link, sem o tipo (padrão ou 60+). */
  baseLink: string;
  /** Quem convida, na mensagem do WhatsApp. */
  ownerName: string;
  title: string;
  info: string;
  refsScope: SeniorReferenceScope;
  canEditRefs: boolean;
  /** Devolve true quando a ação deve ser interrompida (ex.: cadastro profissional pendente). */
  blocked?: () => boolean;
  onCopied?: () => void;
}

/** Link de pré-avaliação em uma linha: tipo (sempre abre em Padrão), copiar e WhatsApp. */
export default function AssessmentLinkBar({ baseLink, ownerName, title, info, refsScope, canEditRefs, blocked, onCopied }: Props) {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  // Tipo do link só em memória: recarregar volta a "Padrão".
  const [linkKind, setLinkKind] = useState<"padrao" | "60mais">("padrao");
  const [copied, setCopied] = useState(false);
  const [refsOpen, setRefsOpen] = useState(false);
  const senior = linkKind === "60mais";
  const selectedLink = withLinkKind(baseLink, linkKind);
  const visibleLink = selectedLink.replace(/^https?:\/\//, "");

  const copy = async () => {
    if (blocked?.()) return;
    try {
      const shareLink = await createShortAppLink(withLinkKind(baseLink, linkKind));
      await navigator.clipboard.writeText(shareLink);
      onCopied?.();
      setCopied(true);
      toast({ title: t("referral.copied") });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: tri(PRO_HOME.copyError, language), variant: "destructive" });
    }
  };

  const whatsapp = async () => {
    if (blocked?.()) return;
    const wa = openWhatsAppDeferred();
    try {
      const link = await createShortAppLink(withLinkKind(baseLink, linkKind));
      const message = senior
        ? seniorTri(SENIOR_PANEL.whatsapp, language as any).replace("{link}", link)
        : language === "pt"
          ? `Olá! 👋\n\nSou ${ownerName} e gostaria de convidar você para realizar sua *pré-avaliação online* pelo Aliv.iA, nosso sistema de raciocínio clínico.\n\nÉ rápido (cerca de 10 minutos), 100% seguro e me ajuda a entender seu quadro *antes* da nossa consulta — assim ganhamos tempo no atendimento e o seu tratamento começa mais direcionado.\n\n👉 Acesse: ${link}\n\nQualquer dúvida, é só me chamar por aqui.`
          : language === "es"
            ? `¡Hola! 👋\n\nSoy ${ownerName} y me gustaría invitarte a realizar tu *pre-evaluación online* a través de Aliv.iA, nuestro sistema de razonamiento clínico.\n\nEs rápido (unos 10 minutos), 100% seguro y me ayuda a entender tu caso *antes* de nuestra consulta — así ganamos tiempo y tu tratamiento empieza más enfocado.\n\n👉 Accede: ${link}\n\nCualquier duda, escríbeme por aquí.`
            : `Hi! 👋\n\nI'm ${ownerName} and I'd like to invite you to complete your *online pre-assessment* on Aliv.iA, our clinical reasoning system.\n\nIt's quick (about 10 minutes), fully secure and helps me understand your case *before* our appointment — saving time and making your treatment more targeted from day one.\n\n👉 Open: ${link}\n\nAny questions, just message me here.`;
      wa.send(message);
    } catch {
      wa.abort();
      toast({ title: tri(PRO_HOME.copyError, language), variant: "destructive" });
    }
  };

  const copyLabel = copied ? t("referral.copied") : t("referral.copy_link");
  return (
    <div data-onboarding="pro-link" data-testid="assessment-link-bar" className="min-w-0 rounded-xl border border-border/60 bg-card px-2 py-1.5 sm:px-3 sm:py-2">
      <div className="flex min-w-0 items-center gap-1.5">
        <Link2 className="hidden h-4 w-4 shrink-0 text-primary sm:block" aria-hidden />
        <p className="shrink-0 text-[11px] font-semibold text-foreground sm:text-sm">{tri(PRO_HOME.linkTitle, language)}</p>
        <span data-testid="assessment-link-address" title={selectedLink} className="min-w-0 flex-1 truncate rounded-md bg-muted/50 px-1.5 py-1 font-mono text-[10px] text-muted-foreground sm:text-xs">{visibleLink}</span>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label={tri(PRO_HOME.linkAbout, language)} className="shrink-0 text-muted-foreground transition-colors hover:text-foreground">
              <Info className="h-3.5 w-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent side="bottom" align="start" className="max-w-xs text-xs text-muted-foreground">
            <span className="mb-1 block font-medium text-foreground">{title}</span>
            {info}
            {senior && <>
              <p className="mt-2">{seniorTri(SENIOR_PANEL.seniorHint, language as any)}</p>
              <Button size="sm" variant="ghost" onClick={() => setRefsOpen(true)} className="mt-2 gap-2">
                <SlidersHorizontal className="h-4 w-4" />{seniorTri(SENIOR_PANEL.refsButton, language as any)}
              </Button>
            </>}
          </PopoverContent>
        </Popover>
        <AssessmentLinkKindToggle value={linkKind} onChange={setLinkKind} compact className="shrink-0" />
        <Button size="icon" variant="outline" onClick={copy} title={copyLabel} aria-label={copyLabel} className="h-8 w-8 shrink-0 rounded-xl border-primary/30 text-primary hover:bg-primary/10">
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
        </Button>
        <Button size="icon" onClick={whatsapp} title="WhatsApp" aria-label="WhatsApp" className="h-8 w-8 shrink-0 rounded-xl bg-[#25D366] text-white hover:bg-[#1FB855]">
          <MessageCircle className="h-4 w-4" />
        </Button>
      </div>
      <SeniorReferenceDialog open={refsOpen} onOpenChange={setRefsOpen} scope={refsScope} canEdit={canEditRefs} />
    </div>
  );
}
