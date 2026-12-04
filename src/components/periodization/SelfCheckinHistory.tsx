import { useState } from "react";
import QuarterlyCancelNotice from "@/components/QuarterlyCancelNotice";
import { BarChart3, ChevronDown, Loader2, LockKeyhole } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Line, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { buildSelfHistory, historySelection, historyWindows, requestHistoryWindow, type HistoryWindow, type SelfHistoryRow } from "@/lib/selfCheckinHistory";
import type { SelfCheckinKey } from "@/lib/selfCheckin";

const COPY = {
  pt: { title: "Histórico do check-in", open: "Ver tendências e histórico", days: "dias", symptoms: "Sintomas e esforço · menor é melhor", recovery: "Recuperação · maior é melhor", empty: "Nenhuma resposta neste período.", note: "Notas de 1 a 10. Dias sem resposta ficam em branco. Coincidências entre curvas não comprovam causa.", locked: "No avulso: últimos 7 dias, uma escala por vez. A assinatura inclui 15 e 30 dias e comparação entre escalas.", labels: { pain: "Dor da queixa", soreness: "Dor muscular", fatigue: "Cansaço", stress: "Estresse", sleep: "Sono", readiness: "Recuperação" } },
  en: { title: "Check-in history", open: "View trends and history", days: "days", symptoms: "Symptoms and effort · lower is better", recovery: "Recovery · higher is better", empty: "No responses in this period.", note: "Scores from 1 to 10. Unanswered days remain blank. Matching curves do not prove causation.", locked: "Single purchase: last 7 days, one scale at a time. Subscription includes 15 and 30 days and scale comparisons.", labels: { pain: "Affected-area pain", soreness: "Muscle soreness", fatigue: "Tiredness", stress: "Stress", sleep: "Sleep", readiness: "Recovery" } },
  es: { title: "Historial del check-in", open: "Ver tendencias e historial", days: "días", symptoms: "Síntomas y esfuerzo · menor es mejor", recovery: "Recuperación · mayor es mejor", empty: "Sin respuestas en este período.", note: "Notas de 1 a 10. Los días sin respuesta quedan vacíos. Coincidencias entre curvas no prueban causalidad.", locked: "Compra única: últimos 7 días, una escala a la vez. La suscripción incluye 15 y 30 días y comparación entre escalas.", labels: { pain: "Dolor de la queja", soreness: "Dolor muscular", fatigue: "Cansancio", stress: "Estrés", sleep: "Sueño", readiness: "Recuperación" } },
};
const groups: SelfCheckinKey[][] = [["pain", "soreness", "fatigue", "stress"], ["sleep", "readiness"]];
const UPGRADE = {
  pt: { title: "Veja além dos últimos 7 dias", action: "Conhecer plano trimestral", benefit: "Histórico de até 30 dias e comparação entre dor, sono, estresse e recuperação.", pending: "R$ 197 a cada 3 meses, no cartão. Inclui até 6 avaliações completas por período.", subscribe: "Assinar plano trimestral", error: "Não foi possível abrir o pagamento agora. Tente novamente.", preserved: "Suas respostas anteriores continuam salvas. Seu acesso avulso não muda." },
  en: { title: "See beyond the last 7 days", action: "Explore the quarterly plan", benefit: "Up to 30 days of history and comparisons between pain, sleep, stress and recovery.", pending: "R$ 197 every 3 months, by card. Includes up to 6 complete assessments per period.", subscribe: "Subscribe to the quarterly plan", error: "We could not open the payment page now. Please try again.", preserved: "Your earlier responses remain saved. Your single-purchase access stays unchanged." },
  es: { title: "Mira más allá de los últimos 7 días", action: "Conocer el plan trimestral", benefit: "Hasta 30 días de historial y comparación entre dolor, sueño, estrés y recuperación.", pending: "R$ 197 cada 3 meses, con tarjeta. Incluye hasta 6 evaluaciones completas por período.", subscribe: "Suscribirme al plan trimestral", error: "No fue posible abrir el pago ahora. Inténtalo de nuevo.", preserved: "Tus respuestas anteriores siguen guardadas. Tu acceso de compra única no cambia." },
};
// Curves that coincide stay readable: the first is solid, the next ones are dashed over it and their points shrink into rings.
const DASH = [undefined, "8 6", "3 5", "12 4 3 4"];
const color: Record<SelfCheckinKey, string> = { pain: "hsl(var(--chart-1))", soreness: "hsl(var(--chart-2))", fatigue: "hsl(var(--chart-3))", stress: "hsl(var(--chart-4))", sleep: "hsl(var(--chart-5))", readiness: "hsl(var(--chart-6))" };
export default function SelfCheckinHistory({ history, today, subscription = false, accompanied = false }: { history: SelfHistoryRow[]; today: string; subscription?: boolean; accompanied?: boolean }) {
  const { language, t } = useLanguage();
  const lang = language === "en" || language === "es" ? language : "pt";
  const ui = COPY[lang];
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<HistoryWindow>(7);
  const [keys, setKeys] = useState<SelfCheckinKey[]>(["pain", "sleep"]);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showBenefits, setShowBenefits] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [subscribeError, setSubscribeError] = useState(false);
  // Same checkout as the other patient purchase screens; the charge only happens on the Stripe page.
  const subscribe = async () => {
    setSubscribing(true); setSubscribeError(false);
    try {
      const { data, error } = await supabase.functions.invoke("create-payment", { body: { payment_type: "quarterly" } });
      if (error || !data?.url) throw error ?? new Error("no url");
      globalThis.location.href = data.url;
    } catch {
      setSubscribeError(true); setSubscribing(false);
    }
  };
  const upgrade = UPGRADE[lang];
  const selected = subscription ? keys : keys.slice(0, 1);
  const window = historyWindows(subscription).includes(days) ? days : 7;
  const points = buildSelfHistory(history, today, window, subscription, accompanied);
  const todayScore = accompanied ? points.find(p => p.checkin_date === today)?.compositeReadiness : null;
  const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(lang, { day: "2-digit", month: "2-digit" });
  return <>
    <div className="flex flex-wrap items-center justify-end gap-3">
      {accompanied && <span className="text-sm font-medium text-foreground">{t('checkin.composite_today')}: {todayScore == null ? '—' : `${todayScore}%`}</span>}
      <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)}><BarChart3 className="h-4 w-4" />{ui.open}</Button>
    </div>
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) { setShowUpgrade(false); setShowBenefits(false); } }}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-3xl max-h-[90dvh] overflow-y-auto rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-6"><DialogTitle>{ui.title}</DialogTitle><DialogDescription>{ui.note}</DialogDescription></DialogHeader>
        <div className="flex flex-wrap gap-2" aria-label={ui.days}>{([7, 15, 30] as const).map(n => <Button key={n} type="button" size="sm" variant={window === n ? "default" : "outline"} aria-pressed={window === n} onClick={() => {
          const next = requestHistoryWindow(n, subscription);
          setDays(next.days); setShowUpgrade(next.showUpgrade); setShowBenefits(false);
        }}>{n} {ui.days}{!subscription && n !== 7 && <LockKeyhole className="ml-1 h-3 w-3" />}</Button>)}</div>
        {!subscription && <section className="space-y-2 border-l-2 border-primary pl-3" aria-label={upgrade.title}>
          <p className="text-xs text-muted-foreground">{ui.locked}</p>
          {showUpgrade && <p className="text-sm font-medium text-foreground" role="status">{upgrade.title}</p>}
          <Button type="button" variant="link" size="sm" className="h-auto max-w-full justify-start gap-2 whitespace-normal px-0 text-left" aria-expanded={showBenefits} aria-controls="self-history-upgrade" onClick={() => setShowBenefits(value => !value)}>
            {upgrade.action}<ChevronDown className={`h-4 w-4 shrink-0 ${showBenefits ? "rotate-180" : ""}`} />
          </Button>
          {showBenefits && <div id="self-history-upgrade" className="space-y-2 text-sm">
            <p className="text-foreground">{upgrade.benefit}</p>
            <p className="text-muted-foreground">{upgrade.pending}</p>
            <QuarterlyCancelNotice />
            <Button type="button" size="sm" className="gap-2" disabled={subscribing} onClick={subscribe}>{subscribing && <Loader2 className="h-4 w-4 animate-spin" />}{upgrade.subscribe}</Button>
            {subscribeError && <p className="text-xs text-destructive" role="alert">{upgrade.error}</p>}
            <p className="text-xs text-muted-foreground">{upgrade.preserved}</p>
          </div>}
        </section>}
        {groups.map((group, index) => <section key={index} className="space-y-3">
          <h3 className="text-sm font-medium">{index === 0 ? ui.symptoms : ui.recovery}</h3>
          <div className="flex flex-wrap gap-2">{group.map(key => <Button key={key} type="button" size="sm" className="gap-2" variant={selected.includes(key) ? "secondary" : "outline"} aria-pressed={selected.includes(key)} onClick={() => setKeys(historySelection(selected, key, subscription))}><span aria-hidden="true" data-testid={`history-legend-${key}`} className={`h-2.5 w-2.5 shrink-0 rounded-full ${selected.includes(key) ? "" : "opacity-40"}`} style={{ backgroundColor: color[key] }} />{ui.labels[key]}</Button>)}</div>
          {group.some(k => selected.includes(k)) && (points.some(p => group.some(k => selected.includes(k) && p[k] != null)) ? <div className="h-52 w-full min-w-0" role="img" aria-label={`${ui.title}: ${group.filter(k => selected.includes(k)).map(k => ui.labels[k]).join(", ")}`}>
            <ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: -22 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="checkin_date" tickFormatter={formatDate} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} minTickGap={24} />
              <YAxis domain={[1, 10]} ticks={[1, 4, 7, 10]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip labelFormatter={v => formatDate(String(v))} contentStyle={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
              {group.filter(k => selected.includes(k)).map((key, i, shown) => <Line key={key} type="linear" dataKey={key} name={ui.labels[key]} stroke={color[key]} strokeWidth={2} strokeDasharray={DASH[i]} dot={{ r: 2.5 + (shown.length - 1 - i) * 1.3, strokeDasharray: "none" }} connectNulls={false} isAnimationActive={false} />)}
            </LineChart></ResponsiveContainer>
          </div> : <p className="py-8 text-center text-sm text-muted-foreground">{ui.empty}</p>)}
        </section>)}
        {accompanied && <section className="space-y-3 border-t border-border pt-3">
          <h3 className="flex items-center gap-2 text-sm font-medium"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-primary" />{t('checkin.composite_title')} · 0–100%</h3>
          <p className="text-xs text-muted-foreground">{t('checkin.composite_note')}</p>
          {points.some(p => p.compositeReadiness != null) ? <div className="h-52 w-full min-w-0" role="img" aria-label={t('checkin.composite_title')}>
            <ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: -22 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="checkin_date" tickFormatter={formatDate} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} minTickGap={24} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
              <Tooltip labelFormatter={v => formatDate(String(v))} formatter={v => [`${v}%`, t('checkin.composite_title')]} contentStyle={{ background: "hsl(var(--background))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
              <Line type="linear" dataKey="compositeReadiness" name={t('checkin.composite_title')} stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
            </LineChart></ResponsiveContainer>
          </div> : <p className="py-8 text-center text-sm text-muted-foreground">{ui.empty}</p>}
        </section>}
      </DialogContent>
    </Dialog>
  </>;
}