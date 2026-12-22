import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, FileDown, FileText, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { countAnswered, type TemplateAttachment, type TemplateField, type TemplateResponses } from "@/lib/formTemplate";
import {
  removeFormTemplateFile, requestFormTemplateInsights, saveFormTemplateAssessment, signedFormTemplateFileUrl, uploadFormTemplateFile,
  type FormTemplate, type FormTemplateAssessment, type FormTemplateInsights,
} from "@/lib/formTemplateData";
import { buildFormTemplatePdf, saveFormTemplatePdf } from "@/lib/formTemplatePdf";
import FormTemplateSectionFields from "./FormTemplateFields";
import FormTemplateInsightsPanel from "./FormTemplateInsightsPanel";
import FormTemplateReportDialog from "./FormTemplateReportDialog";
import FormTemplateSourceBar from "./FormTemplateSourceBar";
import { hasImportMapping, liveOrigins, planImport, type Facts, type ImportOrigins } from "@/lib/assessmentFactCatalog";
import { readReportLayout, type ReportState } from "@/lib/formTemplateReport";

type Lang = "pt" | "en" | "es";
const tr = (lang: Lang, pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const SAVE_DELAY_MS = 1200;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: FormTemplate;
  assessment: FormTemplateAssessment;
  patientName: string;
  lang: Lang;
  /** Called after anything was saved, so the record list can refresh. */
  onChanged: () => void;
}

/** Fills one assessment with a form template. Answers save by themselves a moment after each change. */
export default function FormTemplateAssessmentDialog({ open, onOpenChange, template, assessment, patientName, lang, onChanged }: Props) {
  const { toast } = useToast();
  const [responses, setResponses] = useState<TemplateResponses>(assessment.responses || {});
  const [day, setDay] = useState(assessment.assessment_date);
  const [saveState, setSaveState] = useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [aiEnabled, setAiEnabled] = useState(assessment.ai_enabled);
  const [suggestions, setSuggestions] = useState<FormTemplateInsights | null>(assessment.ai_suggestions);
  const [generatedAt, setGeneratedAt] = useState<string | null>(assessment.ai_generated_at);
  const [stale, setStale] = useState(() => !!assessment.ai_generated_at && new Date(assessment.updated_at).getTime() - new Date(assessment.ai_generated_at).getTime() > 5000);
  const [aiBusy, setAiBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState<string | null>(null);

  const [imports, setImports] = useState<ImportOrigins>(assessment.imports || {});
  const [sourceId, setSourceId] = useState<string | null>(assessment.source_assessment_id || null);
  const [report, setReport] = useState<ReportState>(assessment.report || {});
  const [reportOpen, setReportOpen] = useState(false);
  const layout = useMemo(() => readReportLayout(template.schema), [template.schema]);
  const canImport = useMemo(() => hasImportMapping(template.schema), [template.schema]);
  const origins = useMemo(() => liveOrigins(responses, imports), [responses, imports]);

  const latest = useRef({ responses, day, imports, sourceId, report });
  latest.current = { responses, day, imports, sourceId, report };
  const dirty = useRef(false);
  const saving = useRef<Promise<boolean> | null>(null);
  const timer = useRef<number | null>(null);
  const touched = useRef(false);

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) { window.clearTimeout(timer.current); timer.current = null; }
    if (saving.current) await saving.current;
    if (!dirty.current) return true;
    dirty.current = false;
    setSaveState("saving");
    const run = (async () => {
      try {
        await saveFormTemplateAssessment(assessment.id, { responses: latest.current.responses, assessment_date: latest.current.day, imports: latest.current.imports, source_assessment_id: latest.current.sourceId, report: latest.current.report });
        touched.current = true;
        setSaveState(dirty.current ? "dirty" : "saved");
        return true;
      } catch {
        dirty.current = true;
        setSaveState("error");
        return false;
      } finally { saving.current = null; }
    })();
    saving.current = run;
    return run;
  }, [assessment.id]);

  const schedule = useCallback(() => {
    dirty.current = true;
    setSaveState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, SAVE_DELAY_MS);
  }, [flush]);

  const change = useCallback((key: string, value: unknown) => {
    setResponses((prev) => {
      const next = { ...prev };
      if (value === undefined) delete next[key]; else next[key] = value;
      latest.current = { ...latest.current, responses: next };
      return next;
    });
    setStale(true);
    schedule();
  }, [schedule]);

  const importFacts = useCallback((source: { assessmentId: string; date: string }, facts: Facts) => {
    const plan = planImport(template.schema, latest.current.responses, latest.current.imports, facts, source);
    if (plan.filled === 0) {
      toast({ title: tr(lang, "Nada novo para importar", "Nothing new to import", "Nada nuevo para importar"), description: tr(lang, "Os campos ligados a essa avaliação já estão preenchidos ou a avaliação não tem essas medidas.", "The fields linked to that assessment are already filled in, or it has none of those measurements.", "Los campos vinculados a esa evaluación ya están completos o no tiene esas medidas.") });
      return;
    }
    setResponses(plan.responses);
    setImports(plan.origins);
    setSourceId(source.assessmentId);
    latest.current = { ...latest.current, responses: plan.responses, imports: plan.origins, sourceId: source.assessmentId };
    setStale(true);
    schedule();
    toast({ title: tr(lang, `${plan.filled} campo(s) preenchido(s) com a data de origem`, `${plan.filled} field(s) filled in with the source date`, `${plan.filled} campo(s) completado(s) con la fecha de origen`) });
  }, [lang, schedule, template.schema, toast]);

  const changeReport = useCallback((next: ReportState) => {
    setReport(next);
    latest.current = { ...latest.current, report: next };
    schedule();
  }, [schedule]);

  // Leaving the app (another app, locked screen) saves what is pending.
  useEffect(() => {
    if (!open) return;
    const save = () => { if (document.visibilityState === "hidden") void flush(); };
    const leave = () => { void flush(); };
    document.addEventListener("visibilitychange", save);
    window.addEventListener("pagehide", leave);
    return () => { document.removeEventListener("visibilitychange", save); window.removeEventListener("pagehide", leave); };
  }, [open, flush]);

  const close = async () => {
    const ok = await flush();
    if (!ok) {
      toast({ title: tr(lang, "Não foi possível salvar", "Could not save", "No se pudo guardar"), description: tr(lang, "Confira a conexão e tente fechar de novo; as respostas continuam na tela.", "Check your connection and try closing again; the answers are still on screen.", "Revisa la conexión e intenta cerrar de nuevo; las respuestas siguen en pantalla."), variant: "destructive" });
      return;
    }
    if (touched.current) onChanged();
    onOpenChange(false);
  };

  const files = useMemo(() => ({
    busyField: fileBusy,
    onUpload: async (field: TemplateField, picked: File[]) => {
      const tooBig = picked.find((f) => f.size > MAX_FILE_BYTES);
      if (tooBig) { toast({ title: tr(lang, "Arquivo acima de 20 MB", "File over 20 MB", "Archivo de más de 20 MB"), description: tooBig.name, variant: "destructive" }); return; }
      setFileBusy(field.id);
      try {
        const added: TemplateAttachment[] = [];
        for (const file of picked) added.push(await uploadFormTemplateFile(assessment, file));
        const current = Array.isArray(latest.current.responses[field.id]) ? (latest.current.responses[field.id] as TemplateAttachment[]) : [];
        change(field.id, [...current, ...added]);
        await flush();
      } catch {
        toast({ title: tr(lang, "Não foi possível anexar o arquivo", "Could not attach the file", "No se pudo adjuntar el archivo"), variant: "destructive" });
      } finally { setFileBusy(null); }
    },
    onOpen: async (file: TemplateAttachment) => {
      const tab = window.open("", "_blank");
      const url = await signedFormTemplateFileUrl(file.path);
      if (!url) { tab?.close(); toast({ title: tr(lang, "Arquivo indisponível", "File unavailable", "Archivo no disponible"), variant: "destructive" }); return; }
      if (tab) { tab.opener = null; tab.location.href = url; } else window.location.assign(url);
    },
    onRemove: async (field: TemplateField, file: TemplateAttachment) => {
      try {
        await removeFormTemplateFile(file.path);
        const current = Array.isArray(latest.current.responses[field.id]) ? (latest.current.responses[field.id] as TemplateAttachment[]) : [];
        change(field.id, current.filter((f) => f.path !== file.path));
        await flush();
      } catch {
        toast({ title: tr(lang, "Não foi possível remover o arquivo", "Could not remove the file", "No se pudo quitar el archivo"), variant: "destructive" });
      }
    },
  }), [assessment, change, fileBusy, flush, lang, toast]);

  const toggleAi = async (next: boolean) => {
    setAiEnabled(next);
    try {
      await saveFormTemplateAssessment(assessment.id, { ai_enabled: next });
      touched.current = true;
    } catch {
      setAiEnabled(!next);
      toast({ title: tr(lang, "Não foi possível alterar a IA desta avaliação", "Could not change AI for this assessment", "No se pudo cambiar la IA de esta evaluación"), variant: "destructive" });
    }
  };

  const generate = async () => {
    setAiBusy(true);
    try {
      if (!(await flush())) throw new Error("save");
      const result = await requestFormTemplateInsights(assessment.id);
      setSuggestions(result.suggestions);
      setGeneratedAt(result.generated_at);
      setStale(false);
      touched.current = true;
    } catch {
      toast({ title: tr(lang, "Não foi possível gerar as sugestões", "Could not generate the suggestions", "No se pudieron generar las sugerencias"), description: tr(lang, "Nada foi alterado na ficha. Preencha ao menos um campo e tente de novo.", "Nothing changed in the form. Fill in at least one field and try again.", "Nada cambió en la ficha. Completa al menos un campo e inténtalo de nuevo."), variant: "destructive" });
    } finally { setAiBusy(false); }
  };

  const pdf = async () => {
    setPdfBusy(true);
    try {
      await flush();
      const blob = await buildFormTemplatePdf({ template, assessment: { assessment_date: latest.current.day, responses: latest.current.responses }, patientName, language: lang });
      saveFormTemplatePdf(blob, patientName, latest.current.day);
    } catch {
      toast({ title: tr(lang, "Não foi possível gerar o PDF", "Could not generate the PDF", "No se pudo generar el PDF"), variant: "destructive" });
    } finally { setPdfBusy(false); }
  };

  const ctx = useMemo(() => ({ assessmentDate: day, lang }), [day, lang]);
  const progress = useMemo(() => countAnswered(template.schema, responses, ctx), [template.schema, responses, ctx]);
  const body = useRef<HTMLDivElement>(null);
  const goTo = (sectionId: string) => body.current?.querySelector(`[data-ft-section="${sectionId}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  let lastGroup = "";
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) void close(); }}>
      <DialogContent data-form-template-dialog onOpenAutoFocus={(e) => e.preventDefault()} className="flex h-[94dvh] w-[calc(100vw-1rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="space-y-2 border-b border-border px-4 pb-3 pt-4 text-left sm:px-6">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle className="text-base">{template.document_title || template.name}</DialogTitle>
            {template.badge_label && <Badge variant="outline" className="text-[10px] font-normal">{template.badge_label}</Badge>}
          </div>
          <DialogDescription className="text-xs">{patientName} · {template.name} · {tr(lang, `${progress.answered} de ${progress.total} campos`, `${progress.answered} of ${progress.total} fields`, `${progress.answered} de ${progress.total} campos`)}</DialogDescription>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ft-day" className="text-xs text-muted-foreground">{tr(lang, "Data da avaliação", "Assessment date", "Fecha de evaluación")}</label>
            <Input id="ft-day" type="date" value={day} onChange={(e) => { if (!e.target.value) return; setDay(e.target.value); latest.current = { ...latest.current, day: e.target.value }; schedule(); }} className="h-8 w-[10.5rem]" />
          </div>
          <nav aria-label={tr(lang, "Seções", "Sections", "Secciones")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
            {template.schema.sections.map((s) => (
              <button key={s.id} type="button" onClick={() => goTo(s.id)} className="shrink-0 rounded-full border border-input bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground">{s.title}</button>
            ))}
          </nav>
        </DialogHeader>

        <div ref={body} className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-6">
          {canImport && <FormTemplateSourceBar patientId={assessment.patient_id} day={day} sourceId={sourceId} lang={lang} onImport={importFacts} />}
          {template.schema.sections.map((section) => {
            const groupHeading = section.group && section.group !== lastGroup ? section.group : null;
            lastGroup = section.group || "";
            return (
              <div key={section.id} data-ft-section={section.id} className="scroll-mt-2 space-y-3">
                {groupHeading && <p className="rounded-md bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-primary">{groupHeading}</p>}
                <h3 className="border-b border-border pb-1.5 text-sm font-semibold text-foreground">{section.title}</h3>
                <FormTemplateSectionFields section={section} responses={responses} onChange={change} ctx={ctx} lang={lang} files={files} origins={origins} />
              </div>
            );
          })}
          <FormTemplateInsightsPanel lang={lang} enabled={aiEnabled} onToggle={toggleAi} suggestions={suggestions} generatedAt={generatedAt} busy={aiBusy} stale={stale} onGenerate={generate} />
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-background px-4 py-3 sm:px-6">
          <span role="status" className="mr-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            {saveState === "saving" && <><Loader2 className="h-3.5 w-3.5 animate-spin" />{tr(lang, "Salvando…", "Saving…", "Guardando…")}</>}
            {saveState === "saved" && <><Check className="h-3.5 w-3.5 text-primary" />{tr(lang, "Salvo", "Saved", "Guardado")}</>}
            {saveState === "dirty" && tr(lang, "Alterações a salvar…", "Changes to save…", "Cambios por guardar…")}
            {saveState === "error" && <><AlertTriangle className="h-3.5 w-3.5 text-destructive" /><span className="text-destructive">{tr(lang, "Não salvou", "Not saved", "No se guardó")}</span><button type="button" className="underline" onClick={() => void flush()}>{tr(lang, "Tentar de novo", "Try again", "Reintentar")}</button></>}
          </span>
          <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={pdfBusy} onClick={pdf}>
            {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}PDF
          </Button>
          {layout && (
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setReportOpen(true)}>
              <FileText className="h-4 w-4" />{tr(lang, "Relatório", "Report", "Informe")}
            </Button>
          )}
          <Button type="button" size="sm" onClick={() => void close()}>{tr(lang, "Fechar", "Close", "Cerrar")}</Button>
        </div>
      </DialogContent>
      {layout && reportOpen && (
        <FormTemplateReportDialog
          open
          onOpenChange={setReportOpen}
          template={template}
          layout={layout}
          assessment={assessment}
          responses={responses}
          day={day}
          patientName={patientName}
          state={report}
          onStateChange={changeReport}
          flush={flush}
          aiEnabled={aiEnabled}
          lang={lang}
        />
      )}
    </Dialog>
  );
}
