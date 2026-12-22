import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { STEPS_STEPS, STEPS_MAINTENANCE } from "@/lib/stepsPhase";
import { PLAN_GOAL_LIMIT, type ProfessionalPlan } from "@/lib/professionalPlan";
import type { GoalSuggestion } from "@/lib/therapeuticGoals";

interface Props {
  value: ProfessionalPlan;
  onChange: (p: ProfessionalPlan) => void;
  language: string;
  /** Tests actually recorded in this assessment, offered as suggestions; free text stays allowed. */
  testOptions?: string[];
  /** Objetivos ancorados nos achados desta avaliação; nenhum vem marcado. */
  suggestions?: GoalSuggestion[];
  /** Valor atual do campo que originou a meta, para mostrar ao lado dela. */
  findingOf?: (ref: string) => string;
}

export default function ProfessionalPlanFields({ value, onChange, language, testOptions = [], suggestions = [], findingOf }: Props) {
  const lang = language === "en" ? "en" : language === "es" ? "es" : "pt";
  const T = (pt: string, en: string, es: string) => lang === "pt" ? pt : lang === "es" ? es : en;
  const field = (key: keyof ProfessionalPlan, v: unknown) => onChange({ ...value, [key]: v });
  const full = value.goals.length >= PLAN_GOAL_LIMIT;
  const chosen = (ref: string) => value.goals.some(g => g.ref === ref);
  const toggle = (s: GoalSuggestion) => {
    if (chosen(s.ref)) field("goals", value.goals.filter(g => g.ref !== s.ref));
    else if (!full) field("goals", [...value.goals, { goal: s.goal, test: s.test, ref: s.ref }]);
  };
  return <details className="rounded-lg border border-border p-3" data-testid="professional-plan-fields">
    <summary className="cursor-pointer text-sm font-medium">
      {T("Plano · opcional", "Plan · optional", "Plan · opcional")}
      {suggestions.length > 0 && <span className="ml-2 text-xs font-normal text-muted-foreground" data-testid="plan-suggestion-count">
        {T(`${suggestions.length} ${suggestions.length === 1 ? "objetivo sugerido" : "objetivos sugeridos"} pelos achados`, `${suggestions.length} ${suggestions.length === 1 ? "goal" : "goals"} suggested by the findings`, `${suggestions.length} ${suggestions.length === 1 ? "objetivo sugerido" : "objetivos sugeridos"} por los hallazgos`)}
      </span>}
    </summary>
    <div className="mt-3 space-y-3">
      <p className="text-xs text-muted-foreground">{T("Defina o plano desta avaliação. A fase anotada aqui não altera o degrau STEPS do paciente.", "Define this assessment plan. The phase recorded here does not change the patient's STEPS step.", "Defina el plan de esta evaluación. La fase anotada aquí no cambia el escalón STEPS del paciente.")}</p>
      <label className="block text-xs">{T("Fase do plano", "Plan phase", "Fase del plan")}
        <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={value.phase || ""} onChange={e => field("phase", e.target.value)}>
          <option value="">{T("Selecionar", "Select", "Seleccionar")}</option>
          {[...STEPS_STEPS, STEPS_MAINTENANCE].map(s => <option key={s.step} value={s.step}>{s.technical[lang]}</option>)}
        </select>
      </label>

      {suggestions.length > 0 && <div className="rounded-md border border-border/70 p-2.5" data-testid="plan-goal-suggestions">
        <p className="text-xs font-medium">{T("Objetivos sugeridos pelos achados", "Goals suggested by the findings", "Objetivos sugeridos por los hallazgos")}</p>
        <p className="mb-2 text-[11px] text-muted-foreground">{T(`Marque os que valem para este paciente (até ${PLAN_GOAL_LIMIT}). Só os marcados vão ao relatório; o texto pode ser editado abaixo.`, `Tick the ones that apply to this patient (up to ${PLAN_GOAL_LIMIT}). Only ticked goals go to the report; the wording can be edited below.`, `Marque los que valen para este paciente (hasta ${PLAN_GOAL_LIMIT}). Solo los marcados van al informe; el texto puede editarse abajo.`)}</p>
        <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {suggestions.map(s => {
            const on = chosen(s.ref);
            return <li key={s.ref}>
              <label className={`flex items-start gap-2 text-sm ${!on && full ? "opacity-50" : "cursor-pointer"}`}>
                <Checkbox className="mt-0.5" checked={on} disabled={!on && full} onCheckedChange={() => toggle(s)} aria-label={s.goal} />
                <span className="min-w-0 break-words">{s.goal}<span className="block text-xs text-muted-foreground">{s.test}: {s.value}</span></span>
              </label>
            </li>;
          })}
        </ul>
      </div>}

      {value.goals.map((g, i) => {
        const finding = g.ref && findingOf ? findingOf(g.ref) : "";
        return <div key={i} className="space-y-1">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input aria-label={`${T("Meta funcional", "Functional goal", "Meta funcional")} ${i + 1}`} placeholder={T("Meta funcional", "Functional goal", "Meta funcional")} value={g.goal} onChange={e => field("goals", value.goals.map((v, j) => j === i ? { ...v, goal: e.target.value } : v))} />
            <div className="flex gap-1"><Input aria-label={`${T("Teste de acompanhamento", "Monitoring test", "Prueba de seguimiento")} ${i + 1}`} list="professional-plan-tests" placeholder={T("Teste que mede a meta", "Test measuring the goal", "Prueba que mide la meta")} value={g.test} onChange={e => field("goals", value.goals.map((v, j) => j === i ? { ...v, test: e.target.value } : v))} /><Button type="button" variant="ghost" aria-label={`${T("Remover meta", "Remove goal", "Eliminar meta")} ${i + 1}`} onClick={() => field("goals", value.goals.filter((_, j) => j !== i))}>×</Button></div>
          </div>
          {finding && <p className="text-[11px] text-muted-foreground" data-testid={`plan-goal-finding-${i}`}>{T("Valor nesta avaliação", "Value in this assessment", "Valor en esta evaluación")}: {finding}</p>}
        </div>;
      })}
      <datalist id="professional-plan-tests">{testOptions.map(t => <option key={t} value={t} />)}</datalist>
      {!full && <Button type="button" size="sm" variant="outline" onClick={() => field("goals", [...value.goals, { goal: "", test: "" }])}>{T("Adicionar meta", "Add goal", "Añadir meta")}</Button>}
      <label className="block text-xs">{T("Encaminhamentos", "Referrals", "Derivaciones")}<Textarea className="mt-1" value={value.referrals || ""} onChange={e => field("referrals", e.target.value)} rows={2} /></label>
      <label className="block text-xs">{T("Data de reavaliação", "Reassessment date", "Fecha de reevaluación")}<Input className="mt-1" type="date" value={value.reassessDate || ""} onChange={e => field("reassessDate", e.target.value)} /></label>
    </div>
  </details>;
}
