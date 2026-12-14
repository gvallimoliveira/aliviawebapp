import { supabase } from "@/integrations/supabase/client";
import type { SeniorReferenceOverrides } from "@/lib/seniorModule";

/** Clínica selecionada, ou o profissional autônomo (clinic_id nulo): nunca os dois. */
export interface SeniorReferenceScope {
  clinicId?: string | null;
  professionalId?: string | null;
}

export const scopeKey = (scope: SeniorReferenceScope): string | null =>
  scope.clinicId ? `clinic:${scope.clinicId}` : scope.professionalId ? `pro:${scope.professionalId}` : null;

/** Lança em falha de leitura: um erro nunca pode ser lido como "sem ajustes". */
export async function loadSeniorOverrides(scope: SeniorReferenceScope): Promise<SeniorReferenceOverrides> {
  let query = supabase.from("senior_reference_settings").select("overrides");
  if (scope.clinicId) query = query.eq("clinic_id", scope.clinicId);
  else if (scope.professionalId) query = query.eq("professional_id", scope.professionalId).is("clinic_id", null);
  else return {};
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  const overrides = data?.overrides;
  return overrides && typeof overrides === "object" && !Array.isArray(overrides) ? (overrides as SeniorReferenceOverrides) : {};
}

export async function saveSeniorOverrides(scope: SeniorReferenceScope, overrides: SeniorReferenceOverrides, userId: string): Promise<void> {
  if (!scope.clinicId && !scope.professionalId) throw new Error("Missing scope");
  const row = scope.clinicId
    ? { clinic_id: scope.clinicId, professional_id: null, overrides: overrides as any, updated_by: userId }
    : { clinic_id: null, professional_id: scope.professionalId!, overrides: overrides as any, updated_by: userId };
  const { error } = await supabase
    .from("senior_reference_settings")
    .upsert(row, { onConflict: scope.clinicId ? "clinic_id" : "professional_id" });
  if (error) throw error;
}

const CLINICAL_ROLES = ["owner", "admin", "therapist", "osteopath", "pilates_instructor", "doctor", "rpg_specialist", "massage_therapist", "intern"];
/** Espelha a regra do servidor: a secretaria consulta, a equipe clínica altera. */
export const canEditSeniorReferences = (clinicRole: string | null | undefined, isClinicScope: boolean): boolean =>
  !isClinicScope || CLINICAL_ROLES.includes(clinicRole || "");
