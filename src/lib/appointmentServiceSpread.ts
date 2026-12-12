// Pure rules for replicating a service change from one agenda card to the
// patient's other open cards. Dates are calendar strings (yyyy-MM-dd).

export interface SpreadRow {
  id: string;
  patient_name?: string | null;
  patient_email?: string | null;
  appointment_date: string;
  appointment_time?: string | null;
  status?: string | null;
  service_type?: string | null;
  service_id?: string | null;
  series_id?: string | null;
}
export interface ServiceRef { service_type?: string | null; service_id?: string | null }

const DEFAULT_SERVICE = "fisioterapia";
const COMMITMENT = "compromisso";
const norm = (s?: string | null) => (s || "").trim().toLowerCase();
const typeOf = (s: ServiceRef) => s.service_type || DEFAULT_SERVICE;
const idOf = (s: ServiceRef) => s.service_id || null;

export const sameService = (a: ServiceRef, b: ServiceRef) => typeOf(a) === typeOf(b) && idOf(a) === idOf(b);

/** Agenda patient key: e-mail when the card has one, otherwise the exact name on cards without e-mail. */
export function samePatient(a: SpreadRow, b: SpreadRow): boolean {
  const ea = norm(a.patient_email), eb = norm(b.patient_email);
  if (ea || eb) return ea === eb;
  return !!norm(a.patient_name) && norm(a.patient_name) === norm(b.patient_name);
}

export interface SpreadCandidate extends SpreadRow {
  /** On or after local today. */
  upcoming: boolean;
  /** Still carries the service the edited card had before the change. */
  hadPreviousService: boolean;
}

export interface SpreadInput {
  /** The edited card as saved before the change. */
  before: SpreadRow;
  /** The service chosen in the editor. */
  after: ServiceRef;
  rows: SpreadRow[];
  today: string;
  /** When the same save rebuilds the series, its later open dates are recreated with the new service anyway. */
  seriesRebuiltAfter?: string | null;
}

/**
 * Other open cards of the same patient that do not have the new service yet.
 * Realized, missed and cancelled sessions never qualify, nor personal commitments.
 */
export function spreadCandidates({ before, after, rows, today, seriesRebuiltAfter }: SpreadInput): SpreadCandidate[] {
  if (sameService(before, after) || typeOf(before) === COMMITMENT || typeOf(after) === COMMITMENT) return [];
  return rows
    .filter((r) => r.id !== before.id
      && (r.status || "scheduled") === "scheduled"
      && typeOf(r) !== COMMITMENT
      && samePatient(before, r)
      && !sameService(r, after)
      && !(seriesRebuiltAfter && before.series_id && r.series_id === before.series_id && r.appointment_date > seriesRebuiltAfter))
    .map((r) => ({ ...r, upcoming: r.appointment_date >= today, hadPreviousService: sameService(r, before) }))
    .sort((a, b) => (a.appointment_date + (a.appointment_time || "")).localeCompare(b.appointment_date + (b.appointment_time || "")));
}

/** "All upcoming open": only cards that still carry the wrong service, so a second legitimate service is untouched. */
export const defaultSpreadIds = (cands: SpreadCandidate[]) =>
  cands.filter((c) => c.upcoming && c.hadPreviousService).map((c) => c.id);
