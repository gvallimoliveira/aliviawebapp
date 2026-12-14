import { useLanguage } from "@/contexts/LanguageContext";
import { useClinic } from "@/contexts/ClinicContext";
import { usePlanStatus } from "@/lib/planStatus";
import { PRO_HOME, tri } from "@/constants/proHomeTexts";

/** Informação do plano dentro do menu superior; nunca um segundo seletor PRO. */
export default function PlanMenu() {
  const { t, language } = useLanguage();
  const { activeContext, activeClinic } = useClinic();
  const published = usePlanStatus();
  const inClinic = activeContext === "clinic" && !!activeClinic;
  if (!inClinic && activeContext !== "professional") return null;

  const fromPanel = published && (inClinic
    ? published.scope === `clinic:${activeClinic!.clinic_id}`
    : published.scope.startsWith("solo:")) ? published : null;
  const title = fromPanel?.title ?? (inClinic
    ? `Aliv.iA Clinic — ${activeClinic!.clinic_name}`
    : t("pro.plan_title"));
  const status = fromPanel?.status ?? (inClinic
    ? activeClinic!.subscription_status === "trialing" ? tri(PRO_HOME.planTrial, language)
      : activeClinic!.subscription_status === "active" ? t("dashboard.active") : null
    : null);
  const renews = fromPanel?.renewsAt
    ? tri(PRO_HOME.planRenews, language).replace("{date}", new Date(fromPanel.renewsAt).toLocaleDateString(language === "pt" ? "pt-BR" : language === "es" ? "es-ES" : "en-US"))
    : null;

  return (
    <div data-testid="plan-menu" className="mx-3 mb-1 rounded-lg border border-border/60 px-3 py-2">
      <p className="text-xs font-semibold text-foreground">{title}</p>
      {(status || renews) && <p className="mt-0.5 text-xs text-muted-foreground">{[status, renews].filter(Boolean).join(" · ")}</p>}
    </div>
  );
}
