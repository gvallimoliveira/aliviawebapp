import React from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  blankRowsFromLatest,
  buildTimeline,
  dayToTime,
  localDay,
  newDayProblem,
  newEntryId,
  readEntries,
  withEntry,
  withoutEntry,
  type MeasurementKind,
} from "@/lib/measurementHistory";

export const BASE = "base";
export const NEW = "new";

export const fmtMeasureDate = (d: string | number) =>
  new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "2-digit" });

/**
 * Reads the current record, applies the change and writes it back, so a card showing an older
 * copy never drops measurements saved meanwhile (the other card, another device).
 */
async function saveMeasurementPatch(
  assessmentId: string,
  patch: (anamnesis: Record<string, unknown>) => Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { data: current, error: readError } = await supabase
    .from("assessments")
    .select("anamnesis_data")
    .eq("id", assessmentId)
    .maybeSingle();
  if (readError) throw readError;
  if (!current) throw new Error("Avaliação não encontrada ou sem acesso.");
  const next = patch(((current as any).anamnesis_data || {}) as Record<string, unknown>);
  const { data: written, error } = await supabase
    .from("assessments")
    .update({ anamnesis_data: next as any, needs_reimpression: true })
    .eq("id", assessmentId)
    .select("id");
  if (error) throw error;
  if (!written || written.length === 0) throw new Error("Nada foi gravado: este perfil não pode alterar a avaliação.");
  return next;
}

interface Options<R> {
  /** Patient assessments, oldest first. */
  assessments: any[];
  kind: MeasurementKind<R>;
  emptyRows: () => R[];
  isDemo?: boolean;
  /** Toast title after a successful save. */
  savedTitle: string;
  onSaved?: () => void;
}

/**
 * Timeline of one measurement card on the patient record: the latest assessment's own measure
 * plus dated measurements recorded later, each editable without touching the others.
 */
export function useMeasurementTimeline<R>({ assessments, kind, emptyRows, isDemo, savedTitle, onSaved }: Options<R>) {
  const { toast } = useToast();
  const target = assessments[assessments.length - 1];

  // What was just saved, shown until the reloaded record arrives.
  const [override, setOverride] = React.useState<{ id: string; basis: unknown; data: Record<string, unknown> } | null>(null);
  const propAnamnesis = target?.anamnesis_data;
  const anamnesis: Record<string, unknown> | undefined =
    override && override.id === target?.id && override.basis === propAnamnesis ? override.data : propAnamnesis;

  const effectiveAssessments = React.useMemo(
    () => assessments.map((a: any) => (a === target ? { ...a, anamnesis_data: anamnesis } : a)),
    [assessments, target, anamnesis],
  );
  const points = React.useMemo(() => buildTimeline<R>(effectiveAssessments, kind), [effectiveAssessments, kind]);
  const entries = React.useMemo(() => readEntries<R>(anamnesis, kind), [anamnesis, kind]);
  const baseRows = React.useMemo(() => kind.sanitize(anamnesis?.[kind.tableKey]), [anamnesis, kind]);

  const latest = entries.length > 0 ? entries[entries.length - 1].id : BASE;
  const [picked, setPicked] = React.useState<string | null>(null);
  const [newDay, setNewDay] = React.useState(localDay());
  const [saving, setSaving] = React.useState(false);

  const targetId = target?.id;
  React.useEffect(() => { setPicked(null); }, [targetId]);

  // Opens on the most recent measurement; a removed entry falls back to it.
  const selection =
    picked === NEW || picked === BASE || (picked && entries.some((e) => e.id === picked)) ? (picked as string) : latest;
  const selectedEntry = entries.find((e) => e.id === selection);

  const saved: R[] = React.useMemo(() => {
    if (selection === NEW) {
      const blank = blankRowsFromLatest(points, kind);
      return blank.length > 0 ? blank : emptyRows();
    }
    if (selection === BASE) return baseRows.length > 0 ? baseRows : emptyRows();
    return selectedEntry?.rows ?? emptyRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, points, baseRows, selectedEntry, kind]);

  const serialize = React.useCallback((rows: R[]) => JSON.stringify(kind.sanitize(rows)), [kind]);
  const savedSerialized = serialize(saved);
  const key = `${targetId}:${selection}`;

  const [rows, setRows] = React.useState<R[]>(saved);
  const baseline = React.useRef({ key, serialized: savedSerialized });
  React.useEffect(() => {
    const previous = baseline.current;
    // Unsaved typing survives background reloads; it is replaced only when another date is opened.
    setRows((current) => (previous.key !== key || serialize(current) === previous.serialized ? saved : current));
    baseline.current = { key, serialized: savedSerialized };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, savedSerialized]);

  const cleanRows = kind.sanitize(rows);
  const valued = cleanRows.filter(kind.hasValue);
  const dirty = selection === NEW ? valued.length > 0 : serialize(rows) !== savedSerialized;
  const dayProblem = selection === NEW ? newDayProblem(newDay, entries) : null;
  const canSave =
    !!targetId && !isDemo && !saving &&
    (selection === NEW ? valued.length > 0 && !dayProblem : selection === BASE ? dirty : dirty && valued.length > 0);

  const options = React.useMemo(() => {
    const list = entries.map((e) => ({ value: e.id, at: dayToTime(e.date), label: `${fmtMeasureDate(dayToTime(e.date))} · aferição` }));
    if (target?.created_at) {
      list.push({ value: BASE, at: new Date(target.created_at).getTime(), label: `${fmtMeasureDate(target.created_at)} · avaliação` });
    }
    return list.sort((a, b) => a.at - b.at || (a.value === BASE ? -1 : b.value === BASE ? 1 : 0));
  }, [entries, target?.created_at]);

  const fail = (e: any) =>
    toast({ title: "Não foi possível salvar", description: e?.message, variant: "destructive" });

  const commit = async (patch: (a: Record<string, unknown>) => Record<string, unknown>) => {
    const data = await saveMeasurementPatch(targetId, patch);
    setOverride({ id: targetId, basis: propAnamnesis, data });
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      if (selection === BASE) {
        await commit((a) => ({ ...a, [kind.tableKey]: cleanRows }));
        toast({ title: savedTitle, description: `Registrada na avaliação de ${fmtMeasureDate(target.created_at)}.` });
      } else {
        const entry = {
          id: selection === NEW ? newEntryId() : selection,
          date: selection === NEW ? newDay : selectedEntry!.date,
          rows: valued,
        };
        await commit((a) => withEntry(a, kind, entry));
        setPicked(entry.id);
        toast({
          title: savedTitle,
          description: `Aferição de ${fmtMeasureDate(dayToTime(entry.date))} guardada. As medidas anteriores foram mantidas.`,
        });
      }
      onSaved?.();
    } catch (e: any) {
      fail(e);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!selectedEntry || !targetId || isDemo || saving) return;
    setSaving(true);
    try {
      await commit((a) => withoutEntry(a, kind, selectedEntry.id));
      setPicked(null);
      toast({ title: "Aferição excluída", description: `A de ${fmtMeasureDate(dayToTime(selectedEntry.date))} foi removida; as demais continuam.` });
      onSaved?.();
    } catch (e: any) {
      fail(e);
    } finally {
      setSaving(false);
    }
  };

  const caption =
    selection === NEW
      ? "Nova aferição: as medidas anteriores continuam guardadas."
      : selection === BASE
        ? `Medida da avaliação de ${target?.created_at ? fmtMeasureDate(target.created_at) : "—"}.`
        : `Aferição de ${fmtMeasureDate(dayToTime(selectedEntry!.date))}, sem alterar a avaliação.`;

  return {
    target,
    points,
    rows,
    setRows,
    selection,
    options,
    isNew: selection === NEW,
    isEntry: !!selectedEntry,
    dirty,
    canSave,
    saving,
    caption,
    newDay,
    setNewDay,
    dayProblem,
    select: (value: string) => setPicked(value),
    startNew: () => { setNewDay(localDay()); setPicked(NEW); },
    cancelNew: () => setPicked(null),
    discard: () => setRows(saved),
    save,
    remove,
  };
}

export type MeasurementTimeline<R> = ReturnType<typeof useMeasurementTimeline<R>>;
