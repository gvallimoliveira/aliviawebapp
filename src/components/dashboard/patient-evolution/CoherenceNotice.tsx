import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { CoherenceIssue } from "@/lib/clinicalCoherence";
import { COHERENCE_TEXTS, coherenceMessage, triText } from "@/constants/reportQualityTexts";

/** Texto com os trechos que divergem dos campos marcados em vermelho. */
export function CoherenceText({ text, issues }: { text: string; issues: CoherenceIssue[] }) {
  const parts: Array<{ text: string; issue?: boolean }> = [];
  let at = 0;
  for (const issue of issues) {
    if (issue.start < at || issue.end > text.length) continue;
    if (issue.start > at) parts.push({ text: text.slice(at, issue.start) });
    parts.push({ text: text.slice(issue.start, issue.end), issue: true });
    at = issue.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return (
    <>
      {parts.map((part, i) => part.issue
        ? <mark key={i} data-testid="coherence-mark" className="rounded bg-destructive/15 px-0.5 font-medium not-italic text-destructive">{part.text}</mark>
        : <span key={i}>{part.text}</span>)}
    </>
  );
}

/** Aviso compacto ao profissional; a lista abre sob demanda e nada é bloqueado. */
export function CoherenceNotice({ issues, language }: { issues: CoherenceIssue[]; language: string }) {
  const [open, setOpen] = useState(false);
  if (issues.length === 0) return null;
  return (
    <div data-testid="coherence-notice" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 font-medium text-destructive">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>{COHERENCE_TEXTS.title(issues.length, language)}</span>
        </p>
        <button type="button" data-testid="coherence-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="shrink-0 font-medium text-destructive underline underline-offset-2">
          {triText(open ? COHERENCE_TEXTS.hide : COHERENCE_TEXTS.show, language)}
        </button>
      </div>
      {open && (
        <div className="mt-2 space-y-1.5">
          <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
            {issues.map((issue, i) => (
              <li key={i} className="break-words text-foreground">
                <span className="text-destructive">“{issue.excerpt}”</span>
                <span className="block text-muted-foreground">{coherenceMessage(issue, language)}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">{triText(COHERENCE_TEXTS.hint, language)}</p>
        </div>
      )}
    </div>
  );
}
