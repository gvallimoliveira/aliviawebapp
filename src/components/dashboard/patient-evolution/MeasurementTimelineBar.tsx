import React from "react";
import { CalendarPlus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { localDay } from "@/lib/measurementHistory";
import type { MeasurementTimeline } from "./useMeasurementTimeline";

interface Props {
  timeline: MeasurementTimeline<any>;
  readOnly?: boolean;
  /** Names the select for screen readers, e.g. "Data da medida de mobilidade". */
  label: string;
}

const DAY_PROBLEM: Record<string, string> = {
  invalid: "Informe uma data válida.",
  future: "A data não pode ser futura.",
  duplicate: "Já existe uma aferição nessa data: escolha-a na lista para editar.",
};

const fieldClass =
  "h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

/**
 * Date picker of a measurement card: which dated measurement is on screen, plus the entry
 * to record a new one. Other dates stay locked while there is unsaved typing.
 */
export default function MeasurementTimelineBar({ timeline, readOnly, label }: Props) {
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const { isNew, isEntry, dirty, saving, options, selection } = timeline;

  if (readOnly && options.length < 2) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {isNew ? (
          <>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              Data da aferição
              <input
                type="date"
                className={fieldClass}
                value={timeline.newDay}
                max={localDay()}
                onChange={(e) => timeline.setNewDay(e.target.value)}
              />
            </label>
            <Button type="button" variant="ghost" size="sm" onClick={timeline.cancelNew} disabled={saving}>
              Cancelar
            </Button>
          </>
        ) : (
          <>
            <select
              aria-label={label}
              className={`${fieldClass} min-w-0 max-w-full`}
              value={selection}
              disabled={dirty || saving}
              onChange={(e) => timeline.select(e.target.value)}
            >
              {options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            {!readOnly && (
              <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={timeline.startNew} disabled={dirty || saving}>
                <CalendarPlus className="h-3.5 w-3.5" />
                Nova aferição
              </Button>
            )}
            {!readOnly && dirty && (
              <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={timeline.discard} disabled={saving}>
                <Undo2 className="h-3.5 w-3.5" />
                Descartar
              </Button>
            )}
            {!readOnly && isEntry && !dirty && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-muted-foreground hover:text-destructive"
                aria-label="Excluir esta aferição"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </>
        )}
      </div>
      {isNew && timeline.dayProblem && (
        <p className="text-[11px] text-destructive">{DAY_PROBLEM[timeline.dayProblem]}</p>
      )}
      {!isNew && !readOnly && dirty && (
        <p className="text-[11px] text-muted-foreground">Salve ou descarte para abrir outra data.</p>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta aferição?</AlertDialogTitle>
            <AlertDialogDescription>
              Só as medidas desta data saem do histórico. A avaliação e as outras aferições continuam.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmDelete(false); void timeline.remove(); }}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
