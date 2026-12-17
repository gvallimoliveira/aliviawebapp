import { belongsToPatient, normalizePersonName } from "@/lib/patientIdentity";
import { useEffect, useState } from "react";
import { Mic, Loader2, Copy, ChevronDown, ChevronUp, AlertCircle, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";

interface VoiceNote {
  id: string;
  status: string;
  transcript: string | null;
  summary: any;
  error: string | null;
  duration_seconds: number | null;
  created_at: string;
  updated_at?: string | null;
  assessment_id?: string | null;
}


interface Props {
  assessmentId?: string | null;
  assessmentIds?: string[];
  patientId?: string | null;
  /** Quando informados, também traz gravações ainda NÃO vinculadas a nenhuma avaliação. */
  professionalId?: string | null;
  patientName?: string | null;
  /** Nomes que o cadastro e as avaliações ligadas já usaram (patientIdentity.ts). */
  patientNames?: string[];
}

export default function VoiceNoteCard({ assessmentId, assessmentIds, patientId, professionalId, patientName, patientNames }: Props) {
  const { language } = useLanguage();
  const { toast } = useToast();
  const isPt = language === "pt";
  const [notes, setNotes] = useState<VoiceNote[]>([]);
  const [expandedTranscript, setExpandedTranscript] = useState<Record<string, boolean>>({});

  const idsKey = (assessmentIds || []).join(",");
  const trimmedName = (patientName || "").trim();
  const namesKey = (patientNames || []).join("|");

  useEffect(() => {
    const ids = assessmentIds && assessmentIds.length > 0
      ? assessmentIds
      : assessmentId ? [assessmentId] : [];
    const canFetchUnlinked = !!professionalId && !!trimmedName;
    if (ids.length === 0 && !patientId && !canFetchUnlinked) return;
    let cancelled = false;

    const load = async () => {
      const collected: VoiceNote[] = [];

      if (ids.length > 0 || patientId) {
        let q = supabase.from("assessment_voice_notes").select("*").order("created_at", { ascending: false });
        if (ids.length > 0) q = q.in("assessment_id", ids);
        else if (patientId) q = q.eq("patient_id", patientId);
        const { data } = await q;
        if (data) collected.push(...(data as VoiceNote[]));
      }

      // Gravações feitas durante uma avaliação manual ainda não finalizada:
      // ficam sem assessment_id e são resgatadas pelo nome do paciente.
      if (canFetchUnlinked) {
        const { data: orphans } = await supabase
          .from("assessment_voice_notes")
          .select("*")
          .eq("professional_id", professionalId!)
          .is("assessment_id", null)
          .order("created_at", { ascending: false })
          .limit(300);
        if (orphans) {
          // Cadastro gravado decide; sem ele, qualquer nome que a cadeia do paciente já usou.
          const identity = { patientId: patientId || null, assessmentIds: new Set<string>(), names: new Set([trimmedName, ...(patientNames || [])].map(normalizePersonName).filter(Boolean)) };
          const seen = new Set(collected.map((n) => n.id));
          collected.push(...(orphans as VoiceNote[]).filter((n) => !seen.has(n.id) && belongsToPatient(n as any, identity)));
        }
      }

      const data = collected.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      if (cancelled) return;


      // Watchdog: só considera travado quando NADA chega há mais de 15 min
      // (medido pela última atualização, não pelo início da gravação — uma
      // entrevista longa fica "processando" durante toda a sessão).
      // E se já existe transcrição parcial, nunca perdemos o texto: a nota vai
      // para "pronta" em vez de "falhou".
      const STUCK_MS = 15 * 60 * 1000;
      const now = Date.now();
      const stale = (n: VoiceNote) =>
        now - new Date(n.updated_at || n.created_at).getTime() > STUCK_MS;
      const stuck = (data as VoiceNote[]).filter((n) => n.status === "processing" && stale(n));
      const timedOutMsg = isPt
        ? "Tempo de processamento excedido. Refaça a gravação (idealmente em trechos menores)."
        : "Processing timed out. Please retry the recording (ideally in shorter chunks).";

      const rescued = stuck.filter((n) => (n.transcript || "").trim().length > 0);
      const lost = stuck.filter((n) => !(n.transcript || "").trim());

      if (rescued.length > 0) {
        await supabase
          .from("assessment_voice_notes")
          .update({ status: "ready", error: null })
          .in("id", rescued.map((n) => n.id))
          .eq("status", "processing");
        rescued.forEach((n) => { n.status = "ready"; n.error = null; });
      }
      if (lost.length > 0) {
        await supabase
          .from("assessment_voice_notes")
          .update({ status: "failed", error: timedOutMsg })
          .in("id", lost.map((n) => n.id))
          .eq("status", "processing");
        lost.forEach((n) => { n.status = "failed"; n.error = timedOutMsg; });
      }


      setNotes(data as VoiceNote[]);
    };
    load();

    const channel = supabase
      .channel(`voice_notes_${ids.join("_") || patientId || trimmedName || "any"}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "assessment_voice_notes" }, () => load())
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [assessmentId, idsKey, patientId, professionalId, trimmedName, namesKey]);



  if (notes.length === 0) return null;

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: isPt ? "Copiado!" : "Copied!" });
  };

  const fmtSummary = (s: any): string => {
    if (!s) return "";
    const lines: string[] = [];
    if (s.chiefComplaint) lines.push(`${isPt ? "Queixa principal" : "Chief complaint"}: ${s.chiefComplaint}`);
    if (s.painHistory) lines.push(`${isPt ? "Histórico" : "History"}: ${s.painHistory}`);
    if (s.aggravatingFactors?.length) lines.push(`${isPt ? "Piora com" : "Aggravated by"}: ${s.aggravatingFactors.join(", ")}`);
    if (s.relievingFactors?.length) lines.push(`${isPt ? "Alivia com" : "Relieved by"}: ${s.relievingFactors.join(", ")}`);
    if (s.previousTreatments) lines.push(`${isPt ? "Tratamentos prévios" : "Previous treatments"}: ${s.previousTreatments}`);
    if (s.functionalImpact) lines.push(`${isPt ? "Impacto funcional" : "Functional impact"}: ${s.functionalImpact}`);
    if (s.redFlagsHints?.length) lines.push(`⚠️ ${isPt ? "Sinais de alerta" : "Red flags"}: ${s.redFlagsHints.join(", ")}`);
    if (s.observations) lines.push(`${isPt ? "Observações" : "Notes"}: ${s.observations}`);
    return lines.join("\n");
  };

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Mic className="h-4 w-4 text-primary" />
          {isPt ? "Gravações da Anamnese (IA)" : "Anamnesis Recordings (AI)"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {notes.map((n) => {
          const expanded = expandedTranscript[n.id];
          const date = new Date(n.created_at).toLocaleString(isPt ? "pt-BR" : "en-US");
          const dur = n.duration_seconds
            ? `${Math.floor(n.duration_seconds / 60)}:${String(n.duration_seconds % 60).padStart(2, "0")}`
            : "";
          return (
            <div key={n.id} className="border border-border rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  <span>{date}</span>
                  {dur && <span>· {dur}</span>}
                  {!n.assessment_id && (
                    <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 border-amber-500/20">
                      {isPt ? "Avaliação em aberto" : "Assessment not finalised"}
                    </Badge>
                  )}
                </div>

                {n.status === "processing" && (
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {isPt ? "Processando..." : "Processing..."}
                  </Badge>
                )}
                {n.status === "ready" && (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 gap-1 text-xs">
                    <Sparkles className="h-3 w-3" />
                    {isPt ? "Pronto" : "Ready"}
                  </Badge>
                )}
                {n.status === "failed" && (
                  <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1 text-xs">
                    <AlertCircle className="h-3 w-3" />
                    {isPt ? "Falhou" : "Failed"}
                  </Badge>
                )}
              </div>

              {n.status === "failed" && n.error && (
                <p className="text-xs text-destructive">{n.error}</p>
              )}

              {n.status === "ready" && n.summary && (
                <div className="space-y-2">
                  <div className="bg-muted/40 rounded-lg p-2.5 text-xs whitespace-pre-wrap leading-relaxed">
                    {fmtSummary(n.summary)}
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button size="sm" variant="ghost" className="h-7 px-2 text-xs gap-1" onClick={() => copy(fmtSummary(n.summary))}>
                      <Copy className="h-3 w-3" /> {isPt ? "Copiar resumo" : "Copy summary"}
                    </Button>
                    {n.transcript && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs gap-1"
                        onClick={() => setExpandedTranscript((p) => ({ ...p, [n.id]: !p[n.id] }))}>
                        {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        {isPt ? "Transcrição completa" : "Full transcript"}
                      </Button>
                    )}
                    {n.transcript && (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs gap-1" onClick={() => copy(n.transcript!)}>
                        <Copy className="h-3 w-3" /> {isPt ? "Copiar transcrição" : "Copy transcript"}
                      </Button>
                    )}
                  </div>
                  {expanded && n.transcript && (
                    <div className="bg-background border border-border rounded-lg p-2.5 text-xs whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto">
                      {n.transcript}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
