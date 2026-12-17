import { useEffect, useMemo, useState } from "react";
import { Info, Loader2, Pencil, PersonStanding } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import SeniorExamSection from "@/components/dashboard/senior/SeniorExamSection";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ageOnDate, gripFromStrengthRows, isPendingSeniorPreAssessment, readSeniorExam, readSeniorRecord, resolveReferences, seniorWithExam,
  type SeniorExam, type SeniorReferenceOverrides,
} from "@/lib/seniorModule";
import { loadSeniorOverrides } from "@/lib/seniorReferenceData";
import { recordSex, seniorView } from "@/lib/seniorPresentation";
import { hasSeniorModule, lastSeniorReport, latestSeniorAssessment, previousSeniorAssessment, recordReferences } from "@/lib/seniorSynthesis";
import { EXAM, RECORD, RECORD_EDIT, tri, type SeniorLang } from "@/constants/seniorModuleTexts";
import { cn } from "@/lib/utils";

interface Props {
  /** Avaliações do paciente em ordem cronológica. */
  assessments: any[];
  /** Avaliação antiga em inspeção; sem ela, vale a mais recente com dados do módulo. */
  viewed?: any | null;
  patientSex?: string | null;
  clinicId?: string | null;
  professionalId?: string | null;
  demo?: boolean;
  /** Equipe clínica com permissão de escrita: ajusta as medidas direto no prontuário. */
  canEdit?: boolean;
}

const fill = (text: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, String(value)), text);

/**
 * Funcionalidade e quedas (60+), acima dos blocos de dor e sem substituí-los.
 * Altura previsível: 5 medidas e a síntese por domínio; o detalhe abre sob demanda.
 * Só o profissional vê; sinal de atenção com ícone neutro, sem vermelho.
 */
export default function SeniorFunctionPanel({ assessments, viewed, patientSex, clinicId, professionalId, demo, canEdit }: Props) {
  const { toast } = useToast();
  const { language } = useLanguage();
  const lang = (["pt", "en", "es"].includes(language) ? language : "pt") as SeniorLang;
  const [live, setLive] = useState<SeniorReferenceOverrides | null>(null);
  const [refsFailed, setRefsFailed] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [draft, setDraft] = useState<SeniorExam>({});
  const [saving, setSaving] = useState(false);
  // A avaliação é atualizada no próprio objeto do prontuário; a versão refaz a leitura do quadro.
  const [version, setVersion] = useState(0);

  const source = useMemo(
    () => (viewed ? (hasSeniorModule(viewed.anamnesis_data) ? viewed : null) : latestSeniorAssessment(assessments)),
    [assessments, viewed],
  );
  const previous = useMemo(() => previousSeniorAssessment(assessments, source), [assessments, source]);
  const priorReport = useMemo(() => lastSeniorReport(assessments, source), [assessments, source]);

  useEffect(() => {
    if (!source || demo) return;
    let cancelled = false;
    loadSeniorOverrides({ clinicId, professionalId })
      .then((o) => { if (!cancelled) { setLive(o); setRefsFailed(false); } })
      .catch(() => { if (!cancelled) setRefsFailed(true); });
    return () => { cancelled = true; };
  }, [source?.id, clinicId, professionalId, demo]);

  const view = useMemo(() => {
    if (!source) return null;
    const anamnesis = source.anamnesis_data;
    return seniorView(anamnesis, {
      lang,
      refs: recordReferences(anamnesis, live),
      sex: recordSex(anamnesis, patientSex),
      previousAnamnesis: previous?.anamnesis_data,
      priorReport,
      shortDates: true,
    });
  }, [source, previous, priorReport, live, lang, patientSex, version]);

  if (!source || !view) return null;
  const locale = lang === "pt" ? "pt-BR" : lang;
  const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString(locale) : "");
  const pending = isPendingSeniorPreAssessment(source);
  const attentionDomains = view.domains.filter((d) => d.hasSignals);
  const anamnesis = source.anamnesis_data || {};
  const editable = !!canEdit && !demo && !pending;
  const editRefs = resolveReferences(live || anamnesis?.senior?.refOverrides || {});
  const openEdit = () => { setDraft(readSeniorExam(anamnesis)); setEditOpen(true); };
  const saveEdit = async () => {
    setSaving(true);
    try {
      // Relê a avaliação antes de gravar: outro card pode ter salvo algo nela nesse meio-tempo.
      const { data: fresh, error: readError } = await supabase.from("assessments").select("anamnesis_data").eq("id", source.id).single();
      if (readError || !fresh) throw readError || new Error("not found");
      const current = (fresh.anamnesis_data && typeof fresh.anamnesis_data === "object" ? fresh.anamnesis_data : {}) as Record<string, any>;
      const next = {
        ...current,
        senior: seniorWithExam(current.senior, draft, { refs: editRefs, refsFailed, sex: recordSex(current, patientSex) || null, correction: true }),
      };
      const { error } = await supabase.from("assessments")
        .update({ anamnesis_data: next as any, needs_reimpression: true }).eq("id", source.id).select("id").single();
      if (error) throw error;
      source.anamnesis_data = next;
      source.needs_reimpression = true;
      setVersion((v) => v + 1);
      setEditOpen(false);
      toast({ title: tri(RECORD_EDIT.saved, lang) });
    } catch (err) {
      console.error("Senior measures save error:", err);
      toast({ title: tri(RECORD_EDIT.error, lang), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card data-testid="senior-function-panel">
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <PersonStanding className="h-4 w-4 text-primary" aria-hidden="true" />
          {tri(RECORD.panelTitle, lang)}
          <Badge variant="outline" className="text-[10px]">{tri(RECORD.tag, lang)}</Badge>
          <span className="text-xs font-normal text-muted-foreground">
            {fill(tri(pending ? RECORD.fromLink : RECORD.fromExam, lang), { d: day(source.created_at) })}
          </span>
          {editable && (
            <Button type="button" variant="ghost" size="sm" data-testid="senior-edit-measures" className="ml-auto h-7 gap-1 px-2 text-xs font-normal" onClick={openEdit}>
              <Pencil className="h-3 w-3" aria-hidden="true" />
              {tri(RECORD_EDIT.button, lang)}
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {view.hasMeasures ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {view.measures.map((m) => (
              <div key={m.id} data-testid={`senior-measure-${m.id}`} className={cn("min-w-0 rounded-xl border p-2.5", m.attention ? "border-primary/40 bg-primary/5" : "border-border")}>
                <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  {m.attention && <Info className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />}
                  <span className={m.id === "balance" ? "min-w-0 break-words" : "truncate"}>{m.label}</span>
                </p>
                <p className={cn("text-sm font-semibold leading-tight", m.measured ? "text-foreground" : "text-muted-foreground font-normal")}>{m.value}</p>
                {m.detail && <p className="text-[11px] text-foreground">{m.detail}</p>}
                {m.reference && m.measured && <p className="text-[11px] text-muted-foreground">{fill(tri(RECORD.reference, lang), { r: m.reference })}</p>}
                {m.note && <p className="text-[11px] text-muted-foreground">{m.note}</p>}
                {m.before && (
                  <p className="text-[11px] text-muted-foreground">
                    {fill(tri(RECORD.previous, lang), { v: m.before, d: day(previous?.created_at) })}
                    {m.change && <span className="block font-medium text-foreground">{m.change}</span>}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{tri(RECORD.noMeasures, lang)}</p>
        )}

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-foreground">{tri(RECORD.synthesis, lang)}</p>
            {attentionDomains.length > 0 && (
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setDetailsOpen(true)}>
                {tri(RECORD.details, lang)}
              </Button>
            )}
          </div>
          <ul className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {view.domains.map((d) => (
              <li key={d.domain} data-testid={`senior-domain-${d.domain}`} className="flex flex-wrap items-baseline justify-between gap-x-2 border-b border-border/60 py-1 text-xs">
                <span className="min-w-0 truncate text-foreground">{d.label}</span>
                <span className={cn("ml-auto text-right", d.status === "attention" ? "font-medium text-primary" : d.hasSignals ? "text-foreground" : "text-muted-foreground")}>{d.statusText}</span>
              </li>
            ))}
          </ul>
          {refsFailed && <p className="text-[11px] text-muted-foreground">{tri(EXAM.refsLoadError, lang)}</p>}
        </div>
      </CardContent>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{tri(RECORD.synthesis, lang)}</DialogTitle>
            <DialogDescription>{tri(RECORD.detailsDesc, lang)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {view.domains.map((d) => (
              <div key={d.domain}>
                <p className="text-sm font-semibold text-foreground">{d.label}</p>
                {d.details.length ? (
                  <ul className="mt-1 space-y-1">
                    {d.details.map((text) => (
                      <li key={text} className="flex items-start gap-1.5 text-sm text-foreground">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span>{text}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{d.statusText}</p>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {editable && (
        <Dialog open={editOpen} onOpenChange={(o) => { if (!saving) setEditOpen(o); }}>
          <DialogContent data-testid="senior-edit-dialog" className="max-h-[90vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{tri(RECORD_EDIT.title, lang)}</DialogTitle>
              <DialogDescription>{fill(tri(RECORD_EDIT.desc, lang), { d: day(source.created_at) })}</DialogDescription>
            </DialogHeader>
            {editOpen && (
              <SeniorExamSection
                value={draft}
                onChange={setDraft}
                answers={(readSeniorRecord(anamnesis.patientSnapshot) || readSeniorRecord(anamnesis))?.answers}
                refs={editRefs}
                refsFailed={refsFailed}
                sex={recordSex(anamnesis, patientSex)}
                age={ageOnDate(anamnesis.birthDate, new Date(source.created_at || Date.now()))}
                gripKgf={gripFromStrengthRows(anamnesis.strengthTable)}
                startOpen
                disabled={saving}
                previous={previous ? { anamnesis: previous.anamnesis_data, date: previous.created_at } : null}
                patientName={source.patient_name || ""}
              />
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setEditOpen(false)}>{tri(RECORD_EDIT.cancel, lang)}</Button>
              <Button type="button" data-testid="senior-edit-save" disabled={saving} onClick={saveEdit} className="gap-1.5">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {tri(RECORD_EDIT.save, lang)}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
