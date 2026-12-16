import { supabase } from "@/integrations/supabase/client";
import type { ResponsibleProfessional } from "@/utils/generatePdf";
import { resolveResponsibleProfessional } from "./getResponsibleProfessional";
import { PLATFORM_TECHNICAL_RESPONSIBLE } from "@/constants/technicalResponsible";

/** Autoavaliação pura: o paciente respondeu sozinho, sem profissional nem clínica. */
export const isSelfAssessment = (a: { clinic_id?: string | null; professional_id?: string | null } | null | undefined) =>
  !!a && !a.clinic_id && !a.professional_id;

export interface AssessmentBranding {
  clinicLogoUrl?: string;
  clinicName?: string;
  brandColor?: string;
  professionalLogoUrl?: string;
  responsibleProfessional?: ResponsibleProfessional;
}

/**
 * Single source of truth for the data that turns a raw PDF into a branded
 * professional / clinic report: clinic logo + name, professional logo, and
 * the technical-responsible block (with auto-sign signature when enabled).
 *
 * Pass any combination of clinicId / professionalId / userId — whatever is
 * known at the call site. Missing fields silently default to no-brand.
 */
export async function resolveAssessmentBranding(opts: {
  clinicId?: string | null;
  professionalId?: string | null;
  /** Currently authenticated user (used as last-resort lookup). */
  userId?: string | null;
  /** Relatório de autoavaliação do paciente (ver isSelfAssessment). */
  selfAssessment?: boolean;
  /** Avaliação impressa: deixa o paciente que a abriu ler quem a emitiu (ele não lê o cadastro do profissional). */
  assessmentId?: string | null;
}): Promise<AssessmentBranding> {
  const out: AssessmentBranding = {};

  // Ninguém examinou a pessoa: o relatório leva só o responsável técnico da
  // plataforma, em texto, mesmo quando quem baixa é um profissional com
  // assinatura salva (a conta dele não é a emissora desse documento).
  if (opts.selfAssessment && !opts.clinicId && !opts.professionalId) {
    return { responsibleProfessional: { ...PLATFORM_TECHNICAL_RESPONSIBLE, platformResponsible: true } };
  }

  // ── Clinic branding (logo + name) ──
  if (opts.clinicId) {
    try {
      const { data: rows } = await (supabase as any).rpc("get_clinics_public", { _ids: [opts.clinicId] });
      const c: any = rows?.[0];
      if (c?.logo_url) out.clinicLogoUrl = c.logo_url as string;
      if (c?.name) out.clinicName = c.name as string;
      if (c?.brand_color) out.brandColor = c.brand_color as string;
    } catch {
      /* ignore */
    }
  }

  // ── Professional logo (only meaningful when NOT clinic-branded) ──
  let proRow: any = null;
  if (opts.professionalId) {
    try {
      const { data } = await supabase
        .from("professionals")
        .select("full_name, crefito, city, logo_url, signature_image_url, is_student, active_profile_mode, student_institution, student_period, user_id")
        .eq("id", opts.professionalId)
        .maybeSingle();
      proRow = data;
    } catch {
      /* ignore */
    }
  }
  // Patient downloading a released solo assessment: same issuer as the professional's copy, read through the
  // scoped RPC. The signature is the professional's own opt-in at issue time, so it is explicitly absent here,
  // and the viewer's own professional record (if any) must never stand in as issuer.
  let issuerFromAssessment = false;
  if (!proRow && opts.professionalId && !opts.clinicId && opts.assessmentId && /^[0-9a-f-]{36}$/i.test(opts.assessmentId)) {
    try {
      const { data } = await (supabase as any).rpc("get_assessment_report_issuer", { _assessment_id: opts.assessmentId });
      const row = Array.isArray(data) ? data[0] : data;
      if (row?.full_name) { proRow = { ...row, signature_image_url: null, user_id: null }; issuerFromAssessment = true; }
    } catch {
      /* ignore */
    }
  }
  if (!proRow && opts.userId && (!opts.professionalId || opts.clinicId)) {
    try {
      const { data } = await supabase
        .from("professionals")
        .select("full_name, crefito, city, logo_url, signature_image_url, is_student, active_profile_mode, student_institution, student_period, user_id")
        .eq("user_id", opts.userId)
        .maybeSingle();
      proRow = data;
    } catch {
      /* ignore */
    }
  }
  if (proRow?.logo_url && !out.clinicLogoUrl) {
    out.professionalLogoUrl = proRow.logo_url as string;
  }

  // ── Responsible Technical block (with optional auto-signed signature) ──
  try {
    out.responsibleProfessional = await resolveResponsibleProfessional({
      userId: issuerFromAssessment ? null : opts.userId || proRow?.user_id || null,
      ownProfessional: proRow
        ? {
            full_name: proRow.full_name,
            crefito: proRow.crefito,
            signature_image_url: proRow.signature_image_url,
            is_student: proRow.is_student,
            active_profile_mode: proRow.active_profile_mode,
            student_institution: proRow.student_institution,
            student_period: proRow.student_period,
            city: proRow.city,
          }
        : null,
      clinicId: opts.clinicId || null,
    });
  } catch {
    /* ignore */
  }

  return out;
}
