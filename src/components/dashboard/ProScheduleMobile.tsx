// Phone-only pieces of the Agenda (week strip, day list, filter sheet). Display only:
// every action is handed back to ProSchedule, which owns data, permissions and the editor.
import type { ReactNode } from "react";
import { format, isSameDay, type Locale } from "date-fns";
import { ChevronLeft, ChevronRight, Pencil, Plus, Repeat, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { Sheet, SheetDescription, SheetHeader, SheetOverlay, SheetPortal, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { dayKey, type DayMarker } from "@/lib/agendaMobile";

export const AgendaWeekStrip = ({ days, selected, markers, locale, onSelect, onShift, labels, dropDate }: {
  days: Date[];
  selected: Date;
  markers: Map<string, DayMarker>;
  locale: Locale;
  onSelect: (day: Date) => void;
  onShift: (dir: number) => void;
  labels: { prev: string; next: string; hasCare: string };
  /** Day a dragged card is hovering, when it is not the one on screen. */
  dropDate?: string | null;
}) => {
  const today = new Date();
  return (
    <div className="flex items-stretch gap-0.5" data-testid="agenda-week-strip">
      <button type="button" onClick={() => onShift(-1)} aria-label={labels.prev}
        className="w-7 shrink-0 flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="grid grid-cols-7 gap-0.5 flex-1 min-w-0">
        {days.map((day) => {
          const key = dayKey(day);
          const active = isSameDay(day, selected);
          const isToday = isSameDay(day, today);
          const marker = markers.get(key);
          return (
            <button
              key={key}
              type="button"
              data-testid={`agenda-day-${key}`}
              data-drop-day={key}
              aria-pressed={active}
              aria-label={format(day, "PPPP", { locale }) + (marker === "care" ? ` — ${labels.hasCare}` : "")}
              onClick={() => onSelect(day)}
              className={cn(
                "flex flex-col items-center rounded-lg py-1 min-w-0 border transition-colors",
                active ? "bg-primary text-primary-foreground border-primary"
                  : isToday ? "border-primary/50 text-primary" : "border-transparent text-foreground hover:bg-muted",
                !active && dropDate === key && "ring-2 ring-primary bg-primary/10",
              )}
            >
              <span className={cn("text-[10px] uppercase leading-none", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {format(day, "EEEEEE", { locale })}
              </span>
              <span className="text-sm font-bold leading-tight tabular-nums">{format(day, "d")}</span>
              <span
                data-marker={marker ?? "none"}
                className={cn("h-1 w-1 rounded-full",
                  !marker ? "bg-transparent"
                    : active ? "bg-primary-foreground"
                    : marker === "care" ? "bg-primary" : "bg-muted-foreground/60")}
              />
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => onShift(1)} aria-label={labels.next}
        className="w-7 shrink-0 flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
};

export interface AgendaListItem {
  id: string;
  time: string;
  end: string;
  name: string;
  serviceLabel: string;
  dotClass: string;
  statusLabel?: string;
  cardClass: string;
  series: boolean;
  hasEvolution: boolean;
  cancelled: boolean;
}

export const AgendaDayList = ({ items, onOpen, onNew, labels }: {
  items: AgendaListItem[];
  onOpen: (id: string) => void;
  onNew?: () => void;
  labels: { empty: string; create: string; series: string; evolution: string };
}) => {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 px-4 text-center" data-testid="agenda-list-empty">
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
        {onNew && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={onNew}>
            <Plus className="h-3.5 w-3.5" />{labels.create}
          </Button>
        )}
      </div>
    );
  }
  return (
    <ul className="p-2 space-y-1.5" data-testid="agenda-day-list">
      {items.map((it) => (
        <li key={it.id}>
          <button
            type="button"
            onClick={() => onOpen(it.id)}
            className={cn("w-full text-left rounded-lg border px-3 py-2 flex items-start gap-3", it.cardClass, it.cancelled && "opacity-50")}
          >
            <span className="shrink-0 text-xs font-bold tabular-nums leading-5">
              {it.time}<span className="block font-medium text-muted-foreground">{it.end}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold leading-snug break-words">{it.name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className={cn("h-2 w-2 rounded-full shrink-0", it.dotClass)} />
                <span className="truncate">{it.serviceLabel}</span>
                {it.series && <Repeat className="h-3 w-3 shrink-0" aria-label={labels.series} />}
                {it.hasEvolution && <Pencil className="h-3 w-3 shrink-0 text-emerald-600" aria-label={labels.evolution} />}
              </span>
            </span>
            {it.statusLabel && <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide leading-5">{it.statusLabel}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
};

export const AgendaFilterSheet = ({ open, onOpenChange, title, description, clearLabel, applyLabel, closeLabel, onClear, canClear, children }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  clearLabel: string;
  applyLabel: string;
  closeLabel: string;
  onClear: () => void;
  canClear: boolean;
  children: ReactNode;
}) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetPortal>
      {/* Explicit tap handler: on the iPhone a tap on a plain backdrop does not always reach the outside-tap detection. */}
      <SheetOverlay className="cursor-pointer" data-testid="agenda-filter-backdrop" onClick={() => onOpenChange(false)} />
      {/* Floating card above the tab bar, so the buttons never sit under the bottom edge of the screen. */}
      <SheetPrimitive.Content
        data-testid="agenda-filter-sheet"
        className="fixed inset-x-2 z-50 rounded-2xl border bg-background p-4 shadow-lg overflow-y-auto max-h-[70dvh] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:duration-200 data-[state=open]:duration-300 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom"
        style={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}
      >
      <SheetHeader className="text-left">
        <SheetTitle className="text-base">{title}</SheetTitle>
        <SheetDescription className="text-xs">{description}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-wrap gap-2 py-4">{children}</div>
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" disabled={!canClear} onClick={onClear}>{clearLabel}</Button>
        <Button className="flex-1" onClick={() => onOpenChange(false)}>{applyLabel}</Button>
      </div>
      <SheetPrimitive.Close className="absolute right-3 top-3 rounded-sm p-1 opacity-70 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring">
        <X className="h-4 w-4" />
        <span className="sr-only">{closeLabel}</span>
      </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPortal>
  </Sheet>
);
