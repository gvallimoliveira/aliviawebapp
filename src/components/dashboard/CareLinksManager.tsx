import { useState } from "react";
import { Building2, Stethoscope, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import type { EndedCareProvider, PatientCareProvider } from "@/hooks/usePatientCare";

const COPY = {
  pt: {
    manage: "Gerenciar acompanhamento",
    title: "Seus acompanhamentos",
    lead: "Você decide quem acompanha você pelo Aliv.iA.",
    active: "Em acompanhamento",
    ended: "Encerrados por você",
    end: "Encerrar",
    resume: "Retomar",
    confirmTitle: (n: string) => `Encerrar acompanhamento com ${n}?`,
    confirmBody: "Exercícios prescritos, avisos e pedidos de horário deste profissional deixam de aparecer no seu painel. O histórico continua guardado no prontuário do profissional e nada é apagado. Você pode retomar quando quiser.",
    confirmLast: "Sem nenhum acompanhamento ativo, seu painel volta ao modo pessoal do Aliv.iA.",
    confirm: "Encerrar acompanhamento",
    cancel: "Voltar",
    doneEnd: "Acompanhamento encerrado.",
    doneResume: "Acompanhamento retomado.",
    error: "Não foi possível concluir agora. Tente novamente.",
    endedNote: (n: string) => `Você encerrou o acompanhamento com ${n}.`,
    none: "Nenhum acompanhamento ativo.",
  },
  en: {
    manage: "Manage care",
    title: "Your care links",
    lead: "You decide who follows your care on Aliv.iA.",
    active: "Active",
    ended: "Ended by you",
    end: "End",
    resume: "Resume",
    confirmTitle: (n: string) => `End care with ${n}?`,
    confirmBody: "Prescribed exercises, notices and appointment requests from this provider will no longer appear on your dashboard. The history stays in the provider's records and nothing is deleted. You can resume at any time.",
    confirmLast: "With no active care link, your dashboard returns to Aliv.iA personal mode.",
    confirm: "End care",
    cancel: "Back",
    doneEnd: "Care ended.",
    doneResume: "Care resumed.",
    error: "Could not complete this now. Please try again.",
    endedNote: (n: string) => `You ended care with ${n}.`,
    none: "No active care link.",
  },
  es: {
    manage: "Gestionar seguimiento",
    title: "Tus seguimientos",
    lead: "Tú decides quién te acompaña en Aliv.iA.",
    active: "En seguimiento",
    ended: "Finalizados por ti",
    end: "Finalizar",
    resume: "Retomar",
    confirmTitle: (n: string) => `¿Finalizar el seguimiento con ${n}?`,
    confirmBody: "Los ejercicios prescritos, avisos y solicitudes de cita de este profesional dejan de aparecer en tu panel. El historial sigue guardado en la ficha del profesional y no se borra nada. Puedes retomarlo cuando quieras.",
    confirmLast: "Sin ningún seguimiento activo, tu panel vuelve al modo personal de Aliv.iA.",
    confirm: "Finalizar seguimiento",
    cancel: "Volver",
    doneEnd: "Seguimiento finalizado.",
    doneResume: "Seguimiento retomado.",
    error: "No se pudo completar ahora. Inténtalo de nuevo.",
    endedNote: (n: string) => `Finalizaste el seguimiento con ${n}.`,
    none: "Ningún seguimiento activo.",
  },
} as const;

const Icon = ({ kind }: { kind: string }) =>
  kind === "clinic" ? <Building2 className="h-4 w-4 shrink-0 text-primary" /> : <Stethoscope className="h-4 w-4 shrink-0 text-primary" />;

/** Short line shown when the patient has ended every care link. */
export const EndedCareNote = ({ ended }: { ended: EndedCareProvider[] }) => {
  const { language } = useLanguage();
  const c = COPY[language] ?? COPY.pt;
  return <span className="min-w-0 break-words">{c.endedNote(ended.map((e) => e.name).join(" · "))}</span>;
};

interface Props {
  providers: PatientCareProvider[];
  ended: EndedCareProvider[];
  onChanged: () => void;
}

/** Lets the patient end or resume a care link; the provider's records are never touched. */
export const CareLinksManager = ({ providers, ended, onChanged }: Props) => {
  const { language } = useLanguage();
  const c = COPY[language] ?? COPY.pt;
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState<PatientCareProvider | null>(null);
  const [busy, setBusy] = useState(false);
  if (!providers.length && !ended.length) return null;

  const run = async (fn: "end_my_care_provider" | "resume_my_care_provider", p: PatientCareProvider) => {
    setBusy(true);
    const { error } = await supabase.rpc(fn as never, { _kind: p.kind, _provider_id: p.provider_id } as never);
    setBusy(false);
    if (error) { toast.error(c.error); return; }
    toast.success(fn === "end_my_care_provider" ? c.doneEnd : c.doneResume);
    setConfirming(null);
    setOpen(false);
    onChanged();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setConfirming(null); }}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="ghost" className="gap-2 w-full sm:w-auto text-muted-foreground">
          <Settings2 className="h-4 w-4" />{c.manage}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        {confirming ? (
          <>
            <DialogHeader>
              <DialogTitle>{c.confirmTitle(confirming.name)}</DialogTitle>
              <DialogDescription>{c.confirmBody}</DialogDescription>
            </DialogHeader>
            {providers.length === 1 && <p className="text-sm text-muted-foreground">{c.confirmLast}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming(null)}>{c.cancel}</Button>
              <Button type="button" variant="destructive" disabled={busy} onClick={() => run("end_my_care_provider", confirming)}>{c.confirm}</Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{c.title}</DialogTitle>
              <DialogDescription>{c.lead}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <section className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.active}</h3>
                {providers.length === 0 && <p className="text-sm text-muted-foreground">{c.none}</p>}
                {providers.map((p) => (
                  <div key={`${p.kind}:${p.provider_id}`} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2">
                    <Icon kind={p.kind} />
                    <span className="min-w-0 flex-1 break-words text-sm">{p.name}</span>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setConfirming(p)}>{c.end}</Button>
                  </div>
                ))}
              </section>
              {ended.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.ended}</h3>
                  {ended.map((p) => (
                    <div key={`${p.kind}:${p.provider_id}`} className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2">
                      <Icon kind={p.kind} />
                      <span className="min-w-0 flex-1 break-words text-sm">
                        {p.name}
                        <span className="block text-xs text-muted-foreground">{new Date(p.ended_at).toLocaleDateString(language === "pt" ? "pt-BR" : language)}</span>
                      </span>
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => run("resume_my_care_provider", p)}>{c.resume}</Button>
                    </div>
                  ))}
                </section>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
