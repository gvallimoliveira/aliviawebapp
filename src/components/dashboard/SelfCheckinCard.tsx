import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, ChevronDown, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { localISODate, addIsoDays } from "@/lib/periodization";
import { SELF_CHECKIN_KEYS, canSaveSelfCheckin, selfCheckinAnswers, type SelfCheckinKey } from "@/lib/selfCheckin";
import PainSignalNotice from "@/components/periodization/PainSignalNotice";
import CrisisProtocol from "@/components/periodization/CrisisProtocol";
import CheckinScaleGroups from "@/components/periodization/CheckinScaleGroups";
import SelfCheckinHistory from "@/components/periodization/SelfCheckinHistory";

type Lang = "pt" | "en" | "es";
const SCALES: Record<Lang, Record<SelfCheckinKey, [string, string, string]>> = {
  pt: {
    pain: ["Dor na região da queixa", "Sem dor", "Pior dor"],
    soreness: ["Dor muscular do esforço", "Nenhuma", "Muita"],
    sleep: ["Qualidade do sono", "Muito ruim", "Excelente"],
    stress: ["Estresse", "Tranquilo", "Muito estressado"],
    fatigue: ["Cansaço geral", "Descansado", "Exausto"],
    readiness: ["Sensação de recuperação", "Nada recuperado", "Totalmente recuperado"],
  },
  en: {
    pain: ["Pain in the affected area", "No pain", "Worst pain"],
    soreness: ["Muscle soreness from effort", "None", "A lot"],
    sleep: ["Sleep quality", "Very poor", "Excellent"],
    stress: ["Stress", "Calm", "Very stressed"],
    fatigue: ["General tiredness", "Rested", "Exhausted"],
    readiness: ["Feeling of recovery", "Not recovered", "Fully recovered"],
  },
  es: {
    pain: ["Dolor en la zona de la queja", "Sin dolor", "Peor dolor"],
    soreness: ["Dolor muscular del esfuerzo", "Ninguno", "Mucho"],
    sleep: ["Calidad del sueño", "Muy mala", "Excelente"],
    stress: ["Estrés", "Tranquilo", "Muy estresado"],
    fatigue: ["Cansancio general", "Descansado", "Agotado"],
    readiness: ["Sensación de recuperación", "Nada recuperado", "Totalmente recuperado"],
  },
};
const GUIDANCE: Record<Lang, { title: string; pending: string }> = {
  pt: { title: "Orientação de hoje", pending: "Responda ao check-in acima para receber a orientação de hoje." },
  en: { title: "Today's guidance", pending: "Answer the check-in above to receive today's guidance." },
  es: { title: "Orientación de hoy", pending: "Responde al check-in de arriba para recibir la orientación de hoy." },
};
const UI: Record<Lang, { title: string; done: string; pending: string; save: string; edit: string; needPain: string; error: string; intro: string }> = {
  pt: { title: "Check-in do dia", done: "Respondido hoje", pending: "Pendente", save: "Salvar e ver a orientação de hoje", edit: "Ajustar respostas de hoje", needPain: "Arraste a escala de dor para registrar o dia.", error: "Não foi possível salvar agora. Tente novamente.", intro: "Leva menos de um minuto. Ao salvar, você recebe a orientação de hoje para os seus exercícios." },
  en: { title: "Daily check-in", done: "Answered today", pending: "Pending", save: "Save and see today's guidance", edit: "Adjust today's answers", needPain: "Drag the pain scale to record the day.", error: "Could not save right now. Please try again.", intro: "It takes less than a minute. When you save, you get today's guidance for your exercises." },
  es: { title: "Check-in del día", done: "Respondido hoy", pending: "Pendiente", save: "Guardar y ver la orientación de hoy", edit: "Ajustar las respuestas de hoy", needPain: "Arrastra la escala de dolor para registrar el día.", error: "No se pudo guardar ahora. Inténtalo de nuevo.", intro: "Toma menos de un minuto. Al guardar, recibes la orientación de hoy para tus ejercicios." },
};

/** Check-in diário com orientação imediata para quem não tem fisioterapeuta vinculado (Premium). */
const SelfCheckinCard = ({ subscription = false }: { subscription?: boolean }) => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const lang: Lang = language === "en" || language === "es" ? language : "pt";
  const ui = UI[lang];
  const today = localISODate();
  const queryClient = useQueryClient();
  const queryKey = ["self-checkins", user?.id, today];

  const { data: history = [], isLoading } = useQuery({
    queryKey,
    enabled: !!user?.id,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("self_checkins")
        .select("checkin_date, pain, soreness, sleep, stress, fatigue, readiness")
        .eq("user_id", user.id)
        .gte("checkin_date", addIsoDays(today, -29))
        .order("checkin_date", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  // Pausa longa: registros de antes da janela carregada só mudam a frase de "primeiro registro".
  const { data: hadEarlier = false } = useQuery({
    queryKey: ["self-checkins-earlier", user?.id, today],
    enabled: !!user?.id,
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase.from("self_checkins").select("checkin_date").eq("user_id", user.id)
        .lt("checkin_date", addIsoDays(today, -29)).not("pain", "is", null).limit(1);
      return !!data?.length;
    },
  });

  const todayRow = history.find((r) => r.checkin_date === today) ?? null;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [painTouched, setPainTouched] = useState(false);
  // Escala sem resposta fica fora do objeto: nada nasce em 5 nem é salvo sem ter sido arrastado.
  const [values, setValues] = useState<Record<string, number>>({});

  useEffect(() => {
    const preset: Record<string, number> = {};
    SELF_CHECKIN_KEYS.forEach((k) => { const v = todayRow?.[k]; if (typeof v === "number") preset[k] = v; });
    setValues(preset);
    setPainTouched(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayRow?.checkin_date, isLoading]);
  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Authentication required");
      const row = { user_id: user.id, checkin_date: today, updated_at: new Date().toISOString() } as Record<string, unknown>;
      Object.assign(row, selfCheckinAnswers(values));
      const { error } = await supabase.from("self_checkins").upsert(row as never, { onConflict: "user_id,checkin_date" });
      if (error) throw error;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey }); setEditing(false); setOpen(false); },
  });

  if (!user || isLoading) return null;
  const answered = !!todayRow && !editing;
  const canSave = canSaveSelfCheckin({ answeredToday: !!todayRow, painTouched });

  const guidance = (
    <section aria-label={GUIDANCE[lang].title} className="space-y-2" data-testid="self-guidance">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{GUIDANCE[lang].title}</h2>
        <SelfCheckinHistory history={history} today={today} subscription={subscription} />
      </div>
      {todayRow ? <PainSignalNotice history={history} today={today} self resumed={hadEarlier} /> : (
        <p className="text-sm text-muted-foreground">{GUIDANCE[lang].pending}</p>
      )}
    </section>
  );
  const checkin = (
    <Card data-testid="self-checkin" key="checkin">
      <Button
        variant="ghost"
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-auto flex items-center justify-between gap-2 px-4 py-3 text-left whitespace-normal"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Activity className="h-4 w-4 text-primary" />
          {ui.title}
        </span>
        <span className="flex items-center gap-2 shrink-0">
          <Badge variant={todayRow ? "secondary" : "outline"} className="text-[10px]">{todayRow ? ui.done : ui.pending}</Badge>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </Button>
      {open && (
        <CardContent className="pt-0 space-y-4">
          {answered ? (
            <>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>{ui.edit}</Button>
                <CrisisProtocol />
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">{ui.intro}</p>
              <CheckinScaleGroups renderScale={(k) => {
                const [label, low, high] = SCALES[lang][k];
                const unset = typeof values[k] !== "number";
                return (
                  <div key={k} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-foreground">{label}</span>
                      <Badge variant="outline" className="shrink-0 text-xs">{unset ? "—" : values[k]}</Badge>
                    </div>
                    <Slider
                      compact min={1} max={10} step={1} dragOnly aria-label={label}
                      className={unset ? "opacity-50" : undefined}
                      value={[values[k] ?? 5]}
                      onValueChange={([v]) => { if (k === "pain") setPainTouched(true); setValues((prev) => ({ ...prev, [k]: v })); }}
                    />
                    <div className="flex justify-between gap-3 text-[10px] text-muted-foreground [&>span:last-child]:text-right">
                      <span><strong className="text-foreground">1</strong> · {low}</span>
                      <span>{high} · <strong className="text-foreground">10</strong></span>
                    </div>
                  </div>
                );
              }} />
              {!canSave && <p className="text-xs text-muted-foreground">{ui.needPain}</p>}
              {save.isError && <p className="text-xs text-destructive">{ui.error}</p>}
              <Button type="button" className="w-full rounded-xl gap-2" disabled={!canSave || save.isPending} onClick={() => save.mutate()}>
                {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {ui.save}
              </Button>
              <CrisisProtocol className="w-full" />
            </>
          )}
        </CardContent>
      )}
    </Card>
  );
  return <div className="space-y-4">{todayRow ? <>{guidance}{checkin}</> : <>{checkin}{guidance}</>}</div>;
};

export default SelfCheckinCard;
