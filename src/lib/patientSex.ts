/**
 * Patient sex for AI wording (grammatical agreement only). The assessment's own answer wins;
 * a manual assessment has none, so the patient record of the same care scope fills in.
 * Unknown, "other", "prefer not to say" or conflicting namesakes give undefined: the text stays neutral.
 */
import { supabase } from "@/integrations/supabase/client";
import { careScope } from "@/lib/careScope";

export type KnownSex = "female" | "male";

/** Reads the form key ("anamnesis.sex.female"), the record value ("female") or a typed label ("Feminino"). */
export function knownSex(raw: unknown): KnownSex | undefined {
  const v = String(typeof raw === "string" ? raw : "").toLowerCase();
  if (/female|femin|mulher|mujer/.test(v)) return "female";
  if (/male|mascul|homem|hombre/.test(v)) return "male";
  return undefined;
}

/** One answer only when every record that states a sex agrees. */
export function agreedSex(values: unknown[]): KnownSex | undefined {
  const known = new Set(values.map(knownSex).filter(Boolean) as KnownSex[]);
  return known.size === 1 ? [...known][0] : undefined;
}

const literal = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function resolvePatientSex(input: {
  anamnesis?: Record<string, unknown> | null;
  email?: string | null;
  name?: string | null;
  clinicId?: string | null;
  professionalId?: string | null;
}): Promise<KnownSex | undefined> {
  const own = knownSex(input.anamnesis?.sex);
  if (own) return own;
  const email = String(input.email || "").trim().toLowerCase();
  const name = String(input.name || "").trim();
  if (!email && !name) return undefined;
  try {
    // Same patient key as the rest of the record: e-mail, else the exact name.
    const base = supabase.from("patients").select("sex");
    const query = email ? base.ilike("email", literal(email)) : base.ilike("full_name", literal(name));
    const { data, error } = await careScope(query, input.clinicId, input.professionalId).limit(5);
    if (error || !data?.length) return undefined;
    return agreedSex((data as Array<{ sex: string | null }>).map((row) => row.sex));
  } catch {
    return undefined;
  }
}
