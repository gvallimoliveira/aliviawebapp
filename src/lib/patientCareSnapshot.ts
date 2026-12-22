// "Hoje" tab of a followed patient: the page-1 summary of the latest assessment the care team
// released, read from the same functions the report prints (60+ front page, report indicators),
// so the panel and the PDF never show different numbers.
import { hasSeniorModule } from "@/lib/seniorSynthesis";
import { seniorFrontPage } from "@/lib/seniorPresentation";
import { isPendingSeniorPreAssessment } from "@/lib/seniorModule";
import { isPreventiveAssessment } from "@/lib/assessmentPurpose";
import { buildAdmReport, reportIndicators } from "@/lib/assessmentReportData";
import { readProfessionalPlan } from "@/lib/professionalPlan";

export interface SnapshotIndicator {
  key: string;
  label: string;
  value: string;
  suffix?: string;
  note?: string;
}

export interface CareSnapshot {
  assessmentId: string;
  date: string | null;
  /** "kind:id" of who made the assessment, matching the care provider list. */
  providerKey: string;
  senior: boolean;
  /** Functional synthesis of the 60+ front page; empty for other assessments. */
  summary: string;
  indicators: SnapshotIndicator[];
  /** Metas escolhidas pelo profissional no plano da avaliação, com o teste que acompanha cada uma. */
  goals: Array<{ goal: string; test: string }>;
}

const DONE = ["completed", "diagnosis_complete"];
const providerKeyOf = (a: any): string => (a.clinic_id ? `clinic:${a.clinic_id}` : `professional:${a.professional_id}`);

/** Latest finished assessment made by a professional or clinic that was released to the patient. */
export function pickCareAssessment(assessments: any[] | null | undefined, providerKey?: string | null): any | null {
  const list = (assessments || []).filter((a) =>
    a && (a.professional_id || a.clinic_id)
    && a.patient_released === true
    && DONE.includes(a.status)
    && !isPendingSeniorPreAssessment(a)
    && (!providerKey || providerKeyOf(a) === providerKey));
  list.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return list[0] ?? null;
}

export function buildCareSnapshot(assessment: any | null | undefined, lang: "pt" | "en" | "es"): CareSnapshot | null {
  if (!assessment) return null;
  const anamnesis = (assessment.anamnesis_data || {}) as Record<string, any>;
  const senior = hasSeniorModule(anamnesis);
  const goals = readProfessionalPlan(anamnesis.professionalPlan).goals.filter((g) => g.goal).map((g) => ({ goal: g.goal, test: g.test }));
  const base = { assessmentId: String(assessment.id), date: assessment.created_at || null, providerKey: providerKeyOf(assessment), senior, goals };
  if (senior) {
    const front = seniorFrontPage(anamnesis, lang);
    return { ...base, summary: front.summary, indicators: front.indicators.map((i) => ({ key: String(i.key), label: i.label, value: i.value, suffix: i.suffix || undefined, note: i.note || undefined })) };
  }
  const indicators = reportIndicators({
    anamnesis, painScore: anamnesis.painScore, testResults: assessment.test_results,
    adm: buildAdmReport(anamnesis, lang), lang, preventive: isPreventiveAssessment(anamnesis),
  });
  return { ...base, summary: "", indicators };
}
