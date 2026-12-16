/** Reference registry shared by the clinical report and impression. */
export type SeniorReferenceId =
  | "tug_s" | "tandem_s" | "steadi_min_positive" | "sarcf_min" | "sts5_s"
  | "grip_male_kgf" | "grip_female_kgf" | "calf_male_cm" | "calf_female_cm"
  | "ortho_systolic_drop" | "ortho_diastolic_drop" | "polypharmacy_min" | "gds15_min";

export interface SeniorReference {
  id: SeniorReferenceId;
  value: number;
  /** Como o valor medido vira sinal de atenção. */
  rule: "gte" | "gt" | "lt";
  unit: string;
  min: number;
  max: number;
  step: number;
  source: string;
}

export const SENIOR_REFERENCE_DEFAULTS: SeniorReference[] = [
  { id: "tug_s", value: 12, rule: "gte", unit: "s", min: 5, max: 40, step: 0.5, source: "CDC STEADI" },
  { id: "tandem_s", value: 10, rule: "lt", unit: "s", min: 3, max: 30, step: 1, source: "CDC STEADI (4-Stage Balance Test)" },
  { id: "steadi_min_positive", value: 1, rule: "gte", unit: "/3", min: 1, max: 3, step: 1, source: "CDC STEADI" },
  { id: "sarcf_min", value: 4, rule: "gte", unit: "/10", min: 1, max: 10, step: 1, source: "Malmstrom et al., 2016 · Barbosa-Silva et al., 2016" },
  { id: "sts5_s", value: 15, rule: "gt", unit: "s", min: 5, max: 60, step: 0.5, source: "EWGSOP2 (Cruz-Jentoft et al., 2019)" },
  { id: "grip_male_kgf", value: 27, rule: "lt", unit: "kgf", min: 5, max: 60, step: 0.5, source: "EWGSOP2" },
  { id: "grip_female_kgf", value: 16, rule: "lt", unit: "kgf", min: 5, max: 60, step: 0.5, source: "EWGSOP2" },
  { id: "calf_male_cm", value: 31, rule: "lt", unit: "cm", min: 20, max: 45, step: 0.5, source: "MNA (alternativa AWGS 2019: 34 cm)" },
  { id: "calf_female_cm", value: 31, rule: "lt", unit: "cm", min: 20, max: 45, step: 0.5, source: "MNA (alternativa AWGS 2019: 33 cm)" },
  { id: "ortho_systolic_drop", value: 20, rule: "gte", unit: "mmHg", min: 5, max: 60, step: 1, source: "Freeman et al., 2011 · CDC STEADI" },
  { id: "ortho_diastolic_drop", value: 10, rule: "gte", unit: "mmHg", min: 5, max: 40, step: 1, source: "Freeman et al., 2011 · CDC STEADI" },
  { id: "polypharmacy_min", value: 5, rule: "gte", unit: "med.", min: 2, max: 15, step: 1, source: "Masnoon et al., 2017" },
  { id: "gds15_min", value: 5, rule: "gte", unit: "/15", min: 1, max: 15, step: 1, source: "OMS ICOPE, avaliação detalhada" },
];

export type SeniorReferenceOverrides = Partial<Record<SeniorReferenceId, { value?: number; source?: string }>>;

/** Padrões + ajustes salvos. Valor fora da faixa ou inválido volta ao padrão. */
export function resolveReferences(overrides?: SeniorReferenceOverrides | null): SeniorReference[] {
  return SENIOR_REFERENCE_DEFAULTS.map((ref) => {
    const o = overrides?.[ref.id];
    const v = Number(o?.value);
    const value = o?.value != null && Number.isFinite(v) && v >= ref.min && v <= ref.max ? v : ref.value;
    const source = typeof o?.source === "string" && o.source.trim() ? o.source.trim().slice(0, 160) : ref.source;
    return { ...ref, value, source };
  });
}

export const referenceValue = (refs: SeniorReference[], id: SeniorReferenceId): number =>
  refs.find((r) => r.id === id)?.value ?? SENIOR_REFERENCE_DEFAULTS.find((r) => r.id === id)!.value;

/** Guarda só o que difere do padrão, para que uma revisão futura dos padrões alcance quem não editou. */
export function diffFromDefaults(refs: SeniorReference[]): SeniorReferenceOverrides {
  const out: SeniorReferenceOverrides = {};
  for (const ref of refs) {
    const def = SENIOR_REFERENCE_DEFAULTS.find((d) => d.id === ref.id);
    if (!def) continue;
    const entry: { value?: number; source?: string } = {};
    if (ref.value !== def.value) entry.value = ref.value;
    if (ref.source.trim() && ref.source.trim() !== def.source) entry.source = ref.source.trim();
    if (Object.keys(entry).length) out[ref.id] = entry;
  }
  return out;
}

