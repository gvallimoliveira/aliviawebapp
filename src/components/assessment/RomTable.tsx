import React from "react";
import { Activity, Plus, Trash2, Upload, Loader2, Gauge } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import InclinometerDialog from "@/components/inclinometer/InclinometerDialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import PendingRowsList from "@/components/inclinometer/PendingRowsList";
import { mergePendingIntoRom, type PendingRow } from "@/components/inclinometer/pendingImport";
import { usePendingImport } from "@/components/inclinometer/usePendingImport";
import { formatRomDifference, romSideDifference } from "@/lib/romAsymmetry";
import { shoulderTromFromRows } from "@/lib/shoulderTrom";
import { tromAmbiguous, tromBandText, tromDifferenceLabel, tromFormula, tromSideText, tromTitle } from "@/lib/shoulderTromText";
import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";

export type RomRow = {
  joint: string;
  leftValue: string;
  rightValue: string;
  /** Bilateral single measurement (KEPT); never split or assigned to a side. */
  singleValue?: string;
};

export const EMPTY_ROM_ROW: RomRow = { joint: "", leftValue: "", rightValue: "" };

export const createInitialRomRows = (n = 2): RomRow[] =>
  Array.from({ length: n }, () => ({ ...EMPTY_ROM_ROW }));

/** Removes blank rows for persistence / display. */
export const sanitizeRomRows = (rows: RomRow[] | undefined | null): RomRow[] => {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => ({
      joint: (r?.joint || "").trim(),
      leftValue: (r?.leftValue || "").trim(),
      rightValue: (r?.rightValue || "").trim(),
      ...(r?.singleValue !== undefined ? { singleValue: (r.singleValue || "").trim() } : {}),
    }))
    .filter((r) => r.joint || r.leftValue || r.rightValue || r.singleValue);
};

type Lang = "pt" | "en" | "es" | string;

const STR: Record<string, Record<string, string>> = {
  pt: {
    title: "Mobilidade articular e flexibilidade",
    subtitle:
      "Registre ADM articular (graus) e testes de flexibilidade muscular (graus ou cm) para cada lado. Importe uma ficha ou digite.",
    colJoint: "Articulação / Movimento",
    colLeft: "Esquerda",
    colRight: "Direita",
    placeholderJoint: "Ex.: Flexão de joelho",
    placeholderValue: "Ex.: 90° ou 12 cm",
    importBtn: "Importar de imagem/PDF",
    importing: "Lendo arquivo…",
    importOk: "Medidas importadas — revise antes de salvar",
    importFail: "Não foi possível ler medidas do arquivo",
    fileTooLarge: "Arquivo acima de 10 MB",
    flexLabel: "Flexibilidade:",
    fSlr: "Elevação da perna estendida (isquiotibiais)",
    fPop: "Ângulo poplíteo (isquiotibiais)",
    fSit: "Sentar e alcançar (cm)",
    fThomas: "Teste de Thomas (flexores do quadril)",
    fEly: "Teste de Ely (reto femoral)",
    fLunge: "Dorsiflexão em carga – lunge (°)",
    fKept: "Déficit de extensão de joelho (KEPT)",
    single: "Medida única",
    addRow: "Adicionar linha",
    removeRow: "Remover linha",
    empty: "Nenhum dado de mobilidade articular registrado.",
    suggestionsLabel: "Sugestões rápidas:",
    sFlexion: "Flexão",
    sExtension: "Extensão",
    sAbduction: "Abdução",
    sAdduction: "Adução",
    sIntRot: "Rotação interna",
    sExtRot: "Rotação externa",
    diff: "Diferença",
    diffNone: "sem diferença entre os lados",
    diffLeft: "esquerdo {p}% menor",
    diffRight: "direito {p}% menor",
    diffLeftPlain: "esquerdo menor",
    diffRightPlain: "direito menor",
  },
  en: {
    title: "Joint mobility and flexibility",
    subtitle:
      "Record joint ROM (degrees) and muscle flexibility tests (degrees or cm) per side. Import a sheet or type.",
    colJoint: "Joint / Movement",
    colLeft: "Left",
    colRight: "Right",
    placeholderJoint: "e.g. Knee flexion",
    placeholderValue: "e.g. 90° or 12 cm",
    importBtn: "Import from image/PDF",
    importing: "Reading file…",
    importOk: "Measurements imported — review before saving",
    importFail: "Could not read measurements from the file",
    fileTooLarge: "File over 10 MB",
    flexLabel: "Flexibility:",
    fSlr: "Straight leg raise (hamstrings)",
    fPop: "Popliteal angle (hamstrings)",
    fSit: "Sit and reach (cm)",
    fThomas: "Thomas test (hip flexors)",
    fEly: "Ely test (rectus femoris)",
    fLunge: "Weight-bearing lunge (°)",
    fKept: "Knee extension deficit (KEPT)",
    single: "Single measurement",
    addRow: "Add row",
    removeRow: "Remove row",
    empty: "No joint mobility data recorded.",
    suggestionsLabel: "Quick suggestions:",
    sFlexion: "Flexion",
    sExtension: "Extension",
    sAbduction: "Abduction",
    sAdduction: "Adduction",
    sIntRot: "Internal rotation",
    sExtRot: "External rotation",
    diff: "Difference",
    diffNone: "no difference between sides",
    diffLeft: "left {p}% smaller",
    diffRight: "right {p}% smaller",
    diffLeftPlain: "left smaller",
    diffRightPlain: "right smaller",
  },
  es: {
    title: "Movilidad articular y flexibilidad",
    subtitle:
      "Registre ADM articular (grados) y pruebas de flexibilidad muscular (grados o cm) por lado. Importe una ficha o escriba.",
    colJoint: "Articulación / Movimiento",
    colLeft: "Izquierda",
    colRight: "Derecha",
    placeholderJoint: "Ej.: Flexión de rodilla",
    placeholderValue: "Ej.: 90° o 12 cm",
    importBtn: "Importar desde imagen/PDF",
    importing: "Leyendo archivo…",
    importOk: "Medidas importadas — revise antes de guardar",
    importFail: "No se pudieron leer medidas del archivo",
    fileTooLarge: "Archivo de más de 10 MB",
    flexLabel: "Flexibilidad:",
    fSlr: "Elevación de pierna recta (isquiotibiales)",
    fPop: "Ángulo poplíteo (isquiotibiales)",
    fSit: "Sentarse y alcanzar (cm)",
    fThomas: "Test de Thomas (flexores de cadera)",
    fEly: "Test de Ely (recto femoral)",
    fLunge: "Dorsiflexión en carga – lunge (°)",
    fKept: "Déficit de extensión de rodilla (KEPT)",
    single: "Medida única",
    addRow: "Agregar fila",
    removeRow: "Eliminar fila",
    empty: "Sin datos de movilidad articular registrados.",
    suggestionsLabel: "Sugerencias rápidas:",
    sFlexion: "Flexión",
    sExtension: "Extensión",
    sAbduction: "Abducción",
    sAdduction: "Aducción",
    sIntRot: "Rotación interna",
    sExtRot: "Rotación externa",
    diff: "Diferencia",
    diffNone: "sin diferencia entre los lados",
    diffLeft: "izquierdo {p}% menor",
    diffRight: "derecho {p}% menor",
    diffLeftPlain: "izquierdo menor",
    diffRightPlain: "derecho menor",
  },
};

function s(lang: Lang, key: string): string {
  return STR[lang]?.[key] ?? STR.pt[key] ?? key;
}

/** Left/right difference of a row, shown only when both sides are plain numbers in the same unit. */
export function romDifferenceText(row: RomRow, lang: Lang): string | null {
  const d = romSideDifference(row);
  if (!d) return null;
  const head = `${s(lang, "diff")} ${formatRomDifference(d, lang)}`;
  if (!d.smaller) return `${head} · ${s(lang, "diffNone")}`;
  const side = d.smaller === "left" ? "diffLeft" : "diffRight";
  return `${head} · ${d.percent == null ? s(lang, `${side}Plain`) : s(lang, side).replace("{p}", String(d.percent))}`;
}

/** Shoulder total rotation arc, derived from the rows on screen (never stored); hidden until both rotations have both sides. */
export function ShoulderTromSummary({ rows, lang }: { rows: RomRow[]; lang: Lang }) {
  const trom = shoulderTromFromRows(rows);
  if (!trom) return null;
  return (
    <section data-testid="rom-shoulder-trom" aria-label={tromTitle(lang)} className="mt-3 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
      <h4 className="font-semibold text-foreground">{tromTitle(lang)}</h4>
      {trom.status === "ambiguous" ? <p className="mt-0.5 text-xs text-muted-foreground">{tromAmbiguous(lang)}</p> : <>
        <p className="text-[11px] text-muted-foreground">{tromFormula(lang)}</p>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-foreground">
          <span>{tromSideText("left", trom.left, lang)}</span>
          <span>{tromSideText("right", trom.right, lang)}</span>
        </div>
        <p className="mt-0.5 text-foreground">{tromDifferenceLabel(lang)}: <strong>{trom.difference}°</strong> <span className="text-muted-foreground">· {tromBandText(trom.band, lang)}</span></p>
      </>}
    </section>
  );
}

interface RomTableProps {
  value: RomRow[];
  onChange?: (rows: RomRow[]) => void;
  readOnly?: boolean;
  lang?: Lang;
  /** Hide outer card chrome (used when embedded inside another section). */
  bare?: boolean;
  disableImport?: boolean;
  /** Demo screens cannot save, so they must not consume measurements sent from the inclinometer page. */
  disableInclinometerImport?: boolean;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

export default function RomTable({
  value,
  onChange,
  readOnly = false,
  lang = "pt",
  bare = false,
  disableImport = false,
  disableInclinometerImport = false,
}: RomTableProps) {
  const rows = Array.isArray(value) ? value : [];
  const { toast } = useToast();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [importing, setImporting] = React.useState(false);
  const { t } = useLanguage();
  const [measurementTarget, setMeasurementTarget] = React.useState<{ index: number; side: "leftValue" | "rightValue" | "singleValue"; joint: string; priorValue: string } | null>(null);
  const [replacement, setReplacement] = React.useState<number | null>(null);
  const latestRows = React.useRef(rows); latestRows.current = rows;
  const latestChange = React.useRef(onChange); latestChange.current = onChange;
  const { pending, discard: discardPending } = usePendingImport(!readOnly && !!onChange && !disableInclinometerImport);
  const [pullOpen, setPullOpen] = React.useState(false);
  React.useEffect(() => { if (!pending) setPullOpen(false); }, [pending]);
  // The lunge keeps the table's own label so it joins the same evolution series as typed records.
  const pendingName = (row: PendingRow) => !row.label ? "" : row.label === "lunge" ? s(lang, "fLunge") : t(`inclinometer.test_full_${row.label}`);
  const applyPending = () => {
    if (!pending || !latestChange.current || readOnly) return;
    latestChange.current(mergePendingIntoRom(latestRows.current, pending.rows.map(row => ({ joint: pendingName(row), left: row.left, right: row.right, single: row.single }))));
    discardPending(); setPullOpen(false);
    toast({ title: t("inclinometer.pull_done") });
  };
  const beginMeasurement = (index: number, side: "leftValue" | "rightValue" | "singleValue") => {
    const row = rows[index];
    if (!row || !onChange) return;
    setMeasurementTarget({ index, side, joint: row.joint, priorValue: row[side] ?? "" });
  };
  const applyMeasurement = (degrees: number, confirmed = false) => {
    const target = measurementTarget;
    if (!target || !latestChange.current || readOnly) return;
    const current = latestRows.current[target.index];
    const currentValue = current?.[target.side] ?? "";
    if (!current || current.joint !== target.joint || currentValue !== target.priorValue) {
      toast({ title: t("inclinometer.stale"), variant: "destructive" });
      setReplacement(null); setMeasurementTarget(null); return;
    }
    if (currentValue.trim() && !confirmed) { setReplacement(degrees); return; }
    latestChange.current(latestRows.current.map((row, i) => i === target.index ? { ...row, [target.side]: `${degrees}°` } : row));
    setReplacement(null); setMeasurementTarget(null);
  };
  const measureButton = (index: number, side: "leftValue" | "rightValue" | "singleValue") => (
    <Button type="button" variant="ghost" size="icon" className="h-9 w-8 shrink-0 text-primary" disabled={!onChange}
      aria-label={`${t("inclinometer.measure")} — ${s(lang, side === "singleValue" ? "single" : side === "leftValue" ? "colLeft" : "colRight")} ${rows[index]?.joint || index + 1}`}
      title={t("inclinometer.measure")} onClick={() => beginMeasurement(index, side)}><Gauge className="h-4 w-4" /></Button>
  );

  const handleFiles: React.ChangeEventHandler<HTMLInputElement> = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 6);
    e.target.value = "";
    if (!files.length || !onChange) return;
    if (files.some((f) => f.size > 10 * 1024 * 1024)) {
      toast({ title: s(lang, "fileTooLarge"), variant: "destructive" });
      return;
    }
    setImporting(true);
    try {
      const extracted: RomRow[] = [];
      for (const file of files) {
        const { data, error } = await supabase.functions.invoke("extract-rom", {
          body: { fileBase64: await fileToBase64(file), mimeType: file.type || "application/octet-stream", fileName: file.name },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        extracted.push(...sanitizeRomRows(data?.rows));
      }
      if (!extracted.length) {
        toast({ title: s(lang, "importFail"), variant: "destructive" });
        return;
      }
      onChange([...sanitizeRomRows(rows), ...extracted]);
      toast({ title: s(lang, "importOk"), description: `${extracted.length}` });
    } catch (err: any) {
      toast({ title: s(lang, "importFail"), description: err?.message, variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const update = (i: number, field: keyof RomRow, val: string) => {
    if (!onChange) return;
    const next = rows.map((r, idx) =>
      idx === i ? { ...r, [field]: val } : r,
    );
    onChange(next);
  };

  const addRow = () => onChange?.([...rows, { ...EMPTY_ROM_ROW }]);

  const removeRow = (i: number) => {
    if (!onChange) return;
    const next = rows.filter((_, idx) => idx !== i);
    // Always keep at least one empty row to avoid an empty editor.
    onChange(next.length === 0 ? [{ ...EMPTY_ROM_ROW }] : next);
  };

  const applySuggestion = (label: string) => {
    if (!onChange) return;
    const idx = rows.findIndex((r) => !r.joint.trim());
    if (idx === -1) {
      onChange([...rows, { joint: label, leftValue: "", rightValue: "" }]);
    } else {
      update(idx, "joint", label);
    }
  };

  const applySingleSuggestion = (label: string) => {
    if (!onChange) return;
    const row: RomRow = { joint: label, leftValue: "", rightValue: "", singleValue: "" };
    const idx = rows.findIndex(r => !r.joint.trim() && !r.leftValue.trim() && !r.rightValue.trim() && !r.singleValue?.trim());
    if (idx === -1) onChange([...rows, row]);
    else onChange(rows.map((current, i) => i === idx ? row : current));
  };

  // ── Read-only display ──
  if (readOnly) {
    const cleaned = sanitizeRomRows(rows);
    if (cleaned.length === 0) return null;

    return (
      <div className={cn(!bare && "rounded-2xl border border-border bg-card p-4 sm:p-5")}>
        <div className="flex items-center gap-2 mb-3">
          <div className="flex items-center justify-center h-8 w-8 rounded-lg bg-primary/10 text-primary">
            <Activity className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              {s(lang, "title")}
            </h3>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-semibold">{s(lang, "colJoint")}</th>
                <th className="px-3 py-2 font-semibold text-center w-[22%]">{s(lang, "colLeft")}</th>
                <th className="px-3 py-2 font-semibold text-center w-[22%]">{s(lang, "colRight")}</th>
              </tr>
            </thead>
            <tbody>
              {cleaned.map((r, i) => (
                <tr
                  key={i}
                  className={cn(
                    "border-t border-border",
                    i % 2 === 1 && "bg-muted/20",
                  )}
                >
                  <td className="px-3 py-2 text-foreground">
                    {r.joint || "—"}
                    {romDifferenceText(r, lang) && (
                      <span data-testid="rom-difference" className="block text-[11px] leading-snug text-muted-foreground">{romDifferenceText(r, lang)}</span>
                    )}
                  </td>
                  {r.singleValue !== undefined ? <td colSpan={2} className="px-3 py-2 text-center">
                    <Badge variant="secondary" className="font-mono">{r.singleValue || "—"}</Badge>
                    <span className="ml-2 text-[11px] text-muted-foreground">{s(lang, "single")}</span>
                  </td> : <>
                    <td className="px-3 py-2 text-center">
                      {r.leftValue ? <Badge variant="secondary" className="font-mono">{r.leftValue}</Badge> : <span className="text-muted-foreground">—</span>}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {r.rightValue ? <Badge variant="secondary" className="font-mono">{r.rightValue}</Badge> : <span className="text-muted-foreground">—</span>}
                    </td>
                  </>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ShoulderTromSummary rows={cleaned} lang={lang} />
      </div>
    );
  }

  // ── Editable display ──
  const suggestions = [
    s(lang, "sFlexion"),
    s(lang, "sExtension"),
    s(lang, "sAbduction"),
    s(lang, "sAdduction"),
    s(lang, "sIntRot"),
    s(lang, "sExtRot"),
  ];

  const flexSuggestions = ["fSlr", "fPop", "fSit", "fThomas", "fEly", "fLunge"].map((k) => s(lang, k));

  return (
    <div className={cn(!bare && "rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-sm")}>
      <div className="flex items-start gap-3 mb-3">
        <div className="flex items-center justify-center h-9 w-9 rounded-lg bg-primary/10 text-primary shrink-0">
          <Activity className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground leading-tight">
            {s(lang, "title")}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {s(lang, "subtitle")}
          </p>
        </div>
      </div>

      {!disableImport && (
        <div className="mb-3">
          <input ref={fileRef} type="file" multiple accept="image/*,application/pdf" className="hidden" onChange={handleFiles} />
          <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={importing} onClick={() => fileRef.current?.click()}>
            {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            {importing ? s(lang, "importing") : s(lang, "importBtn")}
          </Button>
        </div>
      )}

      {pending && (
        <div className="mb-3">
          <Button type="button" size="sm" className="h-auto min-h-9 gap-1.5 whitespace-normal py-2 text-left" onClick={() => setPullOpen(true)}>
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            {t("inclinometer.pull_button").replace("{{count}}", String(pending.rows.length))}
          </Button>
        </div>
      )}

      {/* Suggestion chips */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        <span className="text-[11px] text-muted-foreground mr-1">
          {s(lang, "suggestionsLabel")}
        </span>
        {suggestions.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => applySuggestion(label)}
            className="px-2 py-0.5 rounded-full text-[11px] border border-border bg-background hover:border-primary/50 hover:bg-primary/5 text-foreground transition-colors"
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        <span className="text-[11px] text-muted-foreground mr-1">{s(lang, "flexLabel")}</span>
        {flexSuggestions.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => applySuggestion(label)}
            className="px-2 py-0.5 rounded-full text-[11px] border border-border bg-background hover:border-primary/50 hover:bg-primary/5 text-foreground transition-colors"
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={() => applySingleSuggestion(s(lang, "fKept"))} className="px-2 py-0.5 rounded-full text-[11px] border border-border bg-background hover:border-primary/50 hover:bg-primary/5 text-foreground transition-colors">{s(lang, "fKept")}</button>
      </div>

      {/* Header (desktop only) */}
      <div className="hidden sm:grid grid-cols-[1fr_120px_120px_36px] gap-2 px-1 pb-1.5 text-[11px] uppercase tracking-wide text-muted-foreground font-semibold">
        <div>{s(lang, "colJoint")}</div>
        <div className="text-center">{s(lang, "colLeft")}</div>
        <div className="text-center">{s(lang, "colRight")}</div>
        <div />
      </div>

      <div className="space-y-2 sm:space-y-1.5">
        {rows.map((row, i) => (
          <div key={i} className="group">
            {/* Mobile: stacked label on top, two values + delete on bottom */}
            <div className="sm:hidden rounded-xl border border-border bg-background/40 p-2 space-y-1.5">
              <Input
                value={row.joint}
                onChange={(e) => update(i, "joint", e.target.value)}
                placeholder={s(lang, "placeholderJoint")}
                className="h-9 text-sm"
              />
              <div className={cn("gap-1.5 items-center", row.singleValue !== undefined ? "grid grid-cols-[1fr_36px]" : "grid grid-cols-[1fr_1fr_36px]")}>
                {row.singleValue !== undefined ? <div className="flex min-w-0 items-center rounded-md border border-input [&_input]:border-0 [&_input]:min-w-0"><Input
                  value={row.singleValue}
                  onChange={(e) => update(i, "singleValue", e.target.value)}
                  placeholder={s(lang, "single")}
                  inputMode="text"
                  className="h-9 text-sm text-center font-mono"
                />{measureButton(i, "singleValue")}</div> : <>
                  <div className="flex min-w-0 items-center rounded-md border border-input [&_input]:border-0 [&_input]:min-w-0"><Input
                    value={row.leftValue}
                    onChange={(e) => update(i, "leftValue", e.target.value)}
                    placeholder={`${s(lang, "colLeft")}`}
                    inputMode="text"
                    className="h-9 text-sm text-center font-mono"
                  />{measureButton(i, "leftValue")}</div>
                  <div className="flex min-w-0 items-center rounded-md border border-input [&_input]:border-0 [&_input]:min-w-0"><Input
                    value={row.rightValue}
                    onChange={(e) => update(i, "rightValue", e.target.value)}
                    placeholder={`${s(lang, "colRight")}`}
                    inputMode="text"
                    className="h-9 text-sm text-center font-mono"
                  />{measureButton(i, "rightValue")}</div>
                </>}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeRow(i)}
                  aria-label={s(lang, "removeRow")}
                  title={s(lang, "removeRow")}
                  className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {romDifferenceText(row, lang) && (
                <p data-testid="rom-difference" className="px-1 text-[11px] leading-snug text-muted-foreground">{romDifferenceText(row, lang)}</p>
              )}
            </div>

            {/* Desktop: single row */}
            <div className="hidden sm:grid grid-cols-[1fr_120px_120px_36px] gap-2 items-center">
              <Input
                value={row.joint}
                onChange={(e) => update(i, "joint", e.target.value)}
                placeholder={s(lang, "placeholderJoint")}
                className="h-9 text-sm"
              />
              {row.singleValue !== undefined ? <div className="col-span-2 flex min-w-0 items-center rounded-md border border-input [&_input]:border-0 [&_input]:min-w-0"><Input
                value={row.singleValue}
                onChange={(e) => update(i, "singleValue", e.target.value)}
                placeholder={s(lang, "single")}
                inputMode="text"
                className="h-9 text-sm text-center font-mono"
              />{measureButton(i, "singleValue")}</div> : <>
                <div className="flex min-w-0 items-center rounded-md border border-input [&_input]:border-0 [&_input]:min-w-0"><Input
                  value={row.leftValue}
                  onChange={(e) => update(i, "leftValue", e.target.value)}
                  placeholder={s(lang, "placeholderValue")}
                  inputMode="text"
                  className="h-9 text-sm text-center font-mono"
                />{measureButton(i, "leftValue")}</div>
                <div className="flex min-w-0 items-center rounded-md border border-input [&_input]:border-0 [&_input]:min-w-0"><Input
                  value={row.rightValue}
                  onChange={(e) => update(i, "rightValue", e.target.value)}
                  placeholder={s(lang, "placeholderValue")}
                  inputMode="text"
                  className="h-9 text-sm text-center font-mono"
                />{measureButton(i, "rightValue")}</div>
              </>}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeRow(i)}
                aria-label={s(lang, "removeRow")}
                title={s(lang, "removeRow")}
                className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            {romDifferenceText(row, lang) && (
              <p data-testid="rom-difference" className="hidden sm:block pr-11 pt-0.5 text-right text-[11px] leading-snug text-muted-foreground">{romDifferenceText(row, lang)}</p>
            )}
          </div>
        ))}
      </div>

      <InclinometerDialog open={measurementTarget != null} onOpenChange={(open) => { if (!open) { setMeasurementTarget(null); setReplacement(null); } }}
        targetLabel={measurementTarget ? `${measurementTarget.joint || s(lang, "colJoint")}${measurementTarget.side === "singleValue" ? "" : ` · ${s(lang, measurementTarget.side === "leftValue" ? "colLeft" : "colRight")}`}` : ""}
        onApply={applyMeasurement} />
      <Dialog open={pullOpen && pending != null} onOpenChange={setPullOpen}>
        <DialogContent>
          <DialogTitle>{t("inclinometer.pull_title")}</DialogTitle>
          <DialogDescription>{t("inclinometer.pull_description").replace("{{time}}", pending ? new Date(pending.savedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) : "")}</DialogDescription>
          {pending && <PendingRowsList rows={pending.rows} nameOf={(row) => pendingName(row) || t("inclinometer.pull_unnamed")} leftShort={t("inclinometer.temporary_side_left_short")} rightShort={t("inclinometer.temporary_side_right_short")} />}
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { discardPending(); setPullOpen(false); }}>{t("inclinometer.pull_discard")}</Button>
            <Button type="button" variant="outline" onClick={() => setPullOpen(false)}>{t("inclinometer.cancel")}</Button>
            <Button type="button" onClick={applyPending}>{t("inclinometer.pull_apply")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={replacement != null} onOpenChange={(open) => { if (!open) setReplacement(null); }}>
        <AlertDialogContent>
          <AlertDialogTitle>{t("inclinometer.replace_title")}</AlertDialogTitle>
          <AlertDialogDescription>{t("inclinometer.replace_description")}</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel type="button">{t("inclinometer.cancel")}</AlertDialogCancel>
            <AlertDialogAction type="button" onClick={() => { if (replacement != null) applyMeasurement(replacement, true); }}>{t("inclinometer.replace")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ShoulderTromSummary rows={value} lang={lang} />
      <div className="mt-3 flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addRow}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          {s(lang, "addRow")}
        </Button>
      </div>
    </div>
  );
}
