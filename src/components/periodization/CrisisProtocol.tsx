import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LifeBuoy, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { crisisCopy } from "@/constants/crisisProtocolTexts";

/**
 * Protocolo de crise de dor: roteiro fixo de alívio, aberto sob demanda.
 * `linked` troca o desfecho: quem tem fisioterapeuta avisa o profissional;
 * quem não tem recebe o caminho para encontrar um.
 */
const CrisisProtocol = ({ linked, className }: { linked?: boolean; className?: string }) => {
  const { i18n } = useTranslation();
  const copy = crisisCopy(i18n.language);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size="sm" className={`gap-1.5 whitespace-normal h-auto min-h-9 py-1.5 ${className ?? ""}`} onClick={() => setOpen(true)} data-testid="crisis-open">
        <LifeBuoy className="h-4 w-4 shrink-0" /> {copy.trigger}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto" data-testid="crisis-protocol">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.intro}</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 space-y-1">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <TriangleAlert className="h-4 w-4 text-destructive shrink-0" /> {copy.alertTitle}
            </p>
            <p className="text-xs text-foreground/90">{copy.alertBody}</p>
          </div>
          <ol className="space-y-3">
            {copy.steps.map((step, i) => (
              <li key={step.title} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">{step.title}</span>
                  <span className="block text-sm text-muted-foreground">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-foreground">{linked ? copy.seekLinked : copy.seekSelf}</p>
          <p className="text-xs text-muted-foreground">{copy.reassure}</p>
          <p className="text-[11px] text-muted-foreground">{copy.footer}</p>
          <div className="flex flex-col gap-2">
            {!linked && (
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/professionals">{copy.findPhysio}</Link>
              </Button>
            )}
            <Button type="button" className="rounded-xl" onClick={() => setOpen(false)}>{copy.close}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default CrisisProtocol;
