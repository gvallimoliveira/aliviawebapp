import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { assessmentDay, collectFacts, suggestSource, type FactAssessment, type Facts } from "@/lib/assessmentFactCatalog";
import { formatDay } from "@/lib/formTemplate";
import { listSourceAssessments, readFactPatient } from "@/lib/formTemplateData";

type Lang = "pt" | "en" | "es";
const tr = (lang: Lang, pt: string, en: string, es: string) => (lang === "pt" ? pt : lang === "es" ? es : en);

interface Props {
  patientId: string;
  /** Day of the form, to warn when the chosen assessment is old. */
  day: string;
  sourceId: string | null;
  lang: Lang;
  onImport: (source: { assessmentId: string; date: string }, facts: Facts) => void;
}

/** Picks one of the patient's Aliv.iA assessments and copies its measurements into the form, on request only. */
export default function FormTemplateSourceBar({ patientId, day, sourceId, lang, onImport }: Props) {
  const list = useQuery({ queryKey: ["form-templates", "sources", patientId], queryFn: () => listSourceAssessments(patientId), staleTime: 60_000 });
  const patient = useQuery({ queryKey: ["form-templates", "fact-patient", patientId], queryFn: () => readFactPatient(patientId), staleTime: 60_000 });
  const suggestion = useMemo(() => suggestSource(list.data || [], day), [list.data, day]);
  const [picked, setPicked] = useState<string | null>(sourceId);
  useEffect(() => { if (!picked && suggestion) setPicked(suggestion.assessment.id); }, [picked, suggestion]);

  const chosen: FactAssessment | undefined = (list.data || []).find((a) => a.id === picked);
  const chosenDay = chosen ? assessmentDay(chosen.created_at) : "";
  const stale = !!chosen && !!suggestSource([chosen], day)?.stale;
  const loading = list.isLoading || patient.isLoading;

  return (
    <div data-ft-source className="space-y-1.5 rounded-lg border border-border bg-muted/30 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-foreground">{tr(lang, "Trazer medidas da avaliação Aliv.iA", "Bring measurements from the Aliv.iA assessment", "Traer medidas de la evaluación Aliv.iA")}</span>
        {loading ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" /> : !list.data?.length ? (
          <span className="text-xs text-muted-foreground">{list.isError ? tr(lang, "Não foi possível ler as avaliações.", "Could not read the assessments.", "No se pudieron leer las evaluaciones.") : tr(lang, "Este paciente ainda não tem avaliação Aliv.iA.", "This patient has no Aliv.iA assessment yet.", "Este paciente aún no tiene evaluación Aliv.iA.")}</span>
        ) : (
          <>
            <Select value={picked || undefined} onValueChange={setPicked}>
              <SelectTrigger aria-label={tr(lang, "Avaliação de origem", "Source assessment", "Evaluación de origen")} className="h-8 w-[9.5rem] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {list.data.map((a) => <SelectItem key={a.id} value={a.id} className="text-xs">{formatDay(assessmentDay(a.created_at), lang)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5" disabled={!chosen} onClick={() => chosen && onImport({ assessmentId: chosen.id, date: chosenDay }, collectFacts(chosen, patient.data))}>
              <Download className="h-3.5 w-3.5" />{tr(lang, "Importar", "Import", "Importar")}
            </Button>
          </>
        )}
      </div>
      {stale && (
        <p className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-400"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />{tr(lang, "Avaliação com mais de 30 dias: confira se as medidas ainda valem.", "Assessment older than 30 days: check that the measurements still hold.", "Evaluación de más de 30 días: verifica si las medidas siguen vigentes.")}</p>
      )}
      <p className="text-[11px] text-muted-foreground">{tr(lang, "Só preenche campos em branco; o que você digitou não é trocado. Cada valor fica com a data em que foi aferido.", "Only fills blank fields; what you typed is never replaced. Each value keeps the day it was measured.", "Solo completa campos en blanco; lo que escribiste no se cambia. Cada valor conserva el día en que se midió.")}</p>
    </div>
  );
}
