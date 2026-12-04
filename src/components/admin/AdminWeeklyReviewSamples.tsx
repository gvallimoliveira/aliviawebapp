import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { WeeklyReview } from "@/lib/weeklyProgression";

interface Sample {
  id: string; week_start: string; created_on: string; language: string; source: string; reject_reason: string | null;
  phase_id: string | null; single: boolean; narrative: WeeklyReview; rejected_narrative: WeeklyReview | null;
  verdict: string | null; review_note: string | null;
}

const day = (iso: string) => iso.split("-").reverse().join("/");
const label = (id: string) => `REV-${id.slice(0, 4).toUpperCase()}`;

/** Weekly anonymized sample of patient weekly reviews, for tone review. Compact list; the text opens on request. */
const AdminWeeklyReviewSamples = ({ isPt }: { isPt: boolean }) => {
  const t = (pt: string, en: string) => (isPt ? pt : en);
  const client = useQueryClient();
  const [week, setWeek] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["weekly-review-samples"],
    queryFn: async () => {
      const { data, error } = await supabase.from("weekly_review_samples").select("*")
        .order("week_start", { ascending: false }).order("created_on", { ascending: false }).limit(400);
      if (error) throw error;
      return (data ?? []) as unknown as Sample[];
    },
  });
  const weeks = [...new Set(rows.map((r) => r.week_start))];
  const current = week && weeks.includes(week) ? week : weeks[0] ?? null;
  const list = rows.filter((r) => r.week_start === current);
  const sample = rows.find((r) => r.id === openId) ?? null;
  const reason = (code: string | null) => ({
    dose: t("comando de dose", "dose command"), diagnosis: t("usou \"diagnóstico\"", "used \"diagnosis\""),
    cause: t("afirmação de causa", "causal claim"), promise: t("promessa de melhora ou prazo", "promise of improvement or time frame"),
    replaces_professional: t("substitui o fisioterapeuta", "replaces the physiotherapist"),
    ai_unavailable: t("IA indisponível", "AI unavailable"), invalid_format: t("resposta fora do formato", "malformed answer"),
  }[code ?? ""] ?? code ?? "");
  const origin = (r: Sample) => r.source === "ai" ? t("IA", "AI") : t("Texto por regras", "Fixed wording");
  const mark = async (verdict: "ok" | "adjust") => {
    if (!sample) return;
    setSaving(true); setFailed(false);
    const { data, error } = await supabase.from("weekly_review_samples")
      .update({ verdict, review_note: note.trim() || null, reviewed_at: new Date().toISOString() }).eq("id", sample.id).select("id");
    setSaving(false);
    if (error || !data?.length) { setFailed(true); return; }
    await client.invalidateQueries({ queryKey: ["weekly-review-samples"] });
    setOpenId(null);
  };
  const Text = ({ review }: { review: WeeklyReview }) => (
    <dl className="space-y-3 text-sm">
      {([
        [t("Semana", "Week"), review.summary],
        ["STEPS", [review.steps?.context, review.steps?.criteria, review.steps?.nextObservation].filter(Boolean).join("\n\n")],
        ["D.I.F.I", [review.difi?.pain, review.difi?.inhibition, review.difi?.weakness, review.difi?.disability].filter(Boolean).join("\n\n")],
        [t("Padrão", "Pattern"), review.pattern],
        [t("Exercício de referência", "Reference exercise"), review.rationale],
      ] as [string, string][]).map(([title, text]) => (
        <div key={title}><dt className="text-xs font-medium text-primary">{title}</dt><dd className="text-muted-foreground whitespace-pre-line break-words">{text}</dd></div>
      ))}
    </dl>
  );
  return (
    <Card data-testid="weekly-review-samples">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{t("Tom das revisões semanais do paciente", "Tone of patient weekly reviews")}</CardTitle>
        <CardDescription>{t("Amostra anônima de até 20 revisões por semana: sem nome, e-mail, conta ou avaliação. Abra uma para ler o texto e marcar o tom.", "Anonymous sample of up to 20 reviews per week: no name, e-mail, account or assessment. Open one to read the text and mark the tone.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-label={t("Carregando", "Loading")} />
          : error ? <p className="text-sm text-destructive">{t("Não foi possível carregar a amostra.", "Could not load the sample.")}</p>
          : !current ? <p className="text-sm text-muted-foreground">{t("Nenhuma revisão foi gerada ainda. As próximas entram aqui automaticamente.", "No review has been generated yet. The next ones show up here automatically.")}</p>
          : <>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={current} onValueChange={setWeek}>
                <SelectTrigger className="w-full sm:w-56" aria-label={t("Semana da amostra", "Sample week")}><SelectValue /></SelectTrigger>
                <SelectContent>{weeks.map((w) => <SelectItem key={w} value={w}>{t("Semana de", "Week of")} {day(w)}</SelectItem>)}</SelectContent>
              </Select>
              <Badge variant="secondary">{list.length} {t("na semana", "this week")}</Badge>
              <Badge variant="outline">{list.filter((r) => r.source !== "ai").length} {t("por regras", "fixed wording")}</Badge>
              <Badge variant="outline">{list.filter((r) => !r.verdict).length} {t("a revisar", "to review")}</Badge>
            </div>
            <ul className="max-h-72 overflow-y-auto divide-y divide-border rounded-md border border-border">
              {list.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => { setOpenId(r.id); setNote(r.review_note ?? ""); setFailed(false); }} className="w-full text-left px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 hover:bg-muted/50">
                    <span className="font-mono text-xs">{label(r.id)}</span>
                    <span className="text-xs text-muted-foreground">{day(r.created_on)} · {r.language.toUpperCase()}</span>
                    <Badge variant={r.source === "ai" ? "secondary" : "outline"}>{origin(r)}</Badge>
                    {r.reject_reason && <span className="text-xs text-muted-foreground">{reason(r.reject_reason)}</span>}
                    <span className="ml-auto text-xs">{r.verdict === "ok" ? t("Tom adequado", "Tone fine") : r.verdict === "adjust" ? t("Precisa de ajuste", "Needs adjusting") : t("A revisar", "To review")}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>}
      </CardContent>
      <Dialog open={!!sample} onOpenChange={(o) => { if (!o) setOpenId(null); }}>
        <DialogContent className="max-w-2xl max-h-[85dvh] overflow-y-auto w-[calc(100%-2rem)] rounded-lg">
          {sample && <>
            <DialogHeader>
              <DialogTitle>{label(sample.id)} · {origin(sample)}</DialogTitle>
              <DialogDescription>
                {day(sample.created_on)} · {sample.language.toUpperCase()} · {sample.single ? t("avaliação avulsa", "single assessment") : t("assinante", "subscriber")}
                {sample.phase_id ? ` · ${t("etapa informada", "reported stage")}: ${sample.phase_id}` : ""}
              </DialogDescription>
            </DialogHeader>
            {sample.reject_reason && <p className="rounded-md border border-border bg-muted p-3 text-sm">{t("O paciente recebeu o texto por regras fixas. Motivo", "The patient received the fixed wording. Reason")}: {reason(sample.reject_reason)}.</p>}
            <section className="space-y-2"><h4 className="text-sm font-semibold">{t("Texto entregue ao paciente", "Text delivered to the patient")}</h4><Text review={sample.narrative} /></section>
            {sample.rejected_narrative && <section className="space-y-2 border-t border-border pt-3"><h4 className="text-sm font-semibold">{t("Texto da IA que foi recusado (o paciente não viu)", "AI text that was rejected (not shown to the patient)")}</h4><Text review={sample.rejected_narrative} /></section>}
            <div className="space-y-2 border-t border-border pt-3">
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t("Observação sobre o tom (opcional)", "Note on the tone (optional)")} aria-label={t("Observação sobre o tom", "Note on the tone")} />
              {failed && <p role="alert" className="text-sm text-destructive">{t("Não foi possível salvar a marcação.", "Could not save the mark.")}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={saving} onClick={() => void mark("ok")}>{t("Tom adequado", "Tone fine")}</Button>
                <Button size="sm" variant="outline" disabled={saving} onClick={() => void mark("adjust")}>{t("Precisa de ajuste", "Needs adjusting")}</Button>
              </div>
            </div>
          </>}
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default AdminWeeklyReviewSamples;
