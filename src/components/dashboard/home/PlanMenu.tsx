import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, ChevronDown, Crown, GraduationCap, Settings, Smartphone, Stethoscope } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import InstallAppDialog from "@/components/InstallAppDialog";
import { useLanguage } from "@/contexts/LanguageContext";
import { useClinic } from "@/contexts/ClinicContext";
import { usePlanStatus } from "@/lib/planStatus";
import { PRO_HOME, tri } from "@/constants/proHomeTexts";

/**
 * Selo do plano ao lado da saudação, com o contexto da conta (PRO, Clínica ou
 * Acadêmico). O menu reúne a situação do plano e os atalhos que ficavam no card
 * "Plano Profissional": instalar o aplicativo e editar o perfil profissional.
 */
export default function PlanMenu({ professional }: { professional?: any }) {
  const { t, language } = useLanguage();
  const { activeContext, activeClinic } = useClinic();
  const published = usePlanStatus();
  const [installOpen, setInstallOpen] = useState(false);

  const inClinic = activeContext === "clinic" && !!activeClinic;
  if (!inClinic && !(activeContext === "professional" && professional)) return null;

  const academic = professional?.active_profile_mode === "student" || (professional?.is_student && !professional?.is_partner);
  const annual = professional?.subscription_status === "active" && !!professional?.pro_access_expires_at;
  const monthly = professional?.subscription_status === "active" && !annual;

  const label = inClinic
    ? tri(PRO_HOME.planClinic, language)
    : academic ? tri(PRO_HOME.planAcademic, language)
    : professional?.is_partner ? "PRO" : annual ? "PRO Anual" : monthly ? "PRO Mensal" : "PRO";
  const Icon = inClinic ? Building2 : academic ? GraduationCap : professional?.is_partner ? Stethoscope : Crown;

  const scope = inClinic ? `clinic:${activeClinic!.clinic_id}` : `solo:${professional?.id}`;
  const fromPanel = published?.scope === scope ? published : null;
  const title = fromPanel?.title ?? (inClinic
    ? `Aliv.iA Clinic — ${activeClinic!.clinic_name}`
    : academic ? "Aliv.iA Acadêmico" : t("pro.plan_title"));
  const status = fromPanel?.status ?? (inClinic
    ? (activeClinic!.subscription_status === "trialing" ? tri(PRO_HOME.planTrial, language)
      : activeClinic!.subscription_status === "active" ? t("dashboard.active") : null)
    : academic ? tri(PRO_HOME.planAcademicPartner, language)
    : professional?.is_partner ? t("pro.badge_partner")
    : professional?.subscription_status === "active" ? t("dashboard.active") : null);
  const renews = fromPanel?.renewsAt
    ? tri(PRO_HOME.planRenews, language).replace("{date}", new Date(fromPanel.renewsAt).toLocaleDateString(language === "pt" ? "pt-BR" : language === "es" ? "es-ES" : "en-US"))
    : null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-testid="plan-menu"
            aria-label={`${label} · ${tri(PRO_HOME.planMenu, language)}`}
            className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Icon className="h-3 w-3" />{label}<ChevronDown className="h-3 w-3 opacity-80" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="space-y-0.5 font-normal">
            <span className="block text-sm font-semibold text-foreground">{title}</span>
            {(status || renews) && (
              <span className="block text-xs text-muted-foreground">{[status, renews].filter(Boolean).join(" · ")}</span>
            )}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setInstallOpen(true)} className="gap-2">
            <Smartphone className="h-4 w-4 text-muted-foreground" />{tri(PRO_HOME.installApp, language)}
          </DropdownMenuItem>
          {professional && (
            <DropdownMenuItem asChild className="gap-2">
              <Link to="/professional/register"><Settings className="h-4 w-4 text-muted-foreground" />{tri(PRO_HOME.editProfile, language)}</Link>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <InstallAppDialog open={installOpen} onOpenChange={setInstallOpen} />
    </>
  );
}
