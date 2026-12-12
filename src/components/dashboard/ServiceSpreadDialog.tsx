import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR, enUS, es } from "date-fns/locale";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { defaultSpreadIds, type SpreadCandidate } from "@/lib/appointmentServiceSpread";

export interface ServiceSpreadRequest {
  patientName: string;
  fromLabel: string;
  toLabel: string;
  candidates: (SpreadCandidate & { serviceLabel: string })[];
}

interface Props {
  request: ServiceSpreadRequest;
  language: string;
  /** null = back to the editor without saving. */
  onResolve: (ids: string[] | null) => void;
}

type Mode = "one" | "upcoming" | "pick";

const COPY = {
  pt: {
    title: (n: string) => `Trocar o serviço nos outros agendamentos de ${n}?`,
    desc: (a: string, b: string) => `Este agendamento passa de ${a} para ${b}. Há outros agendamentos em aberto deste paciente.`,
    one: "Só este agendamento",
    upcoming: (n: number, a: string) => `Todos os próximos em aberto que estão como ${a} (${n})`,
    pick: "Escolher as datas",
    kept: "Sessões realizadas, faltas e cancelamentos não são alterados.",
    past: "data passada",
    none: "Nenhuma data marcada: só este agendamento será alterado.",
    back: "Voltar",
    save: (n: number) => (n ? `Salvar e trocar em mais ${n}` : "Salvar só este"),
    all: "Marcar todas", clear: "Limpar",
  },
  en: {
    title: (n: string) => `Change the service on ${n}'s other appointments?`,
    desc: (a: string, b: string) => `This appointment changes from ${a} to ${b}. This patient has other open appointments.`,
    one: "Only this appointment",
    upcoming: (n: number, a: string) => `All upcoming open ones set as ${a} (${n})`,
    pick: "Choose dates",
    kept: "Completed, missed and cancelled sessions are not changed.",
    past: "past date",
    none: "No date selected: only this appointment will change.",
    back: "Back",
    save: (n: number) => (n ? `Save and change ${n} more` : "Save only this one"),
    all: "Select all", clear: "Clear",
  },
  es: {
    title: (n: string) => `¿Cambiar el servicio en las otras citas de ${n}?`,
    desc: (a: string, b: string) => `Esta cita pasa de ${a} a ${b}. Este paciente tiene otras citas abiertas.`,
    one: "Solo esta cita",
    upcoming: (n: number, a: string) => `Todas las próximas abiertas que están como ${a} (${n})`,
    pick: "Elegir las fechas",
    kept: "Las sesiones realizadas, ausencias y cancelaciones no se modifican.",
    past: "fecha pasada",
    none: "Ninguna fecha marcada: solo se cambiará esta cita.",
    back: "Volver",
    save: (n: number) => (n ? `Guardar y cambiar ${n} más` : "Guardar solo esta"),
    all: "Marcar todas", clear: "Limpiar",
  },
};

const ServiceSpreadDialog = ({ request, language, onResolve }: Props) => {
  const c = COPY[language === "en" || language === "es" ? language : "pt"];
  const locale = language === "en" ? enUS : language === "es" ? es : ptBR;
  const upcomingIds = useMemo(() => defaultSpreadIds(request.candidates), [request.candidates]);
  const [mode, setMode] = useState<Mode>("one");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(upcomingIds));
  const ids = mode === "one" ? [] : mode === "upcoming" ? upcomingIds : request.candidates.filter((x) => picked.has(x.id)).map((x) => x.id);
  const toggle = (id: string) => setPicked((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const options: { key: Mode; label: string; disabled?: boolean }[] = [
    { key: "one", label: c.one },
    { key: "upcoming", label: c.upcoming(upcomingIds.length, request.fromLabel), disabled: !upcomingIds.length },
    { key: "pick", label: c.pick },
  ];

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onResolve(null); }}>
      <DialogContent className="max-w-md" data-testid="service-spread-dialog">
        <DialogHeader>
          <DialogTitle className="text-base leading-snug">{c.title(request.patientName)}</DialogTitle>
          <DialogDescription>{c.desc(request.fromLabel, request.toLabel)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm" role="radiogroup">
          {options.map((o) => (
            <label key={o.key} className={cn("flex items-start gap-2 cursor-pointer", o.disabled && "opacity-50 cursor-not-allowed")}>
              <input type="radio" name="service-spread" className="accent-primary mt-1" checked={mode === o.key} disabled={o.disabled} onChange={() => setMode(o.key)} />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
        {mode === "pick" && (
          <div className="space-y-1.5">
            <div className="flex justify-end gap-3 text-xs">
              <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => setPicked(new Set(request.candidates.map((x) => x.id)))}>{c.all}</button>
              <button type="button" className="text-muted-foreground underline-offset-2 hover:underline" onClick={() => setPicked(new Set())}>{c.clear}</button>
            </div>
            <div className="max-h-52 overflow-y-auto rounded-md border border-border divide-y divide-border">
              {request.candidates.map((x) => (
                <label key={x.id} className="flex items-center gap-2 px-2.5 py-2 text-sm cursor-pointer">
                  <Checkbox checked={picked.has(x.id)} onCheckedChange={() => toggle(x.id)} />
                  <span className="capitalize tabular-nums shrink-0">{format(new Date(x.appointment_date + "T12:00:00"), "EEE dd/MM", { locale })}</span>
                  <span className="tabular-nums text-muted-foreground shrink-0">{(x.appointment_time || "").slice(0, 5)}</span>
                  <span className="truncate text-muted-foreground min-w-0">{x.serviceLabel}{!x.upcoming ? ` · ${c.past}` : ""}</span>
                </label>
              ))}
            </div>
            {!ids.length && <p className="text-xs text-muted-foreground">{c.none}</p>}
          </div>
        )}
        <p className="text-xs text-muted-foreground">{c.kept}</p>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onResolve(null)}>{c.back}</Button>
          <Button onClick={() => onResolve(ids)}>{c.save(ids.length)}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ServiceSpreadDialog;
