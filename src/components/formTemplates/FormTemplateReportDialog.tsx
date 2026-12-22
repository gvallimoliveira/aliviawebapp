import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, FileCheck2, FileDown, Loader2, RotateCcw, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import type { TemplateResponses } from "@/lib/formTemplate";
import { downloadFormTemplateFile, listReportVersions, requestReportDraft, saveReportVersion, type FormTemplate, type FormTemplateAssessment } from "@/lib/formTemplateData";
import { buildFormTemplateReportPdf, saveFormTemplatePdf } from "@/lib/formTemplatePdf";
import { composeReport, missingRequired, type ReportLayout, type ReportState } from "@/lib/formTemplateReport";

type Lang = "pt" | "en" | "es";
const tr = (lang: Lang, pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: FormTemplate;
  layout: ReportLayout;
  assessment: Pick<FormTemplateAssessment, "id" | "owner_id">;
  responses: TemplateResponses;
  day: string;
  patientName: string;
  state: ReportState;
  /** Stores the block texts with the form; resolves false when saving failed. */
  onStateChange: (state: ReportState) => void;
  flush: () => Promise<boolean>;
  aiEnabled: boolean;
  lang: Lang;
}

/** Block editor of the issued report: each block starts from the form's answers, the professional adjusts or hides it, and every issue is kept as a version. */
export default function FormTemplateReportDialog({ open, onOpenChange, template, layout, assessment, responses, day, patientName, state, onStateChange, flush, aiEnabled, lang }: Props) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"preview" | "issue" | "draft" | string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const versionsKey = ["form-templates", "report-versions", assessment.id];
  const versions = useQuery({ queryKey: versionsKey, queryFn: () => listReportVersions(assessment.id), enabled: open });

  const sex = useMemo(() => {
    const field = template.schema.sections.flatMap((s) => s.fields).find((f) => f.source === "patient.sex");
    return field ? String(responses[field.id] ?? "") : "";
  }, [template.schema, responses]);
  const blocks = useMemo(() => composeReport(layout, template.schema, responses, state, { assessmentDate: day, lang, patientName, sex }), [layout, template.schema, responses, state, day, lang, patientName, sex]);
  const missing = missingRequired(blocks.filter((b) => !b.hidden));
  const printed = blocks.filter((b) => b.printed);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const setBlock = (id: string, patch: { text?: string | null; hidden?: boolean }) => {
    const current = { ...(state.blocks?.[id] || {}) };
    if (patch.text === null) delete current.text; else if (patch.text !== undefined) current.text = patch.text;
    if (patch.hidden !== undefined) { if (patch.hidden) current.hidden = true; else delete current.hidden; }
    const next = { ...(state.blocks || {}) };
    if (Object.keys(current).length) next[id] = current; else delete next[id];
    onStateChange({ ...state, blocks: next });
  };

  const build = () => buildFormTemplateReportPdf({ template, layout, blocks, language: lang });

  const showPreview = async () => {
    setBusy("preview");
    try {
      const url = URL.createObjectURL(await build());
      setPreview((old) => { if (old) URL.revokeObjectURL(old); return url; });
    } catch {
      toast({ title: tr(lang, "Não foi possível montar a prévia", "Could not build the preview", "No se pudo crear la vista previa"), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const issue = async () => {
    setBusy("issue");
    try {
      if (!(await flush())) throw new Error("save");
      const blob = await build();
      const saved = await saveReportVersion(assessment, blob, { blocks: printed.map((b) => ({ id: b.def.id, text: b.text })), assessment_date: day });
      await queryClient.invalidateQueries({ queryKey: versionsKey });
      saveFormTemplatePdf(blob, patientName, day, `Relatorio_v${saved.version}`);
      toast({ title: tr(lang, `Versão ${saved.version} emitida e guardada no prontuário`, `Version ${saved.version} issued and kept in the record`, `Versión ${saved.version} emitida y guardada en la ficha`) });
    } catch {
      toast({ title: tr(lang, "Não foi possível emitir o relatório", "Could not issue the report", "No se pudo emitir el informe"), description: tr(lang, "Nada foi registrado como versão. Tente de novo.", "Nothing was recorded as a version. Try again.", "No se registró ninguna versión. Inténtalo de nuevo."), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const draft = async () => {
    setBusy("draft");
    try {
      if (!(await flush())) throw new Error("save");
      const drafts = await requestReportDraft(assessment.id);
      const next = { ...(state.blocks || {}) };
      let applied = 0;
      for (const b of blocks) {
        // A block the professional already rewrote is left alone.
        if (b.edited || !drafts[b.def.id]) continue;
        next[b.def.id] = { ...(next[b.def.id] || {}), text: drafts[b.def.id] };
        applied += 1;
      }
      onStateChange({ ...state, blocks: next });
      toast({ title: tr(lang, `${applied} bloco(s) redigido(s) para você revisar`, `${applied} block(s) drafted for your review`, `${applied} bloque(s) redactado(s) para tu revisión`), description: tr(lang, "Números e lados vêm da ficha. Blocos que você já ajustou não foram alterados.", "Figures and sides come from the form. Blocks you already adjusted were not changed.", "Números y lados vienen de la ficha. Los bloques que ya ajustaste no se cambiaron.") });
    } catch {
      toast({ title: tr(lang, "Não foi possível redigir os blocos", "Could not draft the blocks", "No se pudieron redactar los bloques"), description: tr(lang, "Os textos continuam como estavam.", "The texts stay as they were.", "Los textos quedan como estaban."), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const download = async (v: { id: string; version: number; file_path: string }) => {
    setBusy(v.id);
    try {
      saveFormTemplatePdf(await downloadFormTemplateFile(v.file_path), patientName, day, `Relatorio_v${v.version}`);
    } catch {
      toast({ title: tr(lang, "Arquivo indisponível", "File unavailable", "Archivo no disponible"), variant: "destructive" });
    } finally { setBusy(null); }
  };

  let lastHeading = "";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-form-template-report onOpenAutoFocus={(e) => e.preventDefault()} className="flex h-[94dvh] w-[calc(100vw-1rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="space-y-1.5 border-b border-border px-4 pb-3 pt-4 text-left sm:px-6">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle className="text-base">{tr(lang, "Relatório", "Report", "Informe")}{layout.title ? ` · ${layout.title}` : ""}</DialogTitle>
            {template.badge_label && <Badge variant="outline" className="text-[10px] font-normal">{template.badge_label}</Badge>}
          </div>
          <DialogDescription className="text-xs">{patientName} · {tr(lang, `${printed.length} de ${blocks.length} blocos no documento. Bloco sem texto ou desligado não aparece.`, `${printed.length} of ${blocks.length} blocks in the document. A block without text or switched off does not appear.`, `${printed.length} de ${blocks.length} bloques en el documento. Un bloque sin texto o desactivado no aparece.`)}</DialogDescription>
          {aiEnabled && (
            <Button type="button" variant="outline" size="sm" className="h-8 w-fit gap-1.5" disabled={!!busy} onClick={draft}>
              {busy === "draft" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{tr(lang, "Redigir em terceira pessoa", "Draft in third person", "Redactar en tercera persona")}
            </Button>
          )}
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {preview && (
            <div className="space-y-1.5">
              <iframe title={tr(lang, "Prévia do relatório", "Report preview", "Vista previa del informe")} src={preview} className="h-[60dvh] w-full rounded-lg border border-border bg-background" />
              <div className="flex gap-3 text-xs">
                <a href={preview} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">{tr(lang, "Abrir a prévia em outra aba", "Open the preview in another tab", "Abrir la vista previa en otra pestaña")}</a>
                <button type="button" className="text-muted-foreground underline-offset-2 hover:underline" onClick={() => setPreview(null)}>{tr(lang, "Fechar prévia", "Close preview", "Cerrar vista previa")}</button>
              </div>
            </div>
          )}
          {blocks.map((b) => {
            const heading = b.def.heading && b.def.heading !== lastHeading ? b.def.heading : null;
            lastHeading = b.def.heading || "";
            const id = `ftr-${b.def.id}`;
            return (
              <div key={b.def.id} data-ftr-block={b.def.id} className="space-y-1.5">
                {heading && <h3 className="border-b border-border pb-1 text-sm font-semibold" style={{ color: layout.theme.primary }}>{heading}</h3>}
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={id} className="text-sm font-medium text-foreground">{b.def.lead || b.def.heading || b.def.id}</label>
                  {b.def.required && !b.text && <Badge variant="destructive" className="text-[10px] font-normal">{tr(lang, "Necessário para emitir", "Needed to issue", "Necesario para emitir")}</Badge>}
                  {b.edited && <Badge variant="secondary" className="text-[10px] font-normal">{tr(lang, "Ajustado por você", "Adjusted by you", "Ajustado por ti")}</Badge>}
                  <span className="ml-auto flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {tr(lang, "Incluir", "Include", "Incluir")}
                    <Switch aria-label={tr(lang, `Incluir ${b.def.lead || b.def.heading || ""} no relatório`, `Include ${b.def.lead || b.def.heading || ""} in the report`, `Incluir ${b.def.lead || b.def.heading || ""} en el informe`)} checked={!b.hidden} onCheckedChange={(on) => setBlock(b.def.id, { hidden: !on })} />
                  </span>
                </div>
                <Textarea
                  id={id}
                  value={b.text}
                  disabled={b.hidden}
                  placeholder={tr(lang, "[preencher] · sem texto, este bloco não entra no relatório", "[fill in] · without text this block stays out of the report", "[completar] · sin texto, este bloque no entra en el informe")}
                  rows={Math.min(12, Math.max(2, Math.ceil(b.text.length / 70) + b.text.split("\n").length - 1))}
                  onChange={(e) => setBlock(b.def.id, { text: e.target.value === b.source ? null : e.target.value })}
                  className="resize-y text-sm leading-relaxed"
                />
                {b.edited && (
                  <button type="button" className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => setBlock(b.def.id, { text: null })}>
                    <RotateCcw className="h-3 w-3" />{b.source ? tr(lang, "Voltar ao texto da ficha", "Back to the form's text", "Volver al texto de la ficha") : tr(lang, "Limpar", "Clear", "Limpiar")}
                  </button>
                )}
              </div>
            );
          })}

          <div className="space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">
            <p className="text-xs font-medium text-foreground">{tr(lang, "Versões emitidas", "Issued versions", "Versiones emitidas")}</p>
            {versions.isLoading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : !versions.data?.length ? (
              <p className="text-xs text-muted-foreground">{tr(lang, "Nenhuma versão emitida. A prévia não fica guardada; cada emissão fica.", "No version issued. The preview is not kept; each issue is.", "Ninguna versión emitida. La vista previa no se guarda; cada emisión sí.")}</p>
            ) : (
              <ul className="max-h-40 space-y-1 overflow-y-auto">
                {versions.data.map((v) => (
                  <li key={v.id} className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-foreground">v{v.version}</span>
                    <span className="text-muted-foreground">{new Date(v.created_at).toLocaleString(lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US", { dateStyle: "short", timeStyle: "short" })}</span>
                    <Button type="button" variant="ghost" size="sm" className="ml-auto h-7 gap-1 px-2 text-xs" disabled={busy === v.id} onClick={() => download(v)}>
                      {busy === v.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}PDF
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-background px-4 py-3 sm:px-6">
          {missing.length > 0 && <span role="status" className="mr-auto text-xs text-destructive">{tr(lang, "Falta preencher:", "Still to fill in:", "Falta completar:")} {missing.map((b) => b.def.lead || b.def.heading).join(", ")}</span>}
          <Button type="button" variant="outline" size="sm" className="ml-auto gap-1.5" disabled={!!busy || printed.length === 0} onClick={showPreview}>
            {busy === "preview" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}{tr(lang, "Prévia", "Preview", "Vista previa")}
          </Button>
          <Button type="button" size="sm" className="gap-1.5" disabled={!!busy || printed.length === 0 || missing.length > 0} onClick={issue}>
            {busy === "issue" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />}{tr(lang, "Emitir versão", "Issue version", "Emitir versión")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
