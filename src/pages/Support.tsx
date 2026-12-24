import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import SupportContactForm from "@/components/support/SupportContactForm";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Stethoscope, HelpCircle, ClipboardList, Crown, BookOpen, LifeBuoy, BarChart3, Search, Gift, User, Link2, PieChart, Users, LineChart, FileDown, StickyNote, NotebookPen, CreditCard, UserCog, Infinity, MessageCircle, RefreshCw, Brain, Dumbbell, Palette, TrendingUp, MonitorPlay, Building2, FileEdit, Stamp, Lock, Mic, Archive, Activity, Gauge, FileText, Lightbulb, GraduationCap, Bell, Layers, Calendar } from "lucide-react";
import ValidatedQuestionnairesTable from "@/components/ValidatedQuestionnairesTable";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { setSeo } from "@/lib/seo";
import InstallAppCard from "@/components/InstallAppCard";

type SupportProfile = "patient" | "professional" | null;

const patientTools = [
  { key: "theme", icon: Palette },
  { key: "daily_care", icon: Activity },
  { key: "checkin", icon: Gauge },
  { key: "prescribed_exercises", icon: Dumbbell },
  { key: "appointments", icon: NotebookPen },
  { key: "notices", icon: Bell },
  { key: "basic_assessment", icon: ClipboardList },
  { key: "free_quota", icon: Lock },
  { key: "premium_assessment", icon: Crown },
  { key: "premium_status", icon: Crown },
  { key: "crisis", icon: LifeBuoy },
  { key: "comparison", icon: BarChart3 },
  { key: "history", icon: ClipboardList },
  { key: "find_professional", icon: Search },
  { key: "messages", icon: MessageCircle },
  { key: "referral_code", icon: Gift },
  { key: "notifications", icon: Bell },
  { key: "profile_language", icon: User },
];

const proTools = [
  { key: "first_steps", icon: ClipboardList }, // Localized help covers four clinical milestones and contextual Agenda guidance.
  { key: "agenda_start", icon: NotebookPen },
  { key: "agenda_mobile", icon: NotebookPen },
  { key: "theme", icon: Palette },
  { key: "load_monitoring_opt_in", icon: Gauge },
  { key: "patient_daily_care", icon: Heart }, // Includes the optional release confirmation shown after saving an assessment.
  { key: "clinic_overview", icon: BarChart3 }, // Localized help covers authenticated trial resumption, checkout and record preservation.
  { key: "care_services", icon: NotebookPen }, // Localized help covers requests and attendance confirmed by saved evolution in open appointments.
  { key: "custom_link", icon: Link2 },
  { key: "statistics", icon: BarChart3 },
  { key: "analytics_charts", icon: PieChart },
  { key: "patient_list", icon: Users },
  { key: "evolution_dashboard", icon: Activity }, // Localized help includes read-only summary alerts and dated health caveats.
  { key: "pdf_download", icon: FileDown },
  { key: "photo_optimization", icon: FileText },
  { key: "physiotech_files", icon: FileText }, // Localized help covers per-request report access and optional sRPE/ACWR sharing.
  { key: "free_report", icon: FileDown },
  { key: "acl_preoperative", icon: Activity },
  { key: "report_identity", icon: UserCog }, // Includes signature + stamp upload, crop and proportional PDF display.
  { key: "rename_share_assessments", icon: FileEdit },
  { key: "final_hypothesis", icon: Stamp },
  { key: "pro_notes", icon: StickyNote },
  { key: "session_notes_quick", icon: NotebookPen },
  { key: "pro_subscription", icon: CreditCard },
  { key: "notifications", icon: Bell },
  { key: "edit_profile", icon: UserCog },
  { key: "lifetime_treatment", icon: Infinity },
  { key: "acquire_treatment_badge", icon: Lock },
  { key: "messages", icon: MessageCircle },
  { key: "clinical_impression", icon: Brain }, // Help includes reuse of the saved manual impression without AI calls.
  { key: "differential_diagnosis", icon: Brain },
  // Localized FAQ rf22 also explains birthdate-independent dated health reminders and preserved clinician ceilings.
  // HEP/load and specific WhatsApp card guidance share support.pro.tool.hep.desc.
  // Business-fit copy and photo shading guidance share localized studio_creative_network.desc.
  { key: "hep", icon: Dumbbell },
  { key: "hep_templates", icon: FileText },
  { key: "ai_test_suggestions", icon: Lightbulb },
  { key: "reassessment", icon: RefreshCw },
  { key: "spine_maigne", icon: Activity },
  { key: "white_label", icon: Palette },
  { key: "evolution_report", icon: TrendingUp },
  { key: "simulated_env", icon: MonitorPlay }, // Demo registration help explains in-memory creation/editing, isolated from real care.
  { key: "demo_registration", icon: User },
  { key: "patient_assessment_dates", icon: Calendar },
  { key: "clinic_demo", icon: Activity },
  { key: "voice_notes", icon: Mic },
  { key: "session_dictation", icon: Mic },
  { key: "academic_mode", icon: GraduationCap },
  { key: "data_export", icon: Archive },
  { key: "data_import", icon: Archive }, // Combined-category review, batching and honest linkage limits are localized together.
  { key: "insights_churn", icon: TrendingUp }, // Localized help covers scrolling, dismissals and restoration.
  { key: "insights_flareup", icon: Activity },
  { key: "insights_reassessment", icon: ClipboardList },
  { key: "insights_steps", icon: Layers }, // Localized help includes discharge reflected in the record summary.
  { key: "insights_reactivation", icon: RefreshCw },
  { key: "insights_funnel", icon: BarChart3 },
  { key: "insights_management", icon: BarChart3 }, // Help covers commitment exclusion, proportional frequency and financial details.
  { key: "insights_discharge", icon: TrendingUp },
  { key: "insights_adherence", icon: Activity },
  { key: "insights_benchmark", icon: Gauge },
  { key: "insights_revenue", icon: BarChart3 },
  { key: "ai_credits", icon: Gauge }, // Localized monthly/annual quotas, fixed clinic pools and current top-up prices.
  { key: "studio_carousel", icon: Palette },
  { key: "studio_offer_ribbon", icon: Palette },
  { key: "studio_creative_network", icon: Brain }, // Localized help includes active-theme hook rotation.
  { key: "studio_ecosystem", icon: Layers },
  { key: "studio_cardiorespiratory", icon: Activity },
];

// Shared personal-history help covers the quarterly plan (price, assessments per period) and the 12-week single-purchase check-in.
const patientFaqKeys = ["care_focus", "account_link", "hep_panel_link", "linked_readiness", "weekly_progression", "followup_emails", "steps_phase", "senior_view", "exercise_prescription", "pending_plan", "patient_coupon", "daily_care", "missing_care", "end_care", "multi_care", "self_checkin", "checkin_history", "pf_signup", "pf1", "pf2", "pf3", "pf4", "pf5", "pf6", "pf7", "pf8", "pf9", "pf10", "pf11", "pf12", "pf13"];
const proFaqKeys = ["home_layout", "functional_only", "patient_account_link", "report_standards", "senior_report", "senior_exam_extras", "report_text_check", "patient_senior_view", "patient_registration_link", "senior_link", "hep_load_summary", "hep_patient_access", "hep_dosage", "exercise_prescription", "inclinometer", "shoulder_trom", "dated_measurements", "weekly_guide", "profile_isolation", "clinic_showcase", "marketplace_visibility", "patient_ended_care", "rf_signup", "rf_subscribe_first", "rf_trial", "rf_student", "rf1", "rf2", "annual_refund", "rf3", "rf4", "rf5", "rf6", "rf7", "rf8", "rf9", "rf10", "rf11", "rf13", "rf14", "rf15", "rf16", "rf17", "rf18", "rf19", "rf20", "rf21", "rf22", "rf23", "rf24", "daily_readiness", "planned_dose_edit", "recurring_appointments", "rf25", "rf26", "rf27", "rf28", "rf29", "rf30", "knee_instrument", "acl_rsi"];

const Support = () => {
  const { t, language } = useLanguage();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<SupportProfile>(null);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<"idle" | "updated" | "current">("idle");

  const handleCheckUpdate = useCallback(async () => {
    setChecking(true);
    setCheckResult("idle");

    try {
      // Aligned with src/lib/versionChecker.ts — pure version.json hash compare,
      // NO Service Worker manipulation, NO cache clearing, NO automatic reload.
      // Reload only happens on explicit user click (the toast button or the
      // confirm below). See mem://constraints/auth-stability.
      const localHash = (import.meta.env.VITE_BUILD_HASH as string | undefined) ?? "__dev__";

      let remoteHash: string | null = null;
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, {
          cache: "no-store",
          credentials: "omit",
        });
        if (res.ok) {
          const data = await res.json();
          remoteHash = typeof data?.hash === "string" ? data.hash : null;
        }
      } catch {
        // network hiccup — treat as "current" rather than forcing anything
      }

      if (localHash === "__dev__") {
        // Dev build has no real hash — nothing to compare against
        setCheckResult("current");
        return;
      }

      if (remoteHash && remoteHash !== localHash) {
        setCheckResult("updated");
        // Wait briefly so the user sees the message, then reload by adding a
        // version query string. This bypasses the HTML cache without touching
        // Service Workers, caches, or localStorage (auth stays intact).
        setTimeout(() => {
          try {
            const url = new URL(window.location.href);
            url.searchParams.set("v", remoteHash!);
            window.location.replace(url.toString());
          } catch {
            window.location.reload();
          }
        }, 1000);
        return;
      }

      setCheckResult("current");
    } catch {
      setCheckResult("current");
    } finally {
      setChecking(false);
      setTimeout(() => setCheckResult("idle"), 4000);
    }
  }, []);

  // Page is now public — no redirect needed

  useEffect(() => {
    setSeo({
      title: t("support.seo_title"),
      description: t("support.seo_desc"),
    });
  }, [t]);

  if (loading) return null;

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <Header />
      <main className="container py-12 md:py-20">
        {user && (
          <Button variant="ghost" size="sm" className="gap-2 mb-4" to="/dashboard">
            <Heart className="h-4 w-4" />
            {language === "pt" ? "Voltar ao Painel" : language === "es" ? "Volver al Panel" : "Back to Dashboard"}
          </Button>
        )}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-4">
            <HelpCircle className="h-4 w-4" />
            {t("support.badge")}
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            {t("support.title")}
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            {t("support.subtitle")}
          </p>
        </motion.div>

        <div className="max-w-2xl mx-auto mb-10">
          <InstallAppCard defaultOpen={false} hideIfStandalone={false} />
        </div>


        {/* Profile selection */}
        <AnimatePresence mode="wait">
          {!profile ? (
            <motion.div
              key="select"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 max-w-6xl mx-auto"
            >
              <Card
                className="cursor-pointer border-2 border-transparent hover:border-primary/40 transition-all hover:shadow-lg group"
                onClick={() => setProfile("patient")}
              >
                <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                  <div className="rounded-2xl bg-primary/10 p-4 group-hover:bg-primary/20 transition-colors">
                    <Heart className="h-8 w-8 text-primary" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">{t("support.patient.card_title")}</h2>
                  <p className="text-sm text-muted-foreground">{t("support.patient.card_desc")}</p>
                </CardContent>
              </Card>

              <Card
                className="cursor-pointer border-2 border-transparent hover:border-primary/40 transition-all hover:shadow-lg group"
                onClick={() => setProfile("professional")}
              >
                <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                  <div className="rounded-2xl bg-primary/10 p-4 group-hover:bg-primary/20 transition-colors">
                    <Stethoscope className="h-8 w-8 text-primary" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">{t("support.pro.card_title")}</h2>
                  <p className="text-sm text-muted-foreground">{t("support.pro.card_desc")}</p>
                </CardContent>
              </Card>

              <Link to="/academico/suporte" className="block">
              <Card className="h-full cursor-pointer border-2 border-transparent hover:border-primary/40 transition-all hover:shadow-lg group">
                <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                  <div className="rounded-2xl bg-primary/10 p-4 group-hover:bg-primary/20 transition-colors">
                    <GraduationCap className="h-8 w-8 text-primary" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">Aliv.iA Acadêmico</h2>
                  <p className="text-sm text-muted-foreground">
                    {language === "pt"
                      ? "Suporte para alunos: assinatura PRO, CREFITO, selo acadêmico, supervisão e transição profissional."
                      : language === "es"
                      ? "Soporte para estudiantes: suscripción PRO, matrícula, sello, supervisión y transición profesional."
                      : "Student support: PRO subscription, license, academic seal, supervision and professional transition."}
                  </p>
                </CardContent>
              </Card>
              </Link>

              <Link to="/clinica/suporte" className="block">
              <Card className="h-full cursor-pointer border-2 border-transparent hover:border-primary/40 transition-all hover:shadow-lg group">
                <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
                  <div className="rounded-2xl bg-primary/10 p-4 group-hover:bg-primary/20 transition-colors">
                    <Building2 className="h-8 w-8 text-primary" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">Aliv.iA Clinic</h2>
                  <p className="text-sm text-muted-foreground">{t("support.clinic_summary")}</p>
                </CardContent>
              </Card>
              </Link>
            </motion.div>
          ) : (
            <motion.div
              key={profile}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-3xl mx-auto"
            >
              {/* Back button */}
              <button
                onClick={() => setProfile(null)}
                className="mb-8 text-sm font-medium text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
              >
                ← {t("support.back")}
              </button>

              {/* Section title */}
              <div className="flex items-center gap-3 mb-8">
                {profile === "patient" ? (
                  <Heart className="h-6 w-6 text-primary" />
                ) : (
                  <Stethoscope className="h-6 w-6 text-primary" />
                )}
                <h2 className="text-2xl font-bold text-foreground">
                  {profile === "patient" ? t("support.patient.section_title") : t("support.pro.section_title")}
                </h2>
              </div>

              {/* Evidence library highlight — professional/academic */}
              {profile === "professional" && (
                <div className="mb-8 rounded-2xl border border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-accent/10 p-5 md:p-6">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 shrink-0">
                      <BookOpen className="h-5 w-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h4 className="font-semibold text-foreground">
                          {language === "pt"
                            ? "Biblioteca de Evidências por Nicho"
                            : language === "es"
                            ? "Biblioteca de Evidencia por Nicho"
                            : "Evidence Library by Niche"}
                        </h4>
                        <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary tracking-wide">BETA</span>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed mb-2">
                        {t("support.evidence.library.desc")}
                      </p>
                      <p className="text-xs text-muted-foreground italic">
                        {language === "pt"
                          ? "Disponível para Acadêmico assinante, PRO e Clínica. Nichos sem artigos aprovados ainda exibem aviso de curadoria em andamento."
                          : language === "es"
                          ? "Disponible para Académico suscriptor, PRO y Clínica. Nichos sin artículos aprobados muestran aviso de curaduría en curso."
                          : "Available for subscribed Academic, PRO and Clinic. Niches without approved studies show a curation-in-progress notice."}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Tools accordion */}
              <div className="mb-12">
                <h3 className="text-lg font-semibold text-foreground mb-4">{t("support.tools_title")}</h3>
                <Accordion type="single" collapsible className="w-full">
                  {(profile === "patient" ? patientTools : proTools).map(({ key, icon: Icon }) => (
                    <AccordionItem key={key} value={key}>
                      <AccordionTrigger className="text-left text-base font-medium text-foreground gap-3">
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4 text-primary shrink-0" />
                          {t(`support.${profile === "patient" ? "patient" : "pro"}.tool.${key}.title`)}
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="text-muted-foreground leading-relaxed pl-7">
                        {t(`support.${profile === "patient" ? "patient" : "pro"}.tool.${key}.desc`)}
                        {profile !== "patient" && (key === "simulated_env" || key === "clinic_demo") && <p className="mt-2">{t("support.pro.tool.clinic_demo.updated_scenarios")}</p>}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>

              {/* Validated Questionnaires Table — only for professional */}
              {profile === "professional" && (
                <div className="mb-12">
                  <ValidatedQuestionnairesTable
                    compact
                    title={t("questionnaires_table.support_title")}
                    subtitle={t("questionnaires_table.support_subtitle")}
                  />
                </div>
              )}

              {/* FAQ */}
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-primary" />
                  {t("support.faq_title")}
                </h3>
                <Accordion type="single" collapsible className="w-full">
                  {(profile === "patient" ? patientFaqKeys : proFaqKeys).map((key) => (
                    <AccordionItem key={key} value={key}>
                      <AccordionTrigger className="text-left text-base font-medium text-foreground">
                        {key === "annual_refund" ? t("billing.annual_refund.question") : t(`support.${profile === "patient" ? "patient" : "pro"}.faq.${key}.q`)}
                      </AccordionTrigger>
                      <AccordionContent className="text-muted-foreground leading-relaxed">
                        {key === "annual_refund" ? t("billing.annual_refund.answer") : t(`support.${profile === "patient" ? "patient" : "pro"}.faq.${key}.a`)}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Check for updates */}
        <div className="mt-16 flex flex-col items-center gap-3">
          <Button
            variant="outline"
            size="lg"
            className="gap-2 rounded-xl border-primary/30 text-primary hover:bg-primary/5"
            onClick={handleCheckUpdate}
            disabled={checking}
          >
            <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            {t("support.check_update")}
          </Button>
          {checkResult === "updated" && (
            <p className="text-sm text-primary font-medium animate-in fade-in">{t("support.update_found")}</p>
          )}
          {checkResult === "current" && (
            <p className="text-sm text-muted-foreground animate-in fade-in">{t("support.up_to_date")}</p>
          )}
        </div>

        {/* Support contact form — only for authenticated users */}
        {user ? (
          <SupportContactForm />
        ) : (
          <div className="mt-16 text-center">
            <p className="text-muted-foreground mb-4">{t("support.login_to_contact")}</p>
            <Button to="/auth" className="gap-2">
              {t("nav.login")}
            </Button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Support;
