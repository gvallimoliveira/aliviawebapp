import { useSyncExternalStore } from "react";

/** Situação do plano calculada pelo painel, lida pelo menu do selo ao lado da saudação. */
export interface PlanStatus {
  /** `clinic:<id>` ou `solo:<professionalId>`: o menu só usa o que pertence ao ambiente ativo. */
  scope: string;
  title: string;
  status?: string | null;
  renewsAt?: string | null;
}

let current: PlanStatus | null = null;
const listeners = new Set<() => void>();

export function publishPlanStatus(next: PlanStatus | null): void {
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => current;

export const usePlanStatus = (): PlanStatus | null => useSyncExternalStore(subscribe, snapshot, snapshot);
