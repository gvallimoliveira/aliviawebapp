import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AI_CREDIT_REFRESH } from "@/lib/aiCreditPolicy";
import { useClinic } from "@/contexts/ClinicContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, Clock, Crown, Lock, Sparkles } from "lucide-react";
import { CLINIC_TRIAL_DAYS, clinicTrialTiming } from "@/lib/clinicTrial";

const purgeDateOf = (startedAt?: string | null) =>
  startedAt ? new Date(new Date(startedAt).getTime() + (CLINIC_TRIAL_DAYS + 7) * 86400000).toLocaleDateString("pt-BR") : null;
import ClinicSubscriptionPlans from "./ClinicSubscriptionPlans";

const TRIAL_DAYS = CLINIC_TRIAL_DAYS;

export const useClinicTrial = () => {
  const { activeClinic } = useClinic();

  return useMemo(() => {
    if (!activeClinic) return { daysLeft: 0, daysUsed: 0, isTrialActive: false, isTrialExpired: false, hasSubscription: false };

    const hasSubscription = activeClinic.subscription_status === "active";
    if (hasSubscription) return { daysLeft: TRIAL_DAYS, daysUsed: 0, isTrialActive: false, isTrialExpired: false, hasSubscription: true };

    const isTrialing = activeClinic.subscription_status === "trialing";
    if (!isTrialing) return { daysLeft: 0, daysUsed: 0, isTrialActive: false, isTrialExpired: false, hasSubscription: false };

    const { daysUsed, daysLeft } = clinicTrialTiming(activeClinic.trial_started_at || activeClinic.created_at);
    const isTrialActive = daysLeft > 0;
    const isTrialExpired = daysLeft === 0;

    return { daysLeft, daysUsed, isTrialActive, isTrialExpired, hasSubscription: false };
  }, [activeClinic]);
};

const ClinicTrialBanner = () => {
  const [showPlans, setShowPlans] = useState(false);
  const { activeClinic, isClinicOwner, setActiveContext, availableContextsCount } = useClinic();
  const { daysLeft, daysUsed, isTrialActive, isTrialExpired, hasSubscription } = useClinicTrial();
  const { user } = useAuth();
  // Use the same server-owned designated-admin + clinic gate as the showcase importer.
  // This only corrects retention messaging; it never changes trial access or billing.
  const { data: isShowcaseOwner = false, isSuccess: retentionChecked } = useQuery({
    queryKey: ["clinic-showcase-retention", user?.id, activeClinic?.clinic_id],
    enabled: Boolean(user?.id && activeClinic?.clinic_id && !hasSubscription),
    queryFn: async () => {
      if (!user?.id || !activeClinic?.clinic_id) return false;
      const { data, error } = await supabase.rpc("can_manage_demo_patients", {
        _actor: user.id, _clinic: activeClinic.clinic_id,
      });
      if (error) throw error;
      return data === true;
    },
  });
  const [credits, setCredits] = useState<{ used: number; included: number } | null>(null);
  useEffect(() => {
    if (!user?.id || hasSubscription) return;
    let alive = true;
    const load = async () => {
      const { data } = await supabase.rpc("get_user_credit_status", { _user_id: user.id });
      const s = data as { clinic_trial?: boolean; used?: number; included?: number } | null;
      if (alive) setCredits(s?.clinic_trial ? { used: Number(s.used ?? 0), included: Number(s.included ?? 20) } : null);
    };
    void load();
    window.addEventListener(AI_CREDIT_REFRESH, load);
    return () => { alive = false; window.removeEventListener(AI_CREDIT_REFRESH, load); };
  }, [user?.id, hasSubscription, activeClinic?.clinic_id]);

  if (!activeClinic || hasSubscription) return null;

  const progressPercent = Math.min(100, (daysUsed / TRIAL_DAYS) * 100);

  if (isTrialExpired) {
    // Terapeuta/secretária não pode reativar — orienta a trocar de perfil em vez de oferecer assinatura.
    if (!isClinicOwner) {
      return (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/30 overflow-hidden relative">
          <CardContent className="py-6 space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/10 shrink-0">
                <AlertTriangle className="h-6 w-6 text-amber-600" />
              </div>
              <div className="flex-1 space-y-1">
                <h3 className="text-lg font-bold text-foreground">
                  Esta clínica está com o acesso pausado
                </h3>
                <p className="text-sm text-muted-foreground">
                  O proprietário precisa reativar a assinatura do Aliv.iA Clinic para liberar
                  novamente os recursos da clínica. Sua conta Aliv.iA continua ativa — você pode
                  trocar para seu perfil pessoal ou profissional enquanto isso.
                </p>
              </div>
            </div>
            {availableContextsCount > 1 && (
              <Button
                variant="outline"
                className="w-full rounded-xl"
                onClick={() => setActiveContext("personal")}
              >
                Ir para minha conta pessoal
              </Button>
            )}
          </CardContent>
        </Card>
      );
    }
    return (
      <Card className="border-destructive/50 bg-gradient-to-br from-destructive/5 via-background to-destructive/10 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-24 h-24 bg-destructive/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <CardContent className="py-6 space-y-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 shrink-0">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <div className="flex-1 space-y-1">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                Período de teste encerrado
                <Badge variant="destructive" className="text-[10px]">Expirado</Badge>
              </h3>
              <p className="text-sm text-muted-foreground">
                Seu trial de {TRIAL_DAYS} dias do Aliv.iA Clinic terminou. Assine agora para continuar usando todas as funcionalidades da clínica.
              </p>
              {retentionChecked && !isShowcaseOwner && <p className="text-xs font-medium text-destructive">
                Sem assinatura, os dados da clínica serão excluídos definitivamente{purgeDateOf(activeClinic.trial_started_at || activeClinic.created_at) ? ` em ${purgeDateOf(activeClinic.trial_started_at || activeClinic.created_at)}` : " 7 dias após o fim do teste"}.
              </p>}
            </div>
          </div>
        </CardContent>
        <div className="px-4 pb-6 sm:px-6"><ClinicSubscriptionPlans /></div>
      </Card>
    );
  }

  if (!isTrialActive) return null;

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-background to-primary/10 overflow-hidden relative">
      <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <CardContent className="py-5 space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 shrink-0">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              Teste gratuito
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-200 text-[10px] px-1.5">
                Ativo
              </Badge>
            </h3>
            <div className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
              <Clock className="h-3.5 w-3.5" />
              {daysLeft} {daysLeft === 1 ? "dia restante" : "dias restantes"}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Progresso do trial</span>
            <span className="font-medium text-foreground">{daysUsed}/{TRIAL_DAYS} dias</span>
          </div>
          <Progress value={progressPercent} className="h-2" />
        </div>

        {credits && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Créditos de IA da equipe</span>
              <span className="font-medium text-foreground">
                {credits.used.toFixed(1)}/{credits.included} usados · {Math.max(credits.included - credits.used, 0).toFixed(0)} restantes
              </span>
            </div>
            <Progress value={credits.included > 0 ? Math.min(100, (credits.used / credits.included) * 100) : 0} className="h-2" />
            <p className="text-[11px] text-muted-foreground">
              {credits.used >= credits.included
                ? "Créditos do teste esgotados. Assine para liberar a franquia completa do plano."
                : `${credits.included} créditos de IA inclusos no teste para toda a equipe. A franquia completa do plano é liberada ao assinar.`}
            </p>
          </div>
        )}

        {retentionChecked && !isShowcaseOwner && <p className={daysLeft <= 1 ? "text-xs font-medium text-destructive" : "text-[11px] text-muted-foreground"}>
          Regra do teste: sem assinatura, os dados da clínica são excluídos 7 dias após o fim do teste{purgeDateOf(activeClinic.trial_started_at || activeClinic.created_at) ? ` (${purgeDateOf(activeClinic.trial_started_at || activeClinic.created_at)})` : ""}.
        </p>}

        {daysLeft <= 5 && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-200/50">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <p className="text-xs text-amber-700">
              {daysLeft <= 2
                ? "⚡ Últimos dias! Assine agora e não perca o acesso às funcionalidades da sua clínica."
                : "Seu trial está acabando. Garanta a continuidade assinando antes que expire."}
            </p>
          </div>
        )}

        {isClinicOwner && <Button onClick={() => setShowPlans((value) => !value)} variant={daysLeft <= 5 ? "default" : "outline"} className="w-full gap-2 rounded-xl" size="sm">
          <Crown className="h-4 w-4" />
          {daysLeft <= 5 ? "Assinar agora — não perca o acesso" : "Assinar Aliv.iA Clinic"}
        </Button>}
      </CardContent>
      {showPlans && isClinicOwner && <div className="px-4 pb-6 sm:px-6"><ClinicSubscriptionPlans /></div>}
    </Card>
  );
};

/** Overlay that blocks clinic features when trial is expired.
 *  Must be placed inside a parent with `relative` positioning. Uses fixed-style
 *  full-cover absolute positioning + high z-index + pointer-events-auto to
 *  guarantee that the underlying content cannot be interacted with. */
export const ClinicTrialBlockOverlay = () => {
  const { isTrialExpired, hasSubscription } = useClinicTrial();
  const { activeClinic, isClinicOwner, setActiveContext, availableContextsCount } = useClinic();

  if (!activeClinic || hasSubscription || !isTrialExpired) return null;

  const ownerView = isClinicOwner;

  return (
    <div
      className="absolute inset-0 z-50 bg-background/85 backdrop-blur-sm rounded-xl flex items-center justify-center pointer-events-auto min-h-[280px]"
      onClickCapture={(e) => {
        // Allow only clicks on the "Assinar agora" / "Trocar perfil" CTA inside this overlay
        const target = e.target as HTMLElement;
        if (!target.closest("[data-trial-cta]")) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
      role="alertdialog"
      aria-label="Trial expirado"
    >
      <div className="text-center space-y-4 max-w-sm px-6 py-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
          <Lock className="h-7 w-7 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-bold text-foreground">
          {ownerView ? "Trial expirado" : "Clínica com acesso pausado"}
        </h3>
        <p className="text-sm text-muted-foreground">
          {ownerView
            ? `O período de teste de ${TRIAL_DAYS} dias terminou. Assine para desbloquear todas as funcionalidades da clínica.`
            : "O proprietário precisa reativar a assinatura. Sua conta Aliv.iA continua ativa — você pode usar seu perfil pessoal enquanto isso."}
        </p>
        {ownerView ? (
          <Button data-trial-cta onClick={() => document.getElementById("clinic-subscription-plans")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="gap-2 rounded-xl">
            <Crown className="h-4 w-4" />
            Assinar agora
          </Button>
        ) : (
          availableContextsCount > 1 && (
            <Button
              data-trial-cta
              variant="outline"
              onClick={() => setActiveContext("personal")}
              className="rounded-xl"
            >
              Ir para minha conta pessoal
            </Button>
          )
        )}
      </div>
    </div>
  );
};

export default ClinicTrialBanner;
