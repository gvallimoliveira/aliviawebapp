// Specialty (cardio / geri / psychosocial) questionnaires suggestion panel —
// used inside the manual assessment flow. Lets the therapist pick which
// AI-suggested questionnaires to apply now (inline) or schedule for later
// (pending row + optional patient link). Psychosocial instruments (FABQ) are
// not tied to a body region, so they can also be applied manually at any time.

import { pickPsychosocialOffer } from "@/lib/psychosocialOffer";
import { isPreventiveAssessment } from "@/lib/assessmentPurpose";
import { manualQuestionnaireSelection } from "@/lib/manualQuestionnaireSelection";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from "react";
import { Loader2, Lightbulb, Sparkles, Clock, ChevronDown, ChevronUp, Link as LinkIcon, Check, Heart, Footprints, Brain, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  SPECIALTY_QUESTIONNAIRES,
  PSYCHOSOCIAL_QUESTIONNAIRES,
  getSpecialtyQuestionnaire,
  scoreSpecialtyQuestionnaire,
  type SpecialtyDomain,
  type SpecQScoreResult,
} from "@/data/specialtyQuestionnaires";
import { ACL_RSI_ID, aclRelevance } from "@/lib/aclContext";
import SpecialtyScaleInput from "@/components/assessment/SpecialtyScaleInput";

export const specialtyDomainIcon = (domain: SpecialtyDomain) =>
  domain === "cardio" ? Heart : domain === "psychosocial" ? Brain : Footprints;

export const specialtyDomainColor = (domain: SpecialtyDomain) =>
  domain === "cardio" ? "text-rose-500" : domain === "psychosocial" ? "text-violet-500" : domain === "spine" ? "text-primary" : "text-amber-600";


export interface SpecialtyAppliedResult {
  questionnaireId: string;
  questionnaireName: string;
  domain: SpecialtyDomain;
  answers: Record<string, number>;
  score: SpecQScoreResult;
}

interface Suggestion {
  id: string;
  domain: SpecialtyDomain;
  name: string;
  reason: string;
  avgMinutes: number;
}

interface ScheduledItem {
  questionnaireId: string;
  domain: SpecialtyDomain;
  suggestedReason: string;
  share_token?: string;
  shortLink?: string;
}

export interface SpecialtyPanelHandle {
  /** Returns the questionnaires the user opted to schedule for later, so the
   *  parent can insert pending_questionnaires rows once the assessment id is known. */
  getScheduled: () => ScheduledItem[];
  /** Convenience: returns currently applied (inline) results. */
  getApplied: () => SpecialtyAppliedResult[];
}

interface Props {
  anamnesisData: any;
  professionalId: string;
  clinicId?: string | null;
  patientName: string;
  patientEmail?: string;
  /** Existing assessment id when editing — enables creating pending rows immediately. */
  assessmentId?: string | null;
  /** Called whenever an inline questionnaire is completed. */
  onApplied: (results: SpecialtyAppliedResult[]) => void;
  initialApplied?: SpecialtyAppliedResult[];
}

const SpecialtyQuestionnairesPanel = forwardRef<SpecialtyPanelHandle, Props>(
  ({ anamnesisData, professionalId, clinicId, patientName, patientEmail, assessmentId, onApplied, initialApplied }, ref) => {
    const { language } = useLanguage();
    const { toast } = useToast();
    const isPt = language === "pt";
    const preventive = isPreventiveAssessment(anamnesisData);

    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [applied, setApplied] = useState<SpecialtyAppliedResult[]>(initialApplied || []);
    const [scheduled, setScheduled] = useState<ScheduledItem[]>([]);
    const [openId, setOpenId] = useState<string | null>(null);
    const [draftAnswers, setDraftAnswers] = useState<Record<string, number>>({});
    const [copied, setCopied] = useState<string | null>(null);
    const [requestedId, setRequestedId] = useState<string | null>(null);
    const [aclRevealed, setAclRevealed] = useState(false);

    useImperativeHandle(ref, () => ({
      getScheduled: () => scheduled,
      getApplied: () => applied,
    }), [scheduled, applied]);

    // Notify parent on changes
    useEffect(() => { onApplied(applied); }, [applied, onApplied]);

    const loadSuggestions = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase.functions.invoke("suggest-specialty-questionnaires", {
          body: { anamnesisData },
        });
        if (error) throw error;
        const list = Array.isArray(data?.suggestions) ? data.suggestions : [];
        setSuggestions(list);
        setLoaded(true);
      } catch (err) {
        console.error("specialty suggest error:", err);
        setSuggestions([]);
        setLoaded(true);
      } finally {
        setLoading(false);
      }
    };

    const isApplied = (id: string) => applied.some((a) => a.questionnaireId === id);
    const isScheduled = (id: string) => scheduled.some((s) => s.questionnaireId === id);

    const openQuestionnaire = (id: string) => {
      const q = getSpecialtyQuestionnaire(id);
      if (!q) return;
      // Pre-fill min values
      const init: Record<string, number> = {};
      q.items.forEach((it) => {
        // Anchored scales are never pre-filled: an untouched item is not an answer.
        if (it.scale) return;
        if (it.type === "choice" && it.options?.length) init[it.id] = it.options[0].value;
        if (it.type === "number") init[it.id] = it.min ?? 0;
      });
      setDraftAnswers(init);
      setOpenId(id);
    };

    const saveInline = () => {
      if (!openId) return;
      const q = getSpecialtyQuestionnaire(openId);
      if (!q) return;
      if (q.items.some((it) => it.scale && draftAnswers[it.id] === undefined)) {
        toast({ title: isPt ? "Responda todas as perguntas" : language === "es" ? "Responda todas las preguntas" : "Please answer all questions", variant: "destructive" });
        return;
      }
      const score = scoreSpecialtyQuestionnaire(openId, draftAnswers);
      if (!score) return;
      const result: SpecialtyAppliedResult = {
        questionnaireId: openId,
        questionnaireName: q.name,
        domain: q.domain,
        answers: draftAnswers,
        score,
      };
      setApplied((prev) => [...prev.filter((p) => p.questionnaireId !== openId), result]);
      setScheduled((prev) => prev.filter((s) => s.questionnaireId !== openId));
      setOpenId(null);
      toast({ title: isPt ? `${q.name} aplicado` : `${q.name} applied`, description: isPt ? score.interpretation_pt : score.interpretation_en });
    };

    const scheduleForLater = async (s: Suggestion) => {
      // If we already have an assessment id, persist immediately and copy link
      if (assessmentId) {
        try {
          const insertRow: any = {
            assessment_id: assessmentId,
            professional_id: clinicId ? null : professionalId,
            clinic_id: clinicId || null,
            questionnaire_id: s.id,
            domain: s.domain,
            suggested_reason: s.reason,
            status: "pending",
          };
          const { data, error } = await supabase
            .from("pending_questionnaires" as any)
            .insert(insertRow)
            .select("id, share_token")
            .single();
          if (error) throw error;
          const token = (data as any)?.share_token as string;
          const link = `${window.location.origin}/q/${token}`;
          setScheduled((prev) => [...prev.filter((x) => x.questionnaireId !== s.id), {
            questionnaireId: s.id, domain: s.domain, suggestedReason: s.reason, share_token: token, shortLink: link,
          }]);
          toast({ title: isPt ? "Agendado para depois" : "Scheduled for later" });
        } catch (err: any) {
          console.error("schedule pending error:", err);
          toast({ title: isPt ? "Não foi possível agendar" : "Could not schedule", description: err?.message, variant: "destructive" });
        }
      } else {
        // No assessment yet — keep in memory; parent will persist on save
        setScheduled((prev) => [...prev.filter((x) => x.questionnaireId !== s.id), {
          questionnaireId: s.id, domain: s.domain, suggestedReason: s.reason,
        }]);
        toast({
          title: isPt ? "Marcado para agendar" : "Marked to schedule",
          description: isPt ? "Será salvo ao finalizar a avaliação." : "Will be saved when the assessment is finalized.",
        });
      }
    };

    const undoSchedule = async (id: string) => {
      const entry = scheduled.find((s) => s.questionnaireId === id);
      if (entry?.share_token) {
        try {
          await supabase.from("pending_questionnaires" as any)
            .delete()
            .eq("share_token", entry.share_token);
        } catch (err) {
          console.warn("undo schedule failed:", err);
        }
      }
      setScheduled((prev) => prev.filter((s) => s.questionnaireId !== id));
    };

    const copyLink = (link: string, id: string) => {
      navigator.clipboard.writeText(link).then(() => {
        setCopied(id);
        toast({ title: isPt ? "Link copiado" : "Link copied" });
        setTimeout(() => setCopied(null), 1500);
      });
    };

    const openQ = useMemo(() => (openId ? getSpecialtyQuestionnaire(openId) : null), [openId]);
    const preventiveManual: Suggestion[] = preventive ? manualQuestionnaireSelection(SPECIALTY_QUESTIONNAIRES, requestedId, applied.map(q => q.questionnaireId)).map(q => ({ id: q.id, domain: q.domain, name: q.name, reason: language === "pt" ? "Indicação do profissional — confirme pertinência à condição e ao objetivo antes de aplicar." : language === "es" ? "Selección profesional — confirma pertinencia para la condición y el objetivo." : "Professional selection — confirm relevance to the condition and goal.", avgMinutes: q.avgMinutes })) : [];
    const visibleSuggestions = preventive ? [] : suggestions.filter((s) => !isApplied(s.id));

    // Psychosocial instruments (yellow flags) are profile-based, not region-based:
    // always offer one manually, even when the AI didn't flag anything — never
    // two overlapping versions, nor a second one beside a suggested/applied one.
    const manualPsychosocial: Suggestion[] = pickPsychosocialOffer(
      PSYCHOSOCIAL_QUESTIONNAIRES,
      applied.map((a) => a.questionnaireId),
      suggestions.map((s) => s.id),
    )
      .map((q) => ({
        id: q.id,
        domain: q.domain,
        name: q.name,
        reason: isPt
          ? "Opcional — crenças de medo-evitação / catastrofização (yellow flags)."
          : "Optional — fear-avoidance beliefs / catastrophising (yellow flags).",
        avgMinutes: q.avgMinutes,
      }));

    // ACL-RSI: optional complement for ACL rehabilitation. It measures readiness
    // to return to sport, so it is applied alongside the knee instrument.
    const aclRel = preventive ? null : aclRelevance([{ anamnesis_data: anamnesisData }]);
    const aclDef = getSpecialtyQuestionnaire(ACL_RSI_ID);
    const aclCard: Suggestion | null = aclDef && aclRel && !isApplied(ACL_RSI_ID)
      ? {
          id: aclDef.id,
          domain: aclDef.domain,
          name: aclDef.name,
          reason: isPt
            ? "Opcional na reabilitação do LCA: confiança e receio para voltar ao esporte. Soma-se ao questionário de função do joelho, sem substituí-lo."
            : language === "es"
            ? "Opcional en la rehabilitación del LCA: confianza y temor para volver al deporte. Se suma al cuestionario de función de la rodilla, sin sustituirlo."
            : "Optional in ACL rehabilitation: confidence and fear about returning to sport. Added to the knee function questionnaire, never replacing it.",
          avgMinutes: aclDef.avgMinutes,
        }
      : null;
    const aclVisible = !!aclCard && (aclRel === "acl" || aclRevealed || isScheduled(ACL_RSI_ID));

    const renderCard = (s: Suggestion) => {
      const sched = scheduled.find((x) => x.questionnaireId === s.id);
      const expanded = openId === s.id;
      const Icon = specialtyDomainIcon(s.domain);
      return (
        <div key={s.id} className="rounded-md border bg-background p-2 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Icon className={`h-3.5 w-3.5 shrink-0 ${specialtyDomainColor(s.domain)}`} />
                <span className="text-xs font-semibold text-foreground truncate">{s.name}</span>
                <Badge variant="outline" className="text-[9px] py-0 px-1.5">
                  ~{s.avgMinutes} min
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{s.reason}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {!sched && (
              <Button type="button" size="sm" variant="default" className="h-7 px-2 text-[11px] gap-1" onClick={() => (expanded ? setOpenId(null) : openQuestionnaire(s.id))}>
                {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                {isPt ? "Aplicar agora" : "Apply now"}
              </Button>
            )}
            {!sched ? (
              <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" onClick={() => scheduleForLater(s)}>
                <Clock className="h-3 w-3" />
                {isPt ? "Aplicar depois" : "Apply later"}
              </Button>
            ) : (
              <>
                <Badge variant="secondary" className="text-[10px] gap-1"><Clock className="h-3 w-3" />{isPt ? "Agendado" : "Scheduled"}</Badge>
                {sched.shortLink && (
                  <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[11px] gap-1" onClick={() => copyLink(sched.shortLink!, s.id)}>
                    {copied === s.id ? <Check className="h-3 w-3 text-emerald-600" /> : <LinkIcon className="h-3 w-3" />}
                    {isPt ? "Copiar link" : "Copy link"}
                  </Button>
                )}
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px] gap-1 text-muted-foreground" onClick={() => undoSchedule(s.id)}>
                  <X className="h-3 w-3" /> {isPt ? "Cancelar" : "Cancel"}
                </Button>
              </>
            )}
          </div>

          {expanded && openQ && openQ.id === s.id && (
            <div className="mt-2 rounded-md border bg-muted/30 p-2 space-y-2">
              <p className="text-[11px] font-medium text-foreground">{isPt ? openQ.fullName_pt : openQ.fullName_en}</p>
              <p className="text-[10px] text-muted-foreground italic">{isPt ? openQ.description_pt : openQ.description_en}</p>
              <div className="space-y-2 pt-1">
                {openQ.items.map((it) => (
                  <div key={it.id} className="space-y-1">
                    <Label className="text-[11px] leading-snug block">{isPt ? it.text_pt : it.text_en}</Label>
                    {it.scale && (
                      <SpecialtyScaleInput item={it} value={draftAnswers[it.id]} onChange={(v) => setDraftAnswers((d) => ({ ...d, [it.id]: v }))} isPt={isPt} compact />
                    )}
                    {it.type === "choice" && it.options && !it.scale && (
                      <div className="grid grid-cols-1 gap-1">
                        {it.options.map((op) => (
                          <label key={op.value} className="flex items-center gap-2 text-[11px] cursor-pointer rounded px-1.5 py-0.5 hover:bg-background">
                            <input
                              type="radio"
                              name={`${openQ.id}-${it.id}`}
                              checked={draftAnswers[it.id] === op.value}
                              onChange={() => setDraftAnswers((d) => ({ ...d, [it.id]: op.value }))}
                            />
                            <span>{isPt ? op.label_pt : op.label_en}</span>
                          </label>
                        ))}
                      </div>
                    )}
                    {it.type === "number" && (
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={draftAnswers[it.id] ?? 0}
                          min={it.min}
                          max={it.max}
                          onChange={(e) => setDraftAnswers((d) => ({ ...d, [it.id]: Number(e.target.value) || 0 }))}
                          className="h-8 text-xs w-24"
                        />
                        <span className="text-[11px] text-muted-foreground">{isPt ? it.unit_pt : it.unit_en}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setOpenId(null)}>
                  {isPt ? "Fechar" : "Close"}
                </Button>
                <Button type="button" size="sm" className="h-7 px-2 text-[11px]" onClick={saveInline}>
                  {isPt ? "Salvar resposta" : "Save answer"}
                </Button>
              </div>
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Lightbulb className="h-3.5 w-3.5 text-primary" />
            {preventive ? (isPt ? "Questionários complementares · indicação individual" : language === "es" ? "Cuestionarios complementarios · indicación individual" : "Complementary questionnaires · individual indication") : isPt ? "Questionários complementares (Cardio / Geriátrico / Psicossocial)" : "Complementary questionnaires (Cardio / Geri / Psychosocial)"}
          </div>
          {!preventive && <Button
            type="button"
            onClick={loadSuggestions}
            disabled={loading || !anamnesisData}
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs gap-1"
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            {loaded ? (isPt ? "Atualizar" : "Refresh") : (isPt ? "Sugerir com IA" : "Suggest with AI")}
          </Button>}
        </div>

        {!preventive && !loaded && (
          <p className="text-[11px] text-muted-foreground leading-snug">
            {isPt
              ? "A IA analisa a anamnese e sugere instrumentos validados de fisioterapia cardiorrespiratória, geriátrica ou psicossocial (medo-evitação) quando aplicável. Você escolhe quais aplicar agora ou enviar ao paciente para responder depois."
              : "AI analyses the anamnesis and proposes validated cardiorespiratory, geriatric or psychosocial (fear-avoidance) instruments when applicable. You pick which to apply now or send to the patient for later."}
          </p>
        )}

        {loaded && visibleSuggestions.length === 0 && applied.length === 0 && scheduled.length === 0 && (
          <p className="text-[11px] text-muted-foreground italic">
            {isPt
              ? "Nenhuma sugestão especializada para esta anamnese. Você pode prosseguir normalmente."
              : "No specialty suggestions for this anamnesis. You can proceed normally."}
          </p>
        )}

        {visibleSuggestions.length > 0 && (
          <div className="space-y-2">
            {visibleSuggestions.map(renderCard)}
          </div>
        )}

        {preventive && <div className="space-y-2">
          <p className="text-xs text-muted-foreground">{isPt ? "A ausência de dor não indica uma lista de questionários. Nenhum instrumento complementar é sugerido automaticamente. Use apenas quando houver indicação específica; escalas de dor ou medo relacionado à dor não equivalem à prontidão psicológica para LCA. Remover itens do KOOS não preserva automaticamente sua validação." : language === "es" ? "La ausencia de dolor no indica una lista de cuestionarios. Ningún instrumento complementario se recomienda automáticamente. Confirma la indicación específica; miedo al dolor no equivale a preparación psicológica para LCA. Quitar ítems de KOOS no conserva automáticamente su validación." : "No pain does not justify a questionnaire list. No complementary instrument is automatically recommended. Confirm the specific indication; pain-related fear is not ACL psychological readiness. Removing KOOS items does not automatically preserve validation."}</p>
          <Label htmlFor="manual-questionnaire">{isPt ? "Escolha profissional (opcional)" : language === "es" ? "Selección profesional (opcional)" : "Professional choice (optional)"}</Label>
          <Select value={requestedId ?? "none"} onValueChange={id => { setRequestedId(id === "none" ? null : id); setOpenId(null); }}><SelectTrigger id="manual-questionnaire"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">{isPt ? "Nenhum instrumento selecionado" : language === "es" ? "Ningún instrumento seleccionado" : "No instrument selected"}</SelectItem>{SPECIALTY_QUESTIONNAIRES.filter(q => !isApplied(q.id)).map(q => <SelectItem key={q.id} value={q.id}>{q.name}</SelectItem>)}</SelectContent></Select>
          {preventiveManual.map(renderCard)}
        </div>}

        {!preventive && manualPsychosocial.length > 0 && (
          <div className="space-y-2 pt-1 border-t border-border/50">
            <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
              <Brain className="h-3.5 w-3.5 text-violet-500" />
              {isPt ? "Perfil psicossocial (yellow flags) — opcional" : "Psychosocial profile (yellow flags) — optional"}
            </p>
            <p className="text-[10px] text-muted-foreground leading-snug -mt-1">
              {isPt
                ? "Não depende da região corporal. Indicado em dor persistente, recidivas, mecanismo nociplástico ou quando o paciente evita movimento por medo."
                : "Not region-dependent. Useful in persistent or recurrent pain, nociplastic mechanism, or when the patient avoids movement out of fear."}
            </p>
            {manualPsychosocial.map(renderCard)}
          </div>
        )}

        {aclCard && (
          <div className="space-y-2 pt-1 border-t border-border/50">
            {aclVisible ? (
              <>
                <p className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                  <Brain className="h-3.5 w-3.5 text-violet-500" />
                  {isPt ? "Retorno ao esporte após LCA — opcional" : language === "es" ? "Vuelta al deporte tras LCA — opcional" : "Return to sport after ACL — optional"}
                </p>
                {renderCard(aclCard)}
              </>
            ) : (
              <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[11px] gap-1 text-muted-foreground" onClick={() => setAclRevealed(true)}>
                <Brain className="h-3.5 w-3.5 text-violet-500" />
                {isPt ? "Reabilitação de LCA? Incluir ACL-RSI" : language === "es" ? "¿Rehabilitación de LCA? Incluir ACL-RSI" : "ACL rehabilitation? Add ACL-RSI"}
              </Button>
            )}
          </div>
        )}

        {applied.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/50">
            <p className="text-[11px] font-semibold text-foreground">{isPt ? "Aplicados nesta sessão:" : "Applied this session:"}</p>
            {applied.map((a) => (
              <div key={a.questionnaireId} className="flex items-center justify-between gap-2 rounded bg-emerald-500/10 px-2 py-1">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-foreground">{a.questionnaireName}</p>
                  <p className="text-[10px] text-muted-foreground">{isPt ? a.score.interpretation_pt : a.score.interpretation_en} ({a.score.total}/{a.score.max})</p>
                  {a.score.subscores && a.score.subscores.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-0.5">
                      {a.score.subscores.map((sub) => (
                        <Badge
                          key={sub.id}
                          variant={sub.high ? "destructive" : "outline"}
                          className="text-[9px] py-0 px-1.5"
                        >
                          {(isPt ? sub.label_pt : sub.label_en)}: {sub.total}/{sub.max}
                          {sub.cutoff != null ? ` (${isPt ? "corte" : "cut-off"} ${sub.cutoff})` : ""}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <Button type="button" size="sm" variant="ghost" className="h-6 px-1.5 text-[10px]" onClick={() => setApplied((p) => p.filter((x) => x.questionnaireId !== a.questionnaireId))}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  },
);

SpecialtyQuestionnairesPanel.displayName = "SpecialtyQuestionnairesPanel";

export default SpecialtyQuestionnairesPanel;

