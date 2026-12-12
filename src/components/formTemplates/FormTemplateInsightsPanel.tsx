import { useState } from "react";
import { Check, Copy, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { FormTemplateInsights } from "@/lib/formTemplateData";

type Lang = "pt" | "en" | "es";
const tr = (lang: Lang, pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);

interface Props {
  lang: Lang;
  enabled: boolean;
  onToggle: (next: boolean) => void;
  suggestions: FormTemplateInsights | null;
  generatedAt: string | null;
  busy: boolean;
  /** True when answers changed after the last reading. */
  stale: boolean;
  onGenerate: () => void;
}

function CopyButton({ text, lang }: { text: string; lang: Lang }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); window.setTimeout(() => setDone(false), 1500); } catch { /* clipboard unavailable */ } }}
    >
      {done ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? tr(lang, "Copiado", "Copied", "Copiado") : tr(lang, "Copiar", "Copy", "Copiar")}
    </button>
  );
}

/** Optional reading aid, kept apart from the form: it never writes into any field and never reaches the PDF. */
export default function FormTemplateInsightsPanel({ lang, enabled, onToggle, suggestions, generatedAt, busy, stale, onGenerate }: Props) {
  const List = ({ title, items }: { title: string; items: string[] }) => items.length === 0 ? null : (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 rounded-md bg-background px-2.5 py-1.5 text-sm text-foreground">
            <span className="min-w-0 flex-1">{item}</span>
            <CopyButton text={item} lang={lang} />
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section aria-label={tr(lang, "Sugestões da IA", "AI suggestions", "Sugerencias de la IA")} className="rounded-xl border border-border bg-muted/30 p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <label htmlFor="ft-ai-switch" className="block text-sm font-semibold text-foreground">{tr(lang, "Usar IA nesta avaliação", "Use AI in this assessment", "Usar IA en esta evaluación")}</label>
          <p className="text-xs text-muted-foreground">
            {enabled
              ? tr(lang, "A IA lê as respostas quando você pede e mostra sugestões aqui. Nada é escrito na ficha nem no PDF.", "The AI reads the answers when you ask and shows suggestions here. Nothing is written to the form or the PDF.", "La IA lee las respuestas cuando lo pides y muestra sugerencias aquí. Nada se escribe en la ficha ni en el PDF.")
              : tr(lang, "Desligado: nenhuma resposta desta avaliação é enviada à IA.", "Off: no answer from this assessment is sent to the AI.", "Apagado: ninguna respuesta de esta evaluación se envía a la IA.")}
          </p>
        </div>
        <Switch id="ft-ai-switch" checked={enabled} onCheckedChange={onToggle} />
      </div>
      {enabled && (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant={suggestions ? "outline" : "default"} disabled={busy} onClick={onGenerate} className="gap-1.5">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? tr(lang, "Lendo as respostas…", "Reading the answers…", "Leyendo las respuestas…") : suggestions ? tr(lang, "Ler de novo", "Read again", "Leer de nuevo") : tr(lang, "Gerar sugestões", "Generate suggestions", "Generar sugerencias")}
            </Button>
            {generatedAt && <span className="text-[11px] text-muted-foreground">{tr(lang, "Última leitura:", "Last reading:", "Última lectura:")} {new Date(generatedAt).toLocaleString(lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>}
            {suggestions && stale && <span className="text-[11px] text-amber-700 dark:text-amber-400">{tr(lang, "As respostas mudaram depois desta leitura.", "The answers changed after this reading.", "Las respuestas cambiaron después de esta lectura.")}</span>}
          </div>
          {suggestions && (
            <div className="space-y-3">
              {suggestions.summary && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr(lang, "Resumo", "Summary", "Resumen")}</p>
                    <CopyButton text={suggestions.summary} lang={lang} />
                  </div>
                  <p className="rounded-md bg-background px-2.5 py-2 text-sm leading-relaxed text-foreground">{suggestions.summary}</p>
                </div>
              )}
              <List title={tr(lang, "Pontos que merecem atenção", "Points that deserve attention", "Puntos que merecen atención")} items={suggestions.attention_points || []} />
              <List title={tr(lang, "Dados não registrados", "Data not recorded", "Datos no registrados")} items={suggestions.missing_data || []} />
              <p className="text-[11px] text-muted-foreground">{tr(lang, "Sugestões para a sua leitura. As conclusões da ficha são escritas por você.", "Suggestions for your reading. The conclusions in the form are written by you.", "Sugerencias para tu lectura. Las conclusiones de la ficha las escribes tú.")}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
