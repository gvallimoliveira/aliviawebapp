import { useMemo, useState } from "react";
import { FileCheck2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { activeRevisions, revisableFields, withApprovedRevisions, type ReportTextKey } from "@/lib/reportTextRevision";
import { REPORT_TEXT, REPORT_TEXT_FIELD, triText } from "@/constants/reportQualityTexts";

interface Row { key: ReportTextKey; original: string; revised: string }

/**
 * Revisão do texto para o relatório, a pedido do profissional: uma linha no prontuário e os
 * detalhes numa janela. O texto digitado nunca é alterado; a versão revisada é guardada ao lado.
 */
export function ReportTextReview({ assessment, readOnly, isDemo }: { assessment: any; readOnly?: boolean; isDemo?: boolean }) {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  /** Propostas novas aguardando aprovação; vazio = a janela mostra a revisão já salva. */
  const [proposals, setProposals] = useState<Row[]>([]);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const t = (text: Record<"pt" | "en" | "es", string>) => triText(text, language);

  const anamnesis = assessment?.anamnesis_data;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fields = useMemo(() => revisableFields(anamnesis), [anamnesis, version]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const saved = useMemo(() => activeRevisions(anamnesis), [anamnesis, version]);
  const canWrite = !readOnly && !isDemo;
  if (!assessment?.id || Object.keys(fields).length === 0) return null;
  if (!canWrite && saved.length === 0) return null;

  const at = anamnesis?.reportText?.at;
  const day = at ? new Date(at).toLocaleDateString(language === "pt" ? "pt-BR" : language === "es" ? "es-ES" : "en-US", { day: "2-digit", month: "2-digit" }) : "";
  const reviewing = proposals.length > 0;
  const rows = reviewing ? proposals : saved;

  const review = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("revise-report-text", { body: { fields, language } });
      if (error) {
        const status = (error as { context?: { status?: number } }).context?.status;
        toast({ title: t(status === 402 ? REPORT_TEXT.credits : REPORT_TEXT.error), variant: "destructive" });
        return;
      }
      const revised = (data?.fields || {}) as Partial<Record<ReportTextKey, string>>;
      const kept = Array.isArray(data?.rejected) ? data.rejected.length : 0;
      const list = (Object.keys(revised) as ReportTextKey[]).filter((key) => fields[key] && revised[key]).map((key) => ({ key, original: fields[key]!, revised: revised[key]! }));
      if (list.length === 0) {
        toast({ title: t(REPORT_TEXT.nothing), description: kept ? REPORT_TEXT.kept(kept, language) : undefined });
        return;
      }
      setProposals(list);
      setAccepted(Object.fromEntries(list.map((row) => [row.key, true])));
      setOpen(true);
      if (kept) toast({ title: REPORT_TEXT.kept(kept, language) });
    } catch (err) {
      console.error("Report text review error:", err);
      toast({ title: t(REPORT_TEXT.error), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  /** Relê a avaliação e grava só o bloco da revisão; o texto digitado e a impressão clínica não mudam. */
  const persist = async (approved: Partial<Record<ReportTextKey, string>>, message: Record<"pt" | "en" | "es", string>) => {
    setSaving(true);
    try {
      const { data: fresh, error: readError } = await supabase.from("assessments").select("anamnesis_data").eq("id", assessment.id).single();
      if (readError || !fresh) throw readError || new Error("not found");
      const current = (fresh.anamnesis_data && typeof fresh.anamnesis_data === "object" ? fresh.anamnesis_data : {}) as Record<string, unknown>;
      const next = withApprovedRevisions(current, approved, new Date().toISOString());
      const { error } = await supabase.from("assessments").update({ anamnesis_data: next as any }).eq("id", assessment.id).select("id").single();
      if (error) throw error;
      assessment.anamnesis_data = next;
      setProposals([]);
      setOpen(false);
      setVersion((v) => v + 1);
      toast({ title: t(message) });
    } catch (err) {
      console.error("Report text save error:", err);
      toast({ title: t(REPORT_TEXT.saveError), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };
  const save = () => {
    // Campos já revisados antes e não reapresentados agora continuam valendo.
    const approved: Partial<Record<ReportTextKey, string>> = Object.fromEntries(saved.map((row) => [row.key, row.revised]));
    for (const row of proposals) { if (accepted[row.key]) approved[row.key] = row.revised; else delete approved[row.key]; }
    return persist(approved, REPORT_TEXT.saved);
  };

  return (
    <div data-testid="report-text-review" className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-xs">
      <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-primary" />
        <span>{saved.length ? REPORT_TEXT.revised(saved.length, day, language) : t(REPORT_TEXT.asTyped)}</span>
      </p>
      <div className="flex shrink-0 items-center gap-1">
        {saved.length > 0 && (
          <Button type="button" variant="ghost" size="sm" data-testid="report-text-original" className="h-7 px-2 text-xs" onClick={() => { setProposals([]); setOpen(true); }}>
            {t(REPORT_TEXT.viewOriginal)}
          </Button>
        )}
        {canWrite && (
          <Button type="button" variant="outline" size="sm" data-testid="report-text-run" className="h-7 gap-1 px-2 text-xs" disabled={busy} onClick={review}>
            {busy && <Loader2 className="h-3 w-3 animate-spin" />}
            {t(busy ? REPORT_TEXT.reviewing : saved.length ? REPORT_TEXT.again : REPORT_TEXT.review)}
          </Button>
        )}
      </div>

      <Dialog open={open} onOpenChange={(next) => { if (!saving) { setOpen(next); if (!next) setProposals([]); } }}>
        <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col gap-3 p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="text-base">{t(REPORT_TEXT.dialogTitle)}</DialogTitle>
            <DialogDescription className="text-xs">{t(REPORT_TEXT.dialogHint)}</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1" data-testid="report-text-rows">
            {rows.map((row) => (
              <div key={row.key} className="rounded-lg border p-3 text-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">{t(REPORT_TEXT_FIELD[row.key])}</p>
                  {reviewing && (
                    <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <Checkbox checked={!!accepted[row.key]} onCheckedChange={(v) => setAccepted((prev) => ({ ...prev, [row.key]: v === true }))} />
                      {t(REPORT_TEXT.use)}
                    </label>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{t(REPORT_TEXT.original)}</p>
                    <p className="whitespace-pre-line break-words text-muted-foreground">{row.original}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wide text-primary">{t(REPORT_TEXT.proposal)}</p>
                    <p className="whitespace-pre-line break-words text-foreground">{row.revised}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            {reviewing ? (
              <Button type="button" size="sm" data-testid="report-text-save" disabled={saving} onClick={save} className="gap-1.5">
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {t(REPORT_TEXT.save)}
              </Button>
            ) : (
              <>
                {canWrite && (
                  <Button type="button" variant="outline" size="sm" data-testid="report-text-restore" disabled={saving} onClick={() => persist({}, REPORT_TEXT.restored)} className="gap-1.5">
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t(REPORT_TEXT.restore)}
                  </Button>
                )}
                <Button type="button" size="sm" onClick={() => setOpen(false)}>{t(REPORT_TEXT.close)}</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
