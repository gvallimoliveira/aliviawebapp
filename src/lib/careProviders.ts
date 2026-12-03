/** Patient-side helpers for choosing one care provider and grouping prescribed programs by who prescribed them. */
export interface CareProviderRef {
  kind: string;
  provider_id: string;
}

export const careKey = (p: CareProviderRef) => `${p.kind}:${p.provider_id}`;

/** A selection only exists when the patient has 2+ active providers and the key matches one of them; otherwise "all" (null). */
export function resolveCareSelection(param: string | null | undefined, providers: CareProviderRef[]): string | null {
  if (!param || providers.length < 2) return null;
  return providers.some((p) => careKey(p) === param) ? param : null;
}

export interface ProviderGroup<T> {
  key: string;
  name: string;
  programs: T[];
}

/** Groups programs by prescriber (clinic or solo professional), keeping first-seen order; `selected` narrows to one provider. */
export function groupByCareProvider<T extends { providerKey: string; providerName: string }>(
  programs: T[],
  selected?: string | null,
): ProviderGroup<T>[] {
  const groups: ProviderGroup<T>[] = [];
  for (const p of programs) {
    if (selected && p.providerKey !== selected) continue;
    let g = groups.find((x) => x.key === p.providerKey);
    if (!g) { g = { key: p.providerKey, name: p.providerName, programs: [] }; groups.push(g); }
    if (!g.name && p.providerName) g.name = p.providerName;
    g.programs.push(p);
  }
  return groups;
}
