import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileDown, FilePlus, ImageUp, Loader2, Lock, Settings2, Sparkles, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { countAnswered, formatDay, prefillFromPatient } from "@/lib/formTemplate";
import {
  canUseFormTemplates, createFormTemplateAssessment, deleteFormTemplateAssessment, listFormTemplateAssessments, listFormTemplates, setFormTemplateLogo,
  type FormTemplate, type FormTemplateAssessment,
} from "@/lib/formTemplateData";
import { buildFormTemplatePdf, saveFormTemplatePdf } from "@/lib/formTemplatePdf";
import { localISODate } from "@/lib/periodization";
import FormTemplateAssessmentDialog from "./FormTemplateAssessmentDialog";

type Lang = "pt" | "en" | "es";
const tr = (lang: Lang, pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);
const PREVIEW = 4;

interface PatientRow { id: string; full_name?: string | null; sex?: string | null; birth_date?: string | null }
interface Props {
  /** Identifies the open record (scope + patient), so the lookup below is cached per record. */
  patientKey: string;
  /** Finds the patient's registration inside the current care scope; only called for an account that has templates. */
  resolvePatient: () => Promise<PatientRow | null>;
  lang: Lang;
}

/**
 * Assessments filled with the signed-in user's private form templates, inside the patient record.
 * Renders nothing for an account without the feature or without templates: the database returns no row to them.
 */
export default function PatientFormTemplatesSection({ patientKey, resolvePatient, lang }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<{ template: FormTemplate; assessment: FormTemplateAssessment } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FormTemplateAssessment | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const logoTemplate = useRef<FormTemplate | null>(null);

  const access = useQuery({ queryKey: ["form-templates", "access", user?.id], queryFn: canUseFormTemplates, enabled: !!user?.id, staleTime: Infinity });
  const templates = useQuery({ queryKey: ["form-templates", "list", user?.id], queryFn: listFormTemplates, enabled: access.data === true, staleTime: 5 * 60_000 });
  const ready = access.data === true && !!templates.data?.length;
  const record = useQuery({ queryKey: ["form-templates", "patient", user?.id, patientKey], queryFn: resolvePatient, enabled: ready, staleTime: 60_000 });
  const patientId = record.data?.id || null;
  const listKey = ["form-templates", "assessments", user?.id, patientId];
  const assessments = useQuery({ queryKey: listKey, queryFn: () => listFormTemplateAssessments(patientId!), enabled: ready && !!patientId });

  if (!ready || !templates.data) return null;
  const patient: Omit<PatientRow, "id"> = record.data || {};
  const patientName = patient.full_name?.trim() || tr(lang, "Paciente", "Patient", "Paciente");
  const byId = new Map(templates.data.map((t) => [t.id, t]));
  const rows = (assessments.data || []).filter((a) => byId.has(a.template_id));
  const visible = showAll ? rows : rows.slice(0, PREVIEW);
  const refresh = () => queryClient.invalidateQueries({ queryKey: listKey });

  const start = async (template: FormTemplate) => {
    if (!patientId) return;
    setBusy(`new:${template.id}`);
    try {
      const assessment = await createFormTemplateAssessment({ templateId: template.id, patientId, assessmentDate: localISODate(), responses: prefillFromPatient(template.schema, {}, patient) });
      await refresh();
      setOpen({ template, assessment });
    } catch {
      toast({ title: tr(lang, "Não foi possível iniciar a avaliação", "Could not start the assessment", "No se pudo iniciar la evaluación"), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const pdf = async (assessment: FormTemplateAssessment) => {
    const template = byId.get(assessment.template_id);
    if (!template) return;
    setBusy(`pdf:${assessment.id}`);
    try {
      saveFormTemplatePdf(await buildFormTemplatePdf({ template, assessment, patientName, language: lang }), patientName, assessment.assessment_date);
    } catch {
      toast({ title: tr(lang, "Não foi possível gerar o PDF", "Could not generate the PDF", "No se pudo generar el PDF"), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    setBusy(`del:${deleteTarget.id}`);
    try {
      await deleteFormTemplateAssessment(deleteTarget);
      setDeleteTarget(null);
      await refresh();
    } catch {
      toast({ title: tr(lang, "Não foi possível excluir a avaliação", "Could not delete the assessment", "No se pudo eliminar la evaluación"), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const uploadLogo = async (file: File) => {
    const template = logoTemplate.current;
    if (!template || !user?.id) return;
    setBusy(`logo:${template.id}`);
    try {
      await setFormTemplateLogo(template, user.id, file);
      await queryClient.invalidateQueries({ queryKey: ["form-templates", "list", user.id] });
      toast({ title: tr(lang, "Logo do modelo atualizado", "Template logo updated", "Logo del modelo actualizado") });
    } catch {
      toast({ title: tr(lang, "Não foi possível enviar o logo", "Could not upload the logo", "No se pudo subir el logo"), variant: "destructive" });
    } finally { setBusy(null); }
  };

  const creating = !!busy?.startsWith("new:") || !patientId;
  return (
    <section id="sec-modelos-privados" aria-label={tr(lang, "Avaliações com modelo privado", "Private template assessments", "Evaluaciones con modelo privado")} className="scroll-mt-24 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Lock className="h-4 w-4 text-primary" />{tr(lang, "Avaliações com modelo privado", "Private template assessments", "Evaluaciones con modelo privado")}</h4>
        <Badge variant="outline" className="text-[10px] font-normal">{tr(lang, "Só você vê", "Only you see this", "Solo tú lo ves")}</Badge>
        <div className="ml-auto flex items-center gap-1.5">
          <input ref={logoInput} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void uploadLogo(f); }} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={tr(lang, "Ajustes dos modelos", "Template settings", "Ajustes de los modelos")}><Settings2 className="h-4 w-4" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="text-xs">{tr(lang, "Logo no PDF (PNG ou JPG)", "Logo in the PDF (PNG or JPG)", "Logo en el PDF (PNG o JPG)")}</DropdownMenuLabel>
              {templates.data.map((t) => (
                <DropdownMenuItem key={t.id} onSelect={() => { logoTemplate.current = t; window.setTimeout(() => logoInput.current?.click(), 0); }} className="gap-2 text-sm">
                  <ImageUp className="h-4 w-4" />{t.logo_path ? tr(lang, "Trocar logo:", "Replace logo:", "Cambiar logo:") : tr(lang, "Enviar logo:", "Upload logo:", "Subir logo:")} {t.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          {templates.data.length === 1 ? (
            <Button type="button" size="sm" className="h-8 gap-1.5" disabled={creating} onClick={() => start(templates.data[0])}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus className="h-4 w-4" />}{tr(lang, "Nova avaliação", "New assessment", "Nueva evaluación")}
            </Button>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" size="sm" className="h-8 gap-1.5" disabled={creating}>{creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus className="h-4 w-4" />}{tr(lang, "Nova avaliação", "New assessment", "Nueva evaluación")}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="text-xs">{tr(lang, "Modelo", "Template", "Modelo")}</DropdownMenuLabel>
                {templates.data.map((t) => <DropdownMenuItem key={t.id} onSelect={() => start(t)} className="text-sm">{t.name}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="pt-2 text-xs text-muted-foreground">{record.isLoading || assessments.isLoading ? tr(lang, "Carregando…", "Loading…", "Cargando…") : !patientId ? tr(lang, "Este paciente ainda não tem cadastro. Complete o cadastro dele para usar um modelo privado.", "This patient has no registration yet. Complete it to use a private template.", "Este paciente aún no tiene registro. Complétalo para usar un modelo privado.") : tr(lang, "Nenhuma avaliação com modelo privado para este paciente.", "No private template assessment for this patient.", "Ninguna evaluación con modelo privado para este paciente.")}</p>
      ) : (
        <ul className={`mt-2 space-y-1.5 ${showAll ? "max-h-72 overflow-y-auto pr-1" : ""}`}>
          {visible.map((a) => {
            const template = byId.get(a.template_id)!;
            const progress = countAnswered(template.schema, a.responses || {}, { assessmentDate: a.assessment_date, lang });
            return (
              <li key={a.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-background px-2.5 py-2">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen({ template, assessment: a })}>
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                    {formatDay(a.assessment_date, lang)}
                    {template.badge_label && <Badge variant="secondary" className="text-[10px] font-normal">{template.badge_label}</Badge>}
                    {a.ai_enabled && <Sparkles className="h-3.5 w-3.5 text-primary" aria-label={tr(lang, "IA ligada nesta avaliação", "AI on for this assessment", "IA activada en esta evaluación")} />}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{template.name} · {tr(lang, `${progress.answered} de ${progress.total} campos`, `${progress.answered} of ${progress.total} fields`, `${progress.answered} de ${progress.total} campos`)}</span>
                </button>
                <Button type="button" variant="outline" size="sm" className="h-8" onClick={() => setOpen({ template, assessment: a })}>{tr(lang, "Abrir", "Open", "Abrir")}</Button>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" disabled={busy === `pdf:${a.id}`} aria-label={tr(lang, "Baixar PDF", "Download PDF", "Descargar PDF")} onClick={() => pdf(a)}>
                  {busy === `pdf:${a.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" aria-label={tr(lang, "Excluir avaliação", "Delete assessment", "Eliminar evaluación")} onClick={() => setDeleteTarget(a)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > PREVIEW && (
        <button type="button" className="mt-2 text-xs text-primary underline-offset-2 hover:underline" onClick={() => setShowAll((v) => !v)}>
          {showAll ? tr(lang, "Mostrar menos", "Show less", "Mostrar menos") : tr(lang, `Ver todas (${rows.length})`, `See all (${rows.length})`, `Ver todas (${rows.length})`)}
        </button>
      )}

      {open && (
        <FormTemplateAssessmentDialog
          key={open.assessment.id}
          open
          onOpenChange={(next) => { if (!next) setOpen(null); }}
          template={open.template}
          assessment={open.assessment}
          patientName={patientName}
          lang={lang}
          onChanged={refresh}
        />
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(next) => { if (!next) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tr(lang, "Excluir esta avaliação?", "Delete this assessment?", "¿Eliminar esta evaluación?")}</AlertDialogTitle>
            <AlertDialogDescription>{tr(lang, `A avaliação de ${formatDay(deleteTarget?.assessment_date, lang)} e os anexos dela serão removidos em definitivo.`, `The assessment from ${formatDay(deleteTarget?.assessment_date, lang)} and its attachments will be permanently removed.`, `La evaluación del ${formatDay(deleteTarget?.assessment_date, lang)} y sus adjuntos se eliminarán de forma definitiva.`)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr(lang, "Cancelar", "Cancel", "Cancelar")}</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void remove(); }} disabled={!!busy?.startsWith("del:")}>{tr(lang, "Excluir", "Delete", "Eliminar")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
