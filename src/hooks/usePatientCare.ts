import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface PatientCareProvider {
  kind: "clinic" | "professional";
  provider_id: string;
  name: string;
}

export interface EndedCareProvider extends PatientCareProvider {
  ended_at: string;
}

interface CareState {
  userId?: string;
  loading: boolean;
  linked: boolean;
  names: string[];
  providers: PatientCareProvider[];
  ended: EndedCareProvider[];
}

const EMPTY: CareState = { loading: true, linked: false, names: [], providers: [], ended: [] };

export function usePatientCare(userId: string | undefined, enabled: boolean) {
  const [care, setCare] = useState<CareState>(EMPTY);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!userId || !enabled) return;
    let cancelled = false;
    setCare({ ...EMPTY, userId });
    Promise.all([
      supabase.rpc("get_my_care_providers" as never),
      supabase.rpc("get_my_active_exercise_programs" as never),
      supabase.rpc("get_my_ended_care_providers" as never),
    ]).then(([providers, programs, endedRes]) => {
      if (cancelled) return;
      const rows = (providers.data || []) as unknown as PatientCareProvider[];
      const hep = (programs.data || []) as unknown as { professional_name?: string }[];
      const ended = (endedRes.data || []) as unknown as EndedCareProvider[];
      const names = [...new Set([...rows.map((p) => p.name), ...hep.map((p) => p.professional_name || "")].filter(Boolean))];
      const providersList = rows.filter((p, i, arr) => p?.provider_id && arr.findIndex((x) => x.kind === p.kind && x.provider_id === p.provider_id) === i);
      setCare({ userId, loading: false, linked: rows.length > 0 || hep.length > 0, names, providers: providersList, ended });
    }).catch(() => {
      if (!cancelled) setCare({ ...EMPTY, userId, loading: false });
    });
    return () => { cancelled = true; };
  }, [userId, enabled, version]);
  return { ...(care.userId === userId ? care : EMPTY), reload };
}
