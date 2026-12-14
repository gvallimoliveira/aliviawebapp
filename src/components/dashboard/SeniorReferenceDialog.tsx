import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useToast } from "@/hooks/use-toast";
import { PANEL, REFERENCE_LABELS, ruleWord, tri, type SeniorLang } from "@/constants/seniorModuleTexts";
import {
  SENIOR_REFERENCE_DEFAULTS, diffFromDefaults, resolveReferences,
  type SeniorReference, type SeniorReferenceId,
} from "@/lib/seniorModule";
import { loadSeniorOverrides, saveSeniorOverrides, scopeKey, type SeniorReferenceScope } from "@/lib/seniorReferenceData";

type Draft = Record<SeniorReferenceId, { value: string; source: string }>;

const toDraft = (refs: SeniorReference[]): Draft =>
  Object.fromEntries(refs.map((r) => [r.id, { value: String(r.value).replace(".", ","), source: r.source }])) as Draft;

const parse = (text: string) => Number(text.trim().replace(",", "."));

/** Tabela de referência do módulo 60+: valor e fonte por parâmetro, no escopo da clínica ou do autônomo. */
export default function SeniorReferenceDialog({ open, onOpenChange, scope, canEdit }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  scope: SeniorReferenceScope;
  canEdit: boolean;
}) {
  const { language } = useLanguage();
  const lang = language as SeniorLang;
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const key = scopeKey(scope);
  const query = useQuery({
    queryKey: ["senior-reference-overrides", key],
    queryFn: () => loadSeniorOverrides(scope),
    enabled: open && !!key,
  });
  const [draft, setDraft] = useState<Draft>(() => toDraft(SENIOR_REFERENCE_DEFAULTS));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && query.data) setDraft(toDraft(resolveReferences(query.data)));
  }, [open, query.data]);

  const invalid = (ref: SeniorReference) => {
    const v = parse(draft[ref.id].value);
    return !Number.isFinite(v) || v < ref.min || v > ref.max;
  };
  const anyInvalid = SENIOR_REFERENCE_DEFAULTS.some(invalid);
  const ready = query.isSuccess && canEdit && !anyInvalid && !saving;

  const handleSave = async () => {
    if (!user?.id || !ready) return;
    setSaving(true);
    try {
      const edited = SENIOR_REFERENCE_DEFAULTS.map((ref) => ({ ...ref, value: parse(draft[ref.id].value), source: draft[ref.id].source }));
      await saveSeniorOverrides(scope, diffFromDefaults(edited), user.id);
      await queryClient.invalidateQueries({ queryKey: ["senior-reference-overrides", key] });
      toast({ title: tri(PANEL.refsSaved, lang) });
      onOpenChange(false);
    } catch (err) {
      console.error("Senior references save error:", err);
      toast({ title: tri(PANEL.refsSaveError, lang), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{tri(PANEL.refsTitle, lang)}</DialogTitle>
          <DialogDescription>
            {tri(PANEL.refsDesc, lang)} {tri(scope.clinicId ? PANEL.refsScopeClinic : PANEL.refsScopeSolo, lang)}
            {!canEdit && ` ${tri(PANEL.refsReadOnly, lang)}`}
          </DialogDescription>
        </DialogHeader>

        {query.isLoading && (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        )}
        {query.isError && (
          <div role="alert" className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <p>{tri(PANEL.refsLoadError, lang)}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>{tri(PANEL.refsRetry, lang)}</Button>
          </div>
        )}

        {query.isSuccess && (
          <div className="min-h-0 flex-1 overflow-y-auto -mx-1 px-1 divide-y divide-border">
            {SENIOR_REFERENCE_DEFAULTS.map((ref) => {
              const bad = invalid(ref);
              return (
                <div key={ref.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_9.5rem] sm:items-start">
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-sm font-medium text-foreground">{tri(REFERENCE_LABELS[ref.id], lang)}</p>
                    <Input
                      aria-label={`${tri(PANEL.refsSource, lang)}: ${tri(REFERENCE_LABELS[ref.id], lang)}`}
                      value={draft[ref.id].source}
                      maxLength={160}
                      disabled={!canEdit}
                      onChange={(e) => setDraft({ ...draft, [ref.id]: { ...draft[ref.id], source: e.target.value } })}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground whitespace-nowrap">{ruleWord(ref.rule, lang)}</span>
                      <Input
                        aria-label={tri(REFERENCE_LABELS[ref.id], lang)}
                        inputMode="decimal"
                        value={draft[ref.id].value}
                        disabled={!canEdit}
                        aria-invalid={bad}
                        onChange={(e) => setDraft({ ...draft, [ref.id]: { ...draft[ref.id], value: e.target.value } })}
                        className={`h-8 w-16 px-2 text-sm text-right ${bad ? "border-destructive" : ""}`}
                      />
                      <span className="text-xs text-muted-foreground">{ref.unit}</span>
                    </div>
                    <p className={`text-[11px] ${bad ? "text-destructive" : "text-muted-foreground"}`}>
                      {bad
                        ? tri(PANEL.refsInvalid, lang).replace("{min}", String(ref.min)).replace("{max}", String(ref.max))
                        : tri(PANEL.refsDefault, lang).replace("{v}", `${String(ref.value).replace(".", ",")} ${ref.unit}`)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          {canEdit && query.isSuccess && (
            <Button type="button" variant="ghost" className="sm:mr-auto" onClick={() => setDraft(toDraft(SENIOR_REFERENCE_DEFAULTS))}>
              {tri(PANEL.refsRestore, lang)}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{tri(PANEL.refsCancel, lang)}</Button>
          {canEdit && (
            <Button type="button" onClick={handleSave} disabled={!ready} className="gap-2">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {tri(PANEL.refsSave, lang)}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
