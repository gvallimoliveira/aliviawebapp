import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { STEPS_STEPS, STEPS_MAINTENANCE } from "@/lib/stepsPhase";
import type { ProfessionalPlan } from "@/lib/professionalPlan";

export default function ProfessionalPlanFields({ value, onChange, language, testOptions = [] }: { value: ProfessionalPlan; onChange: (p: ProfessionalPlan) => void; language: string; /** Tests actually recorded in this assessment, offered as suggestions; free text stays allowed. */ testOptions?: string[] }) {
  const lang = language === "en" ? "en" : language === "es" ? "es" : "pt";
  const T = (pt: string, en: string, es: string) => lang === "pt" ? pt : lang === "es" ? es : en;
  const field = (key: keyof ProfessionalPlan, v: unknown) => onChange({ ...value, [key]: v });
  return <details className="rounded-lg border border-border p-3" data-testid="professional-plan-fields">
    <summary className="cursor-pointer text-sm font-medium">{T("Plano · opcional", "Plan · optional", "Plan · opcional")}</summary>
    <div className="mt-3 space-y-3">
      <p className="text-xs text-muted-foreground">{T("Defina o plano desta avaliação. A fase anotada aqui não altera o degrau STEPS do paciente.", "Define this assessment plan. The phase recorded here does not change the patient's STEPS step.", "Defina el plan de esta evaluación. La fase anotada aquí no cambia el escalón STEPS del paciente.")}</p>
      <label className="block text-xs">{T("Fase do plano", "Plan phase", "Fase del plan")}
        <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={value.phase || ""} onChange={e => field("phase", e.target.value)}>
          <option value="">{T("Selecionar", "Select", "Seleccionar")}</option>
          {[...STEPS_STEPS, STEPS_MAINTENANCE].map(s => <option key={s.step} value={s.step}>{s.technical[lang]}</option>)}
        </select>
      </label>
      {value.goals.map((g, i) => <div key={i} className="grid gap-2 sm:grid-cols-2">
        <Input aria-label={`${T("Meta funcional", "Functional goal", "Meta funcional")} ${i + 1}`} placeholder={T("Meta funcional", "Functional goal", "Meta funcional")} value={g.goal} onChange={e => field("goals", value.goals.map((v, j) => j === i ? { ...v, goal: e.target.value } : v))} />
        <div className="flex gap-1"><Input aria-label={`${T("Teste de acompanhamento", "Monitoring test", "Prueba de seguimiento")} ${i + 1}`} list="professional-plan-tests" placeholder={T("Teste que mede a meta", "Test measuring the goal", "Prueba que mide la meta")} value={g.test} onChange={e => field("goals", value.goals.map((v, j) => j === i ? { ...v, test: e.target.value } : v))} /><Button type="button" variant="ghost" aria-label={`${T("Remover meta", "Remove goal", "Eliminar meta")} ${i + 1}`} onClick={() => field("goals", value.goals.filter((_, j) => j !== i))}>×</Button></div>
      </div>)}
      <datalist id="professional-plan-tests">{testOptions.map(t => <option key={t} value={t} />)}</datalist>
      {value.goals.length < 3 && <Button type="button" size="sm" variant="outline" onClick={() => field("goals", [...value.goals, { goal: "", test: "" }])}>{T("Adicionar meta", "Add goal", "Añadir meta")}</Button>}
      <label className="block text-xs">{T("Encaminhamentos", "Referrals", "Derivaciones")}<Textarea className="mt-1" value={value.referrals || ""} onChange={e => field("referrals", e.target.value)} rows={2} /></label>
      <label className="block text-xs">{T("Data de reavaliação", "Reassessment date", "Fecha de reevaluación")}<Input className="mt-1" type="date" value={value.reassessDate || ""} onChange={e => field("reassessDate", e.target.value)} /></label>
    </div>
  </details>;
}