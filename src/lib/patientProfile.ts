/**
 * Cadastro do paciente enviado à impressão clínica: só campos de perfil (nascimento, sexo,
 * ocupação, escolaridade, naturalidade, estado civil, com quem mora), nunca identificação.
 * Vale o cadastro guardado na avaliação; sem ele, um único cadastro do mesmo escopo com o
 * mesmo e-mail (ou o mesmo nome). Homônimos não devolvem nada.
 */
import { supabase } from "@/integrations/supabase/client";
import { careScope } from "@/lib/careScope";
import { cleanPatientProfile, type PatientProfile } from "../../supabase/functions/_shared/patientProfile";

export { cleanPatientProfile, buildPatientProfileBlock, profileAge } from "../../supabase/functions/_shared/patientProfile";
export type { PatientProfile };

const FIELDS = "sex, birth_date, occupation, schooling_years, birthplace, marital_status, living_situation";
const literal = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function resolvePatientProfile(input: {
  patientId?: string | null;
  email?: string | null;
  name?: string | null;
  clinicId?: string | null;
  professionalId?: string | null;
}): Promise<{ profile: PatientProfile; sex: string | null }> {
  const empty = { profile: {}, sex: null };
  try {
    let rows: any[] | null = null;
    if (input.patientId) {
      const { data } = await careScope(supabase.from("patients").select(FIELDS).eq("id", input.patientId), input.clinicId, input.professionalId).limit(1);
      rows = data as any[] | null;
    }
    if (!rows?.length) {
      const email = String(input.email || "").trim().toLowerCase();
      const name = String(input.name || "").trim();
      if (!email && !name) return empty;
      const base = supabase.from("patients").select(FIELDS);
      const query = email ? base.ilike("email", literal(email)) : base.ilike("full_name", literal(name));
      const { data } = await careScope(query, input.clinicId, input.professionalId).limit(2);
      rows = data as any[] | null;
      if (rows?.length !== 1) return empty;
    }
    const row = rows[0];
    return { profile: cleanPatientProfile(row), sex: typeof row.sex === "string" ? row.sex : null };
  } catch {
    return empty;
  }
}
