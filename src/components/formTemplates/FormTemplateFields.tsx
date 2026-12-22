import { useRef } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ImportOrigins } from "@/lib/assessmentFactCatalog";
import { formatDay } from "@/lib/formTemplate";
import {
  computeValue, detailKey, formatNumber, gridCell, gridFooterValue, toNumber,
  type TemplateAttachment, type TemplateContext, type TemplateField, type TemplateResponses, type TemplateSection,
} from "@/lib/formTemplate";

type Lang = "pt" | "en" | "es";
const tr = (lang: Lang, pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);

export interface FormTemplateFileActions {
  busyField: string | null;
  onUpload: (field: TemplateField, files: File[]) => void;
  onOpen: (file: TemplateAttachment) => void;
  onRemove: (field: TemplateField, file: TemplateAttachment) => void;
}

interface FieldProps {
  field: TemplateField;
  responses: TemplateResponses;
  onChange: (key: string, value: unknown) => void;
  ctx: TemplateContext;
  lang: Lang;
  files: FormTemplateFileActions;
  /** Answers copied from an Aliv.iA assessment and still unchanged, with the day they were measured. */
  origins?: ImportOrigins;
}

const chip = (active: boolean) => cn(
  "min-h-9 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
  active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background text-foreground hover:bg-muted",
);

const Unit = ({ unit }: { unit?: string }) => (unit ? <span className="shrink-0 text-xs text-muted-foreground">{unit}</span> : null);

function NumberInput({ field, value, onChange, id }: { field: Pick<TemplateField, "min" | "max" | "unit">; value: unknown; onChange: (v: string) => void; id?: string }) {
  const n = toNumber(value);
  const typed = typeof value === "string" ? value.trim() : value === undefined || value === null ? "" : String(value);
  const invalid = typed !== "" && (n === null || (field.min !== undefined && n < field.min) || (field.max !== undefined && n > field.max));
  return (
    <div className="flex items-center gap-1.5">
      <Input id={id} inputMode="decimal" value={typed} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} className={cn("h-9 w-full min-w-0", invalid && "border-destructive focus-visible:ring-destructive")} />
      <Unit unit={field.unit} />
    </div>
  );
}

function FieldControl({ field, responses, onChange, ctx, lang, files }: FieldProps) {
  const value = responses[field.id];
  const fileInput = useRef<HTMLInputElement>(null);
  const id = `ft-${field.id}`;

  switch (field.type) {
    case "text":
      return <div className="flex items-center gap-1.5"><Input id={id} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(field.id, e.target.value)} className="h-9" /><Unit unit={field.unit} /></div>;
    case "textarea":
      return <Textarea id={id} rows={2} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(field.id, e.target.value)} className="min-h-[60px] resize-y" />;
    case "number":
      return <NumberInput id={id} field={field} value={value} onChange={(v) => onChange(field.id, v)} />;
    case "date":
      return <Input id={id} type="date" value={typeof value === "string" ? value : ""} onChange={(e) => onChange(field.id, e.target.value)} className="h-9 w-full max-w-[11rem]" />;
    case "boolean":
      return (
        <div className="flex gap-2" role="group" aria-labelledby={`${id}-label`}>
          {(["yes", "no"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={value === v} className={chip(value === v)} onClick={() => onChange(field.id, value === v ? undefined : v)}>
              {v === "yes" ? tr(lang, "Sim", "Yes", "Sí") : tr(lang, "Não", "No", "No")}
            </button>
          ))}
        </div>
      );
    case "radio":
      return (
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${id}-label`}>
          {(field.options || []).map((o) => (
            <button key={o.value} type="button" aria-pressed={value === o.value} className={chip(value === o.value)} onClick={() => onChange(field.id, value === o.value ? undefined : o.value)}>{o.label}</button>
          ))}
        </div>
      );
    case "checkbox": {
      const picked: string[] = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${id}-label`}>
          {(field.options || []).map((o) => {
            const on = picked.includes(o.value);
            return <button key={o.value} type="button" aria-pressed={on} className={chip(on)} onClick={() => onChange(field.id, on ? picked.filter((p) => p !== o.value) : [...picked, o.value])}>{o.label}</button>;
          })}
        </div>
      );
    }
    case "scale": {
      const min = field.min ?? 0;
      const max = field.max ?? 10;
      const step = field.step || 1;
      const count = Math.floor((max - min) / step) + 1;
      if (count > 12) return <NumberInput id={id} field={field} value={value} onChange={(v) => onChange(field.id, v)} />;
      const current = toNumber(value);
      return (
        <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`${id}-label`}>
          {Array.from({ length: count }, (_, i) => min + i * step).map((n) => (
            <button key={n} type="button" aria-pressed={current === n} className={cn(chip(current === n), "min-w-9 px-0 text-center")} onClick={() => onChange(field.id, current === n ? undefined : n)}>{n}</button>
          ))}
          <Unit unit={field.unit} />
        </div>
      );
    }
    case "computed": {
      const n = computeValue(field, responses, ctx);
      return (
        <div className="flex h-9 items-center gap-1.5 rounded-md border border-dashed border-input bg-muted/40 px-3 text-sm" aria-live="polite">
          <span className="font-medium text-foreground">{n === null ? "—" : formatNumber(n, field.compute?.decimals ?? (field.compute?.op === "age" ? 0 : 1), lang)}</span>
          <Unit unit={field.unit} />
          <span className="ml-auto text-[11px] text-muted-foreground">{tr(lang, "calculado", "calculated", "calculado")}</span>
        </div>
      );
    }
    case "grid": {
      const columns = field.columns || [];
      const setCell = (rowId: string, colId: string, v: string) => {
        const grid = { ...((value as Record<string, Record<string, unknown>>) || {}) };
        grid[rowId] = { ...(grid[rowId] || {}), [colId]: v };
        onChange(field.id, grid);
      };
      return (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 text-xs text-muted-foreground">
                <th className="px-2.5 py-2 text-left font-medium">{field.cell?.unit ? `(${field.cell.unit})` : ""}</th>
                {columns.map((c) => <th key={c.id} className="px-1.5 py-2 text-center font-medium">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {(field.rows || []).map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <th scope="row" className="px-2.5 py-1.5 text-left font-normal text-foreground">{row.label}</th>
                  {columns.map((c) => (
                    <td key={c.id} className="px-1.5 py-1.5">
                      {field.cell?.type === "text"
                        ? <Input aria-label={`${row.label} · ${c.label}`} value={String(gridCell(responses, field.id, row.id, c.id) ?? "")} onChange={(e) => setCell(row.id, c.id, e.target.value)} className="h-9 min-w-[5rem]" />
                        : <div className="mx-auto min-w-[4.5rem] max-w-[7rem]"><NumberInput field={{ min: field.cell?.min, max: field.cell?.max }} value={gridCell(responses, field.id, row.id, c.id)} onChange={(v) => setCell(row.id, c.id, v)} /></div>}
                    </td>
                  ))}
                </tr>
              ))}
              {(field.footer || []).map((f) => (
                <tr key={f.id} className="border-t border-border bg-muted/40">
                  <th scope="row" className="px-2.5 py-2 text-left text-sm font-semibold">{f.label} <span className="text-[11px] font-normal text-muted-foreground">· {tr(lang, "calculado", "calculated", "calculado")}</span></th>
                  {columns.map((c) => { const n = gridFooterValue(field, responses, f.op, c.id); return <td key={c.id} className="px-1.5 py-2 text-center font-semibold">{n === null ? "—" : formatNumber(n, f.decimals ?? 1, lang)}</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case "attachment": {
      const list: TemplateAttachment[] = Array.isArray(value) ? (value as TemplateAttachment[]) : [];
      const busy = files.busyField === field.id;
      return (
        <div className="space-y-2">
          {list.map((f) => (
            <div key={f.path} className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-sm">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <button type="button" className="min-w-0 flex-1 truncate text-left text-primary underline-offset-2 hover:underline" onClick={() => files.onOpen(f)}>{f.name}</button>
              <button type="button" aria-label={tr(lang, `Remover ${f.name}`, `Remove ${f.name}`, `Quitar ${f.name}`)} className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive" onClick={() => files.onRemove(field, f)}><X className="h-4 w-4" /></button>
            </div>
          ))}
          <input ref={fileInput} type="file" multiple className="hidden" accept="image/*,application/pdf" onChange={(e) => { const picked = Array.from(e.target.files || []); e.target.value = ""; if (picked.length) files.onUpload(field, picked); }} />
          <button type="button" disabled={busy} className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-dashed border-input px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted disabled:opacity-60" onClick={() => fileInput.current?.click()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            {tr(lang, "Anexar arquivo (imagem ou PDF)", "Attach file (image or PDF)", "Adjuntar archivo (imagen o PDF)")}
          </button>
        </div>
      );
    }
    default:
      return null;
  }
}

function FieldBlock(props: FieldProps) {
  const { field, responses, onChange } = props;
  const id = `ft-${field.id}`;
  const value = responses[field.id];
  const showDetail = !!field.detail && (!field.detail.when || field.detail.when.includes(String(value ?? "")) || !!responses[detailKey(field.id)]);
  const labelFor = ["text", "textarea", "number", "date"].includes(field.type) ? id : undefined;
  const days = Array.from(new Set(Object.entries(props.origins || {}).filter(([ref]) => ref === field.id || ref.startsWith(`${field.id}.`)).map(([, o]) => o.date))).sort();
  return (
    <div className="space-y-1.5">
      <label id={`${id}-label`} htmlFor={labelFor} className="block text-sm font-medium leading-snug text-foreground">
        {field.number && <span className="mr-1 text-muted-foreground">{field.number}.</span>}{field.label}
      </label>
      {field.hint && <p className="text-xs text-muted-foreground">{field.hint}</p>}
      <FieldControl {...props} />
      {days.length > 0 && (
        <p data-ft-origin={field.id} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
          {tr(props.lang, "Aferido em", "Measured on", "Medido el")} {days.map((d) => formatDay(d, props.lang)).join(", ")} · Aliv.iA
        </p>
      )}
      {showDetail && field.detail && (
        <div className="space-y-1 pt-0.5">
          <label htmlFor={`${id}-detail`} className="block text-xs text-muted-foreground">{field.detail.label}</label>
          <Input id={`${id}-detail`} value={String(responses[detailKey(field.id)] ?? "")} onChange={(e) => onChange(detailKey(field.id), e.target.value)} className="h-9" />
        </div>
      )}
    </div>
  );
}

/** Renders one section of a template. Knows field types only; every label comes from the template data. */
export default function FormTemplateSectionFields({ section, ...rest }: { section: TemplateSection } & Omit<FieldProps, "field">) {
  // Consecutive compact fields share a row; everything else takes the full width.
  const rows: TemplateField[][] = [];
  for (const field of section.fields) {
    const last = rows[rows.length - 1];
    if (field.compact && last && last[0].compact) last.push(field);
    else rows.push([field]);
  }
  return (
    <div className="space-y-4">
      {rows.map((row) => row[0].compact
        ? <div key={row[0].id} className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">{row.map((f) => <FieldBlock key={f.id} field={f} {...rest} />)}</div>
        : <FieldBlock key={row[0].id} field={row[0]} {...rest} />)}
    </div>
  );
}
