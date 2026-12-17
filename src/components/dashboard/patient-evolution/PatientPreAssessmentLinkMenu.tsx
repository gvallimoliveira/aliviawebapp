import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { buildPersonalizedAssessmentLink, ensurePatientAssessmentToken, type AssessmentLinkContext } from "@/lib/assessmentLinks";
import { withLinkKind, type AssessmentLinkKind } from "@/lib/seniorModule";
import { RECORD, tri, type SeniorLang } from "@/constants/seniorModuleTexts";
import { createShortAppLink } from "@/lib/shortLink";

type Props = AssessmentLinkContext & {
  patientRecord?: { id: string; assessment_token?: string | null };
  language: SeniorLang;
  canShare: boolean;
  isDemo?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toast: (options: { title: string; description?: string; variant?: "destructive" }) => unknown;
};

export default function PatientPreAssessmentLinkMenu({ patientRecord, language, canShare, isDemo, toast, professionalId, clinicId, open, onOpenChange }: Props) {
  if (!canShare || isDemo || !patientRecord?.id || (!clinicId && !professionalId)) return null;
  const copy = async (kind: AssessmentLinkKind) => {
    try {
      const token = await ensurePatientAssessmentToken(patientRecord);
      const link = withLinkKind(buildPersonalizedAssessmentLink({ clinicId, professionalId }, token), kind);
      await navigator.clipboard.writeText(await createShortAppLink(link));
      onOpenChange(false);
      toast({ title: tri({ pt: "Link copiado!", en: "Link copied!", es: "¡Enlace copiado!" }, language), description: tri({ pt: "Envie ao paciente. A resposta será vinculada a este prontuário.", en: "Send it to the patient. Their answer will be linked to this record.", es: "Envíelo al paciente. Su respuesta quedará vinculada a esta ficha." }, language) });
    } catch {
      toast({ title: tri({ pt: "Não foi possível copiar o link", en: "Could not copy the link", es: "No se pudo copiar el enlace" }, language), description: tri({ pt: "Tente novamente. Nenhuma avaliação foi criada.", en: "Try again. No assessment was created.", es: "Inténtelo de nuevo. No se creó ninguna evaluación." }, language), variant: "destructive" });
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{tri({ pt: "Link de pré-avaliação", en: "Pre-assessment link", es: "Enlace de preevaluación" }, language)}</DialogTitle>
            <DialogDescription>{tri({ pt: "Escolha o formulário para este paciente.", en: "Choose the form for this patient.", es: "Elija el formulario para este paciente." }, language)}</DialogDescription>
          </DialogHeader>
          {(["padrao", "60mais"] as AssessmentLinkKind[]).map(kind => (
          <Button variant="outline" type="button" key={kind} onClick={() => void copy(kind)}>
            {tri(kind === "60mais" ? RECORD.linkMenuSenior : RECORD.linkMenuStandard, language)}
          </Button>
        ))}
        </DialogContent>
      </Dialog>
  );
}