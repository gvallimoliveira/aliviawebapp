import { useState } from "react";
import { BarChart3, LockKeyhole } from "lucide-react";
import { Line, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildSelfHistory, historySelection, historyWindows, type HistoryWindow, type SelfHistoryRow } from "@/lib/selfCheckinHistory";
import type { SelfCheckinKey } from "@/lib/selfCheckin";

const COPY = {
  pt: { title: "Histórico do check-in", open: "Ver tendências e histórico", days: "dias", symptoms: "Sintomas e esforço · menor é melhor", recovery: "Recuperação · maior é melhor", empty: "Nenhuma resposta neste período.", note: "Notas de 1 a 10. Dias sem resposta ficam em branco. Coincidências entre curvas não comprovam causa.", locked: "No avulso: últimos 7 dias, uma escala por vez. A assinatura inclui 15 e 30 dias e comparação entre escalas.", labels: { pain: "Dor da queixa", soreness: "Dor muscular", fatigue: "Cansaço", stress: "Estresse", sleep: "Sono", readiness: "Recuperação" } },
  en: { title: "Check-in history", open: "View trends and history", days: "days", symptoms: "Symptoms and effort · lower is better", recovery: "Recovery · higher is better", empty: "No responses in this period.", note: "Scores from 1 to 10. Unanswered days remain blank. Matching curves do not prove causation.", locked: "Single purchase: last 7 days, one scale at a time. Subscription includes 15 and 30 days and scale comparisons.", labels: { pain: "Affected-area pain", soreness: "Muscle soreness", fatigue: "Tiredness", stress: "Stress", sleep: "Sleep", readiness: "Recovery" } },
  es: { title: "Historial del check-in", open: "Ver tendencias e historial", days: "días", symptoms: "Síntomas y esfuerzo · menor es mejor", recovery: "Recuperación · mayor es mejor", empty: "Sin respuestas en este período.", note: "Notas de 1 a 10. Los días sin respuesta quedan vacíos. Coincidencias entre curvas no prueban causalidad.", locked: "Compra única: últimos 7 días, una escala a la vez. La suscripción incluye 15 y 30 días y comparación entre escalas.", labels: { pain: "Dolor de la queja", soreness: "Dolor muscular", fatigue: "Cansancio", stress: "Estrés", sleep: "Sueño", readiness: "Recuperación" } },
};
const groups: SelfCheckinKey[][] = [["pain", "soreness", "fatigue", "stress"], ["sleep", "readiness"]];
const color: Record<SelfCheckinKey, string> = { pain: "hsl(var(--chart-1))", soreness: "hsl(var(--chart-2))", fatigue: "hsl(var(--chart-3))", stress: "hsl(var(--chart-4))", sleep: "hsl(var(--chart-5))", readiness: "hsl(var(--chart-6))" };
export default function SelfCheckinHistory({ history, today, subscription = false }: { history: SelfHistoryRow[]; today: string; subscription?: boolean }) {
  const { language } = useLanguage();
  const lang = language === "en" || language === "es" ? language : "pt";
  const ui = COPY[lang];
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<HistoryWindow>(7);
  const [keys, setKeys] = useState<SelfCheckinKey[]>(["pain"]);
  const selected = subscription ? keys : keys.slice(0, 1);
  const window = historyWindows(subscription).includes(days) ? days : 7;
  const points = buildSelfHistory(history, today, window, subscription);
  const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(lang, { day: "2-digit", month: "2-digit" });
  return <>
    <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}><BarChart3 className="h-4 w-4" />{ui.open}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-6"><DialogTitle>{ui.title}</DialogTitle><DialogDescription>{ui.note}</DialogDescription></DialogHeader>
        <div className="flex gap-2" aria-label={ui.days}>{([7, 15, 30] as const).map(n => <Button key={n} type="button" size="sm" variant={window === n ? "default" : "outline"} aria-pressed={window === n} disabled={!historyWindows(subscription).includes(n)} onClick={() => setDays(n)}>{n} {ui.days}{!subscription && n !== 7 && <LockKeyhole className="ml-1 h-3 w-3" />}</Button>)}</div>
        {!subscription && <p className="text-xs text-muted-foreground">{ui.locked}</p>}
        {groups.map((group, index) => <section key={index} className="space-y-3">
          <h3 className="text-sm font-medium">{index === 0 ? ui.symptoms : ui.recovery}</h3>
          <div className="flex flex-wrap gap-2">{group.map(key => <Button key={key} type="button" size="sm" variant={selected.includes(key) ? "secondary" : "outline"} aria-pressed={selected.includes(key)} onClick={() => setKeys(historySelection(selected, key, subscription))}>{ui.labels[key]}</Button>)}</div>
          {group.some(k => selected.includes(k)) && (points.some(p => group.some(k => selected.includes(k) && p[k] != null)) ? <div className="h-52 w-full min-w-0" role="img" aria-label={`${ui.title}: ${group.filter(k => selected.includes(k)).map(k => ui.labels[k]).join(", ")}`}>
            <ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: -22 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="checkin_date" tickFormatter={formatDate} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} minTickGap={24} />
              <YAxis domain={[1, 10]} ticks={[1, 4, 7, 10]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip labelFormatter={v => formatDate(String(v))} contentStyle={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
              {group.filter(k => selected.includes(k)).map(key => <Line key={key} type="linear" dataKey={key} name={ui.labels[key]} stroke={color[key]} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />)}
            </LineChart></ResponsiveContainer>
          </div> : <p className="py-8 text-center text-sm text-muted-foreground">{ui.empty}</p>)}
        </section>)}
      </DialogContent>
    </Dialog>
  </>;
}