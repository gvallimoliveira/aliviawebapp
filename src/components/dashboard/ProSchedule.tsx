import { toMinutes, endTimeFrom, assignLanes, cardPixelHeight, slotRowHeight, crowdedSlotPosition, serviceFilterKey, CUSTOM_SERVICE_TYPE } from "@/lib/appointmentTime";
import { agendaScopeSummary, normalizeAgendaScope, type AgendaScope } from "@/lib/agendaVisibility";
import { createLatestRequestGate } from "@/lib/latestRequest";
import { expandRecurrence, planRecurrenceDates, type SlotOccupant } from "@/lib/appointmentRecurrence";
import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import AgendaStartHelp from "@/components/onboarding/AgendaStartHelp";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useClinic } from "@/contexts/ClinicContext";
import { DEMO_APPOINTMENTS, DEMO_TEAM } from "@/data/mockClinicData";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { format, addDays, startOfWeek, isSameDay } from "date-fns";
import { ptBR, enUS, es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  ChevronLeft, ChevronRight, Plus, CalendarIcon, Clock, Video, MapPin, ExternalLink,
  Loader2, Trash2, GripVertical, Upload, Check, Pencil,
  MoreVertical, SlidersHorizontal, List, LayoutGrid, Repeat,
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AgendaWeekStrip, AgendaDayList, AgendaFilterSheet, type AgendaListItem } from "./ProScheduleMobile";
import { weekOf, dayMarkers, swipeDayStep, nowLineTop, initialScrollSlot } from "@/lib/agendaMobile";
import AgendaImportModal from "./AgendaImportModal";
import ServiceSpreadDialog, { type ServiceSpreadRequest } from "./ServiceSpreadDialog";
import { spreadCandidates, sameService, type SpreadRow } from "@/lib/appointmentServiceSpread";
import AppointmentEditorDialog, { AppointmentEditorPayload, AppointmentEditorExtras, AptInput } from "./AppointmentEditorDialog";

interface Appointment {
  id: string;
  professional_id: string | null;
  clinic_id?: string | null;
  patient_email: string | null;
  patient_name: string;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number;
  notes: string | null;
  type: string;
  status: string;
  created_at: string;
  service_type?: string;
  service_id?: string | null;
}

type EvolutionKind = "assessment" | "note";

type EvolutionInfo = {
  at: string;
  content: string;
  kind: EvolutionKind;
};

type EvolutionEntry = {
  raw: string;
  stamp: string;
  content: string;
  appointmentDate: string | null;
  appointmentTime: string | null;
  at: string | null;
};

const normalizeEvolutionEmail = (email: string) => email.trim().toLowerCase();

const buildEvolutionKey = (email: string, date: string, time?: string | null) =>
  `${normalizeEvolutionEmail(email)}|${date}|${(time || "").slice(0, 5)}`;

const buildEvolutionDayKey = (email: string, date: string) => `${normalizeEvolutionEmail(email)}|${date}`;

const buildEvolutionRequestKey = (apt: Appointment) =>
  `${apt.id}|${normalizeEvolutionEmail(apt.patient_email || apt.patient_name || apt.id)}|${apt.appointment_date}|${(apt.appointment_time || "").slice(0, 5)}`;

const parseEvolutionStamp = (stamp: string) => {
  const normalized = stamp.trim();
  const isoMatch = normalized.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/);
  if (isoMatch) {
    const appointmentDate = isoMatch[1];
    const appointmentTime = isoMatch[2] || null;
    return {
      appointmentDate,
      appointmentTime,
      at: `${appointmentDate}T${appointmentTime || "12:00"}:00`,
    };
  }

  const slashMatch = normalized.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:,?\s*(\d{2}):(\d{2}))?/);
  if (slashMatch) {
    const [, day, month, year, hour, minute] = slashMatch;
    const appointmentDate = `${year}-${month}-${day}`;
    const appointmentTime = hour && minute ? `${hour}:${minute}` : null;
    return {
      appointmentDate,
      appointmentTime,
      at: `${appointmentDate}T${appointmentTime || "12:00"}:00`,
    };
  }

  return {
    appointmentDate: null,
    appointmentTime: null,
    at: null,
  };
};

const parseEvolutionEntries = (content: string): EvolutionEntry[] => {
  if (!content) return [];

  return content
    .split(/\n\n(?=\[)/g)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((raw) => {
      const match = raw.match(/^\[([^\]]+)\]\s*\n?([\s\S]*)$/);
      const stamp = match?.[1]?.trim() || "";
      const body = (match?.[2] || raw).trim();
      const parsedStamp = stamp ? parseEvolutionStamp(stamp) : { appointmentDate: null, appointmentTime: null, at: null };

      return {
        raw,
        stamp,
        content: body,
        appointmentDate: parsedStamp.appointmentDate,
        appointmentTime: parsedStamp.appointmentTime,
        at: parsedStamp.at,
      };
    });
};

const matchesAppointmentEvolution = (entry: EvolutionEntry, apt: Appointment) => {
  if (!entry.appointmentDate || entry.appointmentDate !== apt.appointment_date) return false;
  const aptTime = apt.appointment_time?.slice(0, 5) || null;
  return !entry.appointmentTime || !aptTime || entry.appointmentTime === aptTime;
};




interface ProScheduleProps {
  professionalId?: string;
  clinicId?: string | null;
  patientEmails?: string[];
  onViewPatient?: (email: string) => void;
  isSimulated?: boolean;
}

const TYPE_ICONS: Record<string, typeof Video> = {
  video_call: Video,
  in_person: MapPin,
  external: ExternalLink,
};

const TYPE_COLORS: Record<string, string> = {
  video_call: "bg-blue-500/10 text-blue-600 border-blue-200",
  in_person: "bg-emerald-500/10 text-emerald-600 border-emerald-200",
  external: "bg-amber-500/10 text-amber-600 border-amber-200",
};

const SERVICE_TYPE_COLORS: Record<string, string> = {
  avaliacao: "border-l-4 border-l-red-500",
  fisioterapia: "border-l-4 border-l-teal-500",
  pilates: "border-l-4 border-l-purple-500",
  osteopatia: "border-l-4 border-l-orange-500",
  massoterapia: "border-l-4 border-l-pink-500",
  rpg: "border-l-4 border-l-indigo-500",
  personalizado: "border-l-4 border-l-sky-500",
  compromisso: "border-l-4 border-l-muted-foreground opacity-80",
};

const SERVICE_TYPE_DOT: Record<string, string> = {
  avaliacao: "bg-red-500",
  fisioterapia: "bg-teal-500",
  pilates: "bg-purple-500",
  osteopatia: "bg-orange-500",
  massoterapia: "bg-pink-500",
  rpg: "bg-indigo-500",
  personalizado: "bg-sky-500",
  compromisso: "bg-muted-foreground",
};

const SERVICE_TYPE_LABELS: Record<string, Record<string, string>> = {
  avaliacao: { pt: "Avaliação", en: "Assessment", es: "Evaluación" },
  fisioterapia: { pt: "Fisioterapia", en: "Physiotherapy", es: "Fisioterapia" },
  pilates: { pt: "Pilates", en: "Pilates", es: "Pilates" },
  osteopatia: { pt: "Osteopatia", en: "Osteopathy", es: "Osteopatía" },
  massoterapia: { pt: "Massoterapia", en: "Massage Therapy", es: "Masoterapia" },
  rpg: { pt: "RPG", en: "RPG", es: "RPG" },
  personalizado: { pt: "Personalizado", en: "Custom", es: "Personalizado" },
  compromisso: { pt: "Compromisso", en: "Commitment", es: "Compromiso" },
};

const STATUS_COLORS: Record<string, string> = {
  scheduled: "bg-card text-foreground border-border",
  completed: "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-200",
  no_show: "bg-red-100 text-red-900 border-red-300 dark:bg-red-900/30 dark:text-red-200",
  no_show_justified: "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-900/30 dark:text-amber-200",
  cancelled: "bg-muted text-muted-foreground border-border",
};

const STATUS_LABELS: Record<string, Record<string, string>> = {
  completed: { pt: "Feito", en: "Done", es: "Hecho" },
  scheduled: { pt: "Em aberto", en: "Open", es: "Abierto" },
  no_show: { pt: "Falta", en: "No-show", es: "Falta" },
  no_show_justified: { pt: "Falta just.", en: "Justified", es: "Justificada" },
};

interface KnownPatient {
  name: string;
  email: string;
}

// Default time range 07:00-20:00, expanded if appointments exist outside
const DEFAULT_START_HOUR = 7;
const HOUR_PX = 48;
/** Phones show one day, so an hour gets more height and the card can carry the full name. */
const MOBILE_HOUR_PX = 64;
const MOBILE_VIEW_KEY = "alivia:agenda:mobileView";
const COMMITMENT_HATCH = "repeating-linear-gradient(135deg, hsl(var(--muted-foreground) / 0.14) 0 6px, transparent 6px 12px)";
const DEFAULT_END_HOUR = 20;

function getTimeRange(apts: Appointment[]): string[] {
  let minH = DEFAULT_START_HOUR;
  let maxH = DEFAULT_END_HOUR;
  for (const a of apts) {
    const h = parseInt(a.appointment_time?.slice(0, 2) || "9", 10);
    if (h < minH) minH = h;
    const endH = Math.ceil(((toMinutes(a.appointment_time) ?? h * 60) + (a.duration_minutes || 50)) / 60) - 1;
    if (endH > maxH) maxH = endH;
  }
  const slots: string[] = [];
  for (let h = minH; h <= maxH; h++) {
    slots.push(`${String(h).padStart(2, "0")}:00`);
  }
  return slots;
}

function getAptsForSlot(apts: Appointment[], slotHour: string): Appointment[] {
  const h = parseInt(slotHour.slice(0, 2), 10);
  return apts.filter((a) => {
    const ah = parseInt(a.appointment_time?.slice(0, 2) || "0", 10);
    return ah === h;
  });
}

type RecurrencePayload = { appointment_time: string; professional_id: string | null; patient_name: string; patient_email: string | null };
/** Appointments already sitting on the series' dates at the same hour:minute, in the same care scope. */
async function fetchSeriesOccupants(dates: string[], payload: RecurrencePayload, clinicId: string | null | undefined): Promise<SlotOccupant[]> {
  if (!dates.length) return [];
  const hhmm = payload.appointment_time.slice(0, 5);
  let q = (supabase.from("professional_appointments" as any) as any)
    .select("appointment_date, appointment_time, professional_id, patient_name, patient_email")
    .in("appointment_date", dates).neq("status", "cancelled")
    .gte("appointment_time", `${hhmm}:00`).lte("appointment_time", `${hhmm}:59`);
  if (clinicId) q = q.eq("clinic_id", clinicId);
  else q = q.eq("professional_id", payload.professional_id).is("clinic_id", null);
  const { data, error } = await q;
  // Without the occupancy read we cannot rule out duplicates: abort instead of guessing.
  if (error) throw error;
  return (data as SlotOccupant[]) || [];
}
const shortDates = (ds: string[]) => ds.map((d) => d.split("-").reverse().slice(0, 2).join("/")).join(", ");
function seriesNotes(language: string, duplicates: string[], shared: string[]): string | undefined {
  const parts: string[] = [];
  if (duplicates.length) {
    parts.push(language === "pt" ? `${duplicates.length} data(s) puladas porque este paciente já estava agendado nesse horário: ${shortDates(duplicates)}.`
      : language === "es" ? `${duplicates.length} fecha(s) omitidas porque este paciente ya tenía cita en ese horario: ${shortDates(duplicates)}.`
      : `${duplicates.length} date(s) skipped because this patient was already booked at that time: ${shortDates(duplicates)}.`);
  }
  if (shared.length) {
    parts.push(language === "pt" ? `${shared.length} data(s) dividem o horário com outro atendimento.`
      : language === "es" ? `${shared.length} fecha(s) comparten el horario con otra cita.`
      : `${shared.length} date(s) share the time with another appointment.`);
  }
  return parts.length ? parts.join(" ") : undefined;
}

const ProSchedule = ({ professionalId, clinicId, patientEmails, onViewPatient, isSimulated = false }: ProScheduleProps) => {
  const { t, language } = useLanguage();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const locale = language === "en" ? enUS : language === "es" ? es : ptBR;
  const isPt = language === "pt";

  const L = (pt: string, en: string, esText: string) => (language === "pt" ? pt : language === "es" ? esText : en);
  // Phones show one day at a time (the selected viewDate); tablet and desktop keep the week.
  const daysToShow = isMobile ? 1 : (isSimulated ? 5 : 7);
  const hourPx = isMobile ? MOBILE_HOUR_PX : HOUR_PX;
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    // Demo data sits on weekdays (see mockClinicData): on a weekend open on the next Monday.
    if (isSimulated && (d.getDay() === 0 || d.getDay() === 6)) return addDays(d, d.getDay() === 6 ? 2 : 1);
    return d;
  });
  const startDate = isMobile ? viewDate : startOfWeek(viewDate, { weekStartsOn: 1 });
  const [mobileView, setMobileView] = useState<"grid" | "list">(() => {
    try { return localStorage.getItem(MOBILE_VIEW_KEY) === "list" ? "list" : "grid"; } catch { return "grid"; }
  });
  const chooseMobileView = (v: "grid" | "list") => {
    setMobileView(v);
    try { localStorage.setItem(MOBILE_VIEW_KEY, v); } catch { /* private mode */ }
  };
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());
  useEffect(() => {
    if (!isMobile) return;
    const id = setInterval(() => setNowTick(new Date()), 60_000);
    return () => clearInterval(id);
  }, [isMobile]);

  const [appointments, setAppointments] = useState<Appointment[]>(isSimulated ? (DEMO_APPOINTMENTS as Appointment[]) : []);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteScope, setDeleteScope] = useState<"one" | "following">("one");
  const [deleting, setDeleting] = useState(false);
  // Service change on one card: ask whether the patient's other open cards follow it.
  const [spreadRequest, setSpreadRequest] = useState<ServiceSpreadRequest | null>(null);
  const spreadResolver = useRef<((ids: string[] | null) => void) | null>(null);
  const appointmentsRef = useRef<Appointment[]>([]);
  const [batchConfirming, setBatchConfirming] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [knownPatients, setKnownPatients] = useState<KnownPatient[]>([]);
  const [serviceFilters, setServiceFilters] = useState<string[]>([]);
  const [customServices, setCustomServices] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    if (isSimulated || (!clinicId && !professionalId)) { setCustomServices([]); return; }
    let alive = true;
    (async () => {
      let q = (supabase.from("care_services" as any) as any)
        .select("id, name").eq("active", true).eq("service_type", CUSTOM_SERVICE_TYPE).order("name");
      q = clinicId ? q.eq("clinic_id", clinicId) : q.is("clinic_id", null).eq("professional_id", professionalId);
      const { data } = await q;
      if (alive) setCustomServices(Array.isArray(data) ? data : []);
    })();
    return () => { alive = false; };
  }, [clinicId, professionalId, isSimulated]);
  const isServiceVisible = (apt: { service_type?: string | null; service_id?: string | null }) =>
    serviceFilters.length === 0 || serviceFilters.includes(serviceFilterKey(apt));
  const toggleServiceFilter = (key: string) =>
    setServiceFilters((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const [formProfessionalId, setFormProfessionalId] = useState(professionalId || "");
  const [evolutionReloadTick, setEvolutionReloadTick] = useState(0);

  // ---- Appointment modal: single source of truth, fresh per open ----
  type ModalState = {
    open: boolean;
    sessionId: number;
    apt: Appointment | null;
    defaultDate: Date;
    defaultTime: string;
  };
  const [modalState, setModalState] = useState<ModalState>({
    open: false, sessionId: 0, apt: null, defaultDate: new Date(), defaultTime: "09:00",
  });
  const modalSessionRef = useRef(0);
  const gridScrollRef = useRef<HTMLDivElement | null>(null);

  // Block iOS pinch / double-tap zoom while the schedule is open
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", prevent as EventListener, { passive: false } as any);
    document.addEventListener("gesturechange", prevent as EventListener, { passive: false } as any);
    // Reset any existing zoom by re-applying the viewport meta
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta) {
      const c = meta.getAttribute("content") || "";
      meta.setAttribute("content", c + ", user-scalable=no");
      setTimeout(() => meta.setAttribute("content", c), 300);
    }
    return () => {
      document.removeEventListener("gesturestart", prevent as EventListener);
      document.removeEventListener("gesturechange", prevent as EventListener);
    };
  }, []);

  // Clinic professionals for secretary mode
  const [clinicProfessionals, setClinicProfessionals] = useState<{ id: string; full_name: string }[]>([]);
  const isClinicOnlyMode = !professionalId && !!clinicId;
  const { canManageClinic, isClinicSecretary, isClinicOwner } = useClinic();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  // Clinic grid governance: only owner/admin/secretary create, move or delete slots.
  const canEditGrid = isSimulated || !clinicId || canManageClinic;
  // What this member may see is enforced by the database; this only explains the reduced view.
  const [agendaAccess, setAgendaAccess] = useState<{ scope: AgendaScope; services: string[] } | null>(null);
  useEffect(() => {
    if (!clinicId || isSimulated || !user?.id || canManageClinic) { setAgendaAccess(null); return; }
    let alive = true;
    (async () => {
      const { data } = await (supabase.from("clinic_members") as any)
        .select("agenda_scope, agenda_services").eq("clinic_id", clinicId).eq("user_id", user.id).maybeSingle();
      if (alive) setAgendaAccess(data ? { scope: normalizeAgendaScope(data.agenda_scope), services: Array.isArray(data.agenda_services) ? data.agenda_services : [] } : null);
    })();
    return () => { alive = false; };
  }, [clinicId, isSimulated, user?.id, canManageClinic]);

  useEffect(() => {
    if (!clinicId || isSimulated) {
      if (isSimulated) {
        const simPros = DEMO_TEAM.filter(t => t.role === "owner" || t.role === "therapist")
          .map(t => ({ id: t.id, full_name: t.full_name }));
        setClinicProfessionals(simPros);
        if (simPros.length > 0 && !professionalId) setFormProfessionalId(simPros[0].id);
      }
      return;
    }
    const fetchClinicPros = async () => {
      const { data: members } = await supabase
        .from("clinic_members")
        .select("user_id")
        .eq("clinic_id", clinicId)
        .eq("status", "active")
        .in("role", ["owner", "therapist", "osteopath", "pilates_instructor", "doctor", "rpg_specialist", "massage_therapist"]);
      if (!members || members.length === 0) return;
      const userIds = members.map((m) => m.user_id);
      const { data: pros } = await supabase
        .from("professionals")
        .select("id, full_name")
        .in("user_id", userIds);
      setClinicProfessionals(pros || []);
      if (pros && pros.length > 0 && !professionalId) {
        setFormProfessionalId(pros[0].id);
      }
    };
    fetchClinicPros();
  }, [clinicId, professionalId, isSimulated]);

  // Drag state
  const [draggedApt, setDraggedApt] = useState<Appointment | null>(null);
  const [dropTarget, setDropTarget] = useState<{ date: string; hour?: string } | null>(null);

  const days = Array.from({ length: daysToShow }, (_, i) => addDays(startDate, i));
  // On phones the whole week is loaded, so the week strip can mark days and switching day needs no reload.
  const stripDays = weekOf(viewDate);
  const loadedDays = isMobile ? stripDays : days;
  const rangeStart = format(loadedDays[0], "yyyy-MM-dd");
  const rangeEnd = format(loadedDays[loadedDays.length - 1], "yyyy-MM-dd");

  const timeSlots = getTimeRange(appointments);
  appointmentsRef.current = appointments;
  const requestGate = useRef(createLatestRequestGate());
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchAppointments = useCallback(async () => {
    const isCurrent = requestGate.current.start();
    if (isSimulated) { setLoading(false); return; }
    if (!clinicId && !professionalId) { setLoading(false); return; }
    setLoading(true);
    let query = (supabase.from("professional_appointments" as any) as any)
      .select("*")
      .gte("appointment_date", rangeStart)
      .lte("appointment_date", rangeEnd)
      .order("appointment_time", { ascending: true });
    if (clinicId) {
      query = query.eq("clinic_id", clinicId);
    } else {
      query = query.eq("professional_id", professionalId).is("clinic_id", null);
    }
    const { data, error } = await query;
    if (!isCurrent()) return;
    if (error) {
      setLoadError(error.message);
      setLoading(false);
      return;
    }
    setLoadError(null);
    setAppointments((data as Appointment[]) || []);
    setLoading(false);
  }, [professionalId, clinicId, rangeStart, rangeEnd, isSimulated]);

  useEffect(() => {
    setAppointments(isSimulated ? (DEMO_APPOINTMENTS as Appointment[]) : []);
    void fetchAppointments();
    return () => requestGate.current.invalidate();
  }, [fetchAppointments, isSimulated]);

  const [evolutionMap, setEvolutionMap] = useState<Map<string, EvolutionInfo>>(new Map());
  // Agenda evolutions are session notes linked to the appointment (any patient, with or without e-mail).
  const [sessionNoteMap, setSessionNoteMap] = useState<Map<string, EvolutionInfo>>(new Map());
  useEffect(() => {
    if (isSimulated) { setSessionNoteMap(new Map()); return; }
    const ids = appointments.map(a => a.id).filter(Boolean);
    if (ids.length === 0) { setSessionNoteMap(new Map()); return; }
    let cancelled = false;
    (async () => {
      const map = new Map<string, EvolutionInfo>();
      for (let i = 0; i < ids.length; i += 200) {
        const { data } = await (supabase.from("session_notes" as any) as any)
          .select("appointment_id, content, created_at").in("appointment_id", ids.slice(i, i + 200));
        (data || []).forEach((r: any) => {
          const prev = map.get(r.appointment_id);
          if (!prev || new Date(r.created_at).getTime() > new Date(prev.at).getTime()) {
            map.set(r.appointment_id, { at: r.created_at, content: r.content || "", kind: "note" } as EvolutionInfo);
          }
        });
      }
      if (!cancelled) setSessionNoteMap(map);
    })();
    return () => { cancelled = true; };
  }, [appointments, isSimulated, evolutionReloadTick]);
  useEffect(() => {
    if (isSimulated) { setEvolutionMap(new Map()); return; }
    const emails = Array.from(new Set(appointments.map(a => a.patient_email).filter(Boolean))) as string[];
    if (emails.length === 0) { setEvolutionMap(new Map()); return; }
    let cancelled = false;
    const load = async () => {
      const startISO = `${rangeStart}T00:00:00`;
      const endISO = `${rangeEnd}T23:59:59`;
      const scopedProfessionalId = professionalId || formProfessionalId || appointments[0]?.professional_id || null;
      let aq = supabase
        .from("assessments")
        .select("id, patient_email, created_at, diagnosis, anamnesis_data")
        .in("patient_email", emails)
        .gte("created_at", startISO)
        .lte("created_at", endISO);
      if (clinicId) aq = aq.eq("clinic_id", clinicId);
      else if (scopedProfessionalId) aq = aq.eq("professional_id", scopedProfessionalId).is("clinic_id", null);
      const { data: assess } = await aq;
      const map = new Map<string, EvolutionInfo>();
      const assessmentById = new Map<string, any>();
      const upsert = (key: string, info: EvolutionInfo) => {
        const prev = map.get(key);
        if (!prev || new Date(info.at).getTime() > new Date(prev.at).getTime()) map.set(key, info);
      };
      (assess || []).forEach((r: any) => {
        if (r.id) assessmentById.set(r.id, r);
        const day = (r.created_at as string).slice(0, 10);
        const diag = r.diagnosis?.primary_hypothesis || r.diagnosis?.hypothesis || r.diagnosis?.summary || "";
        const chief = r.anamnesis_data?.chief_complaint || "";
        const content = [diag, chief].filter(Boolean).join(" — ") || (isPt ? "Avaliação registrada" : "Assessment recorded");
        upsert(buildEvolutionDayKey(r.patient_email, day), { at: r.created_at, content, kind: "assessment" });
      });

      let noteAssessmentQuery = supabase
        .from("assessments")
        .select("id, patient_email")
        .in("patient_email", emails);

      if (clinicId) noteAssessmentQuery = noteAssessmentQuery.eq("clinic_id", clinicId);
      else if (scopedProfessionalId) noteAssessmentQuery = noteAssessmentQuery.eq("professional_id", scopedProfessionalId).is("clinic_id", null);

      const { data: noteAssessments } = await noteAssessmentQuery;
      (noteAssessments || []).forEach((r: any) => {
        if (r.id && r.patient_email && !assessmentById.has(r.id)) {
          assessmentById.set(r.id, r);
        }
      });

      const assessmentIds = Array.from(assessmentById.keys());
      let notes: any[] | null = null;
      if (assessmentIds.length > 0) {
        let nq = supabase
          .from("professional_notes")
          .select("assessment_id, updated_at, content")
          .in("assessment_id", assessmentIds);

        if (scopedProfessionalId) {
          nq = nq.eq("professional_id", scopedProfessionalId);
        }

        const { data } = await nq;
        notes = data;
      }

      (notes || []).forEach((r: any) => {
        const relatedAssessment = assessmentById.get(r.assessment_id);
        const email = relatedAssessment?.patient_email;
        if (!email) return;

        const entries = parseEvolutionEntries(r.content || "");
        entries.forEach((entry) => {
          if (!entry.appointmentDate || entry.appointmentDate < rangeStart || entry.appointmentDate > rangeEnd) return;
          const key = buildEvolutionKey(email, entry.appointmentDate, entry.appointmentTime);
          upsert(key, {
            at: entry.at || r.updated_at,
            content: entry.content || r.content || "",
            kind: "note",
          });
        });

        const fallbackDay = (r.updated_at as string).slice(0, 10);
        if (fallbackDay >= rangeStart && fallbackDay <= rangeEnd) {
          upsert(buildEvolutionDayKey(email, fallbackDay), { at: r.updated_at, content: r.content || "", kind: "note" });
        }
      });
      if (!cancelled) setEvolutionMap(map);
    };
    load();
    return () => { cancelled = true; };
  }, [appointments, rangeStart, rangeEnd, clinicId, professionalId, formProfessionalId, isSimulated, isPt, evolutionReloadTick]);

  // Realtime: auto-refresh appointments on changes
  useEffect(() => {
    if (isSimulated) return;
    const filter = clinicId
      ? `clinic_id=eq.${clinicId}`
      : professionalId
        ? `professional_id=eq.${professionalId}`
        : null;
    if (!filter) return;
    const channel = supabase
      .channel(`schedule-rt-${clinicId || professionalId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "professional_appointments", filter },
        () => { fetchAppointments(); }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [clinicId, professionalId, isSimulated, fetchAppointments]);

  // Instant refresh when a request is approved (realtime may not reach every mount)
  useEffect(() => {
    if (isSimulated) return;
    const handler = () => { void fetchAppointments(); };
    window.addEventListener("alivia:appointments-changed", handler);
    return () => window.removeEventListener("alivia:appointments-changed", handler);
  }, [isSimulated, fetchAppointments]);

  useEffect(() => {
    if (isSimulated) return;
    const fetchPatients = async () => {
      const map = new Map<string, KnownPatient>();
      const addEntry = (name?: string | null, email?: string | null) => {
        const nm = (name || "").trim();
        const em = (email || "").trim();
        if (!nm && !em) return;
        const key = em ? em.toLowerCase() : `name:${nm.toLowerCase()}`;
        if (!map.has(key)) map.set(key, { name: nm || em, email: em });
      };
      if (clinicId) {
        const { data: patientsData } = await (supabase.from("patients" as any) as any)
          .select("full_name, email")
          .eq("clinic_id", clinicId);
        (patientsData as any[] | null)?.forEach((p) => addEntry(p.full_name, p.email));
        const { data: assessData } = await supabase
          .from("assessments")
          .select("patient_name, patient_email")
          .eq("clinic_id", clinicId)
          .not("patient_email", "is", null);
        assessData?.forEach((a) => addEntry(a.patient_name, a.patient_email));
        const { data: aptData } = await (supabase.from("professional_appointments" as any) as any)
          .select("patient_name, patient_email")
          .eq("clinic_id", clinicId)
          .not("patient_email", "is", null);
        (aptData as any[] | null)?.forEach((a) => addEntry(a.patient_name, a.patient_email));
      } else if (professionalId) {
        const { data: patientsData } = await (supabase.from("patients" as any) as any)
          .select("full_name, email")
          .eq("professional_id", professionalId).is("clinic_id", null);
        (patientsData as any[] | null)?.forEach((p) => addEntry(p.full_name, p.email));
        const { data: assessData } = await supabase
          .from("assessments")
          .select("patient_name, patient_email")
          .eq("professional_id", professionalId).is("clinic_id", null)
          .not("patient_email", "is", null);
        assessData?.forEach((a) => addEntry(a.patient_name, a.patient_email));
        const { data: aptData } = await (supabase.from("professional_appointments" as any) as any)
          .select("patient_name, patient_email")
          .eq("professional_id", professionalId).is("clinic_id", null)
          .not("patient_email", "is", null);
        (aptData as any[] | null)?.forEach((a) => addEntry(a.patient_name, a.patient_email));
      }
      setKnownPatients(Array.from(map.values()));
    };
    fetchPatients();
  }, [professionalId, clinicId]);

  const navigateWeek = (dir: number) => setViewDate((prev) => addDays(prev, dir * (isMobile ? 7 : daysToShow)));

  // ---- Modal lifecycle ----
  const closeAppointmentModal = useCallback(() => {
    setModalState((s) => ({ ...s, open: false }));
  }, []);

  const openNew = useCallback((date?: Date, time?: string) => {
    modalSessionRef.current += 1;
    setModalState({
      open: true,
      sessionId: modalSessionRef.current,
      apt: null,
      defaultDate: date || new Date(),
      defaultTime: time || "09:00",
    });
  }, []);

  const firstStepsTarget = searchParams.get("gettingStarted");
  useEffect(() => {
    if (firstStepsTarget !== "appointment" || !canEditGrid || isSimulated) return;
    openNew();
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("gettingStarted");
      return next;
    }, { replace: true });
  }, [firstStepsTarget, canEditGrid, isSimulated, openNew, setSearchParams]);

  const openEdit = useCallback((apt: Appointment) => {
    modalSessionRef.current += 1;
    setModalState({
      open: true,
      sessionId: modalSessionRef.current,
      apt,
      defaultDate: new Date(apt.appointment_date + "T12:00:00"),
      defaultTime: apt.appointment_time?.slice(0, 5) || "09:00",
    });
  }, []);

  /**
   * When an edit changes the service, finds the same patient's other open cards in this care scope
   * and asks which ones follow. Returns the chosen ids, or null when the user goes back to the editor.
   */
  const resolveServiceSpread = useCallback(async (
    editId: string, payload: AppointmentEditorPayload, seriesRebuilt: boolean,
  ): Promise<{ ids: string[] | null; unchecked?: boolean }> => {
    const cols = "id, patient_name, patient_email, appointment_date, appointment_time, status, service_type, service_id, series_id";
    const tbl = () => (supabase.from("professional_appointments" as any) as any);
    const today = format(new Date(), "yyyy-MM-dd");
    let before: SpreadRow | null = null;
    let rows: SpreadRow[] = [];
    let unchecked = false;
    if (isSimulated) {
      before = (appointmentsRef.current.find((a) => a.id === editId) as unknown as SpreadRow) || null;
      rows = appointmentsRef.current as unknown as SpreadRow[];
    } else {
      const { data: saved, error: savedErr } = await tbl().select(cols).eq("id", editId).maybeSingle();
      before = savedErr ? ((appointmentsRef.current.find((a) => a.id === editId) as unknown as SpreadRow) || null) : saved;
      if (!before || sameService(before, payload) || before.service_type === "compromisso" || payload.service_type === "compromisso") return { ids: [] };
      const email = (before.patient_email || "").trim();
      let q = tbl().select(cols).eq("status", "scheduled").neq("id", editId)
        .gte("appointment_date", format(addDays(new Date(), -30), "yyyy-MM-dd"))
        .order("appointment_date", { ascending: true }).limit(400);
      q = clinicId ? q.eq("clinic_id", clinicId) : q.eq("professional_id", professionalId).is("clinic_id", null);
      q = email ? q.ilike("patient_email", email) : q.eq("patient_name", before.patient_name || "");
      const { data, error } = await q;
      if (error) unchecked = true;
      rows = (data as SpreadRow[]) || [];
    }
    if (!before) return { ids: [] };
    const cands = spreadCandidates({ before, after: payload, rows, today, seriesRebuiltAfter: seriesRebuilt ? payload.appointment_date : null });
    if (!cands.length) return { ids: [], unchecked };
    // Catalog names (inactive included) so each date shows the service it carries today.
    const names = new Map<string, string>();
    const svcIds = Array.from(new Set([before.service_id, payload.service_id, ...cands.map((c) => c.service_id)].filter(Boolean))) as string[];
    if (svcIds.length && !isSimulated) {
      const { data } = await (supabase.from("care_services" as any) as any).select("id, name").in("id", svcIds);
      ((data as { id: string; name: string }[]) || []).forEach((s) => names.set(s.id, s.name));
    }
    const lang = language === "en" || language === "es" ? language : "pt";
    const label = (r: { service_type?: string | null; service_id?: string | null }) =>
      (r.service_id && names.get(r.service_id)) || SERVICE_TYPE_LABELS[r.service_type || "fisioterapia"]?.[lang] || r.service_type || "";
    const ids = await new Promise<string[] | null>((resolve) => {
      spreadResolver.current = resolve;
      setSpreadRequest({
        patientName: before!.patient_name || payload.patient_name,
        fromLabel: label(before!), toLabel: label(payload),
        candidates: cands.map((c) => ({ ...c, serviceLabel: label(c) })),
      });
    });
    return { ids, unchecked };
  }, [clinicId, professionalId, isSimulated, language]);
  const closeSpread = (ids: string[] | null) => {
    setSpreadRequest(null);
    spreadResolver.current?.(ids);
    spreadResolver.current = null;
  };

  // ---- Mutations (called by child or local handlers) ----
  const handleSubmitAppointment = useCallback(async ({
    isEdit, editId, payload, extras,
  }: {
    isEdit: boolean;
    editId: string | null;
    payload: AppointmentEditorPayload;
    extras: AppointmentEditorExtras;
  }): Promise<boolean> => {
    try {
      const effectiveProfId = payload.professional_id;
      let spreadIds: string[] = [];
      let spreadUnchecked = false;
      if (isEdit && editId) {
        const asked = await resolveServiceSpread(editId, payload, !!extras.recurrence);
        if (asked.ids === null) return false; // back to the editor, nothing saved
        spreadIds = asked.ids;
        spreadUnchecked = !!asked.unchecked;
      }
      const serviceOnly = { service_type: payload.service_type, service_id: payload.service_id ?? null };
      const lang3 = language === "en" || language === "es" ? language : "pt";
      if (isSimulated) {
        if (isEdit && editId) {
          setAppointments(prev => prev.map(a => a.id === editId ? { ...a, ...payload } : spreadIds.includes(a.id) ? { ...a, ...serviceOnly } : a));
          if (spreadIds.length) {
            toast({ title: { pt: `Serviço trocado neste e em mais ${spreadIds.length} agendamento(s)`, en: `Service changed here and on ${spreadIds.length} more appointment(s)`, es: `Servicio cambiado en esta y en ${spreadIds.length} cita(s) más` }[lang3] });
            closeAppointmentModal();
            return true;
          }
        } else {
          const newApt: Appointment = { id: `sim-${Date.now()}`, ...payload, status: "scheduled", created_at: new Date().toISOString() };
          setAppointments(prev => [...prev, newApt]);
        }
        toast({ title: isEdit ? t("schedule.updated") : t("schedule.created") });
        closeAppointmentModal();
        return true;
      }

      let seriesToast: { title: string; description?: string; variant?: "destructive"; duration?: number } | null = null;
      let spreadToast: typeof seriesToast = null;
      const isCommitmentPayload = payload.service_type === "compromisso";
      const trimmedEmail = (payload.patient_email || "").trim();
      const patientRow: any = {
        full_name: payload.patient_name,
        email: trimmedEmail || null,
        cpf: extras.cpf.replace(/\D/g, "") || null,
        birth_date: extras.birth_date || null,
        phone: extras.phone.replace(/\D/g, "") || null,
        address: extras.address.trim() || null,
      };
      if (clinicId) patientRow.clinic_id = clinicId;
      else if (effectiveProfId) patientRow.professional_id = effectiveProfId;

      if (isEdit && editId) {
        const { error: saveErr } = await (supabase.from("professional_appointments" as any) as any)
          .update(payload).eq("id", editId);
        if (saveErr) throw saveErr;
        if (spreadIds.length) {
          // Only cards still open: a session realized meanwhile keeps the service it was delivered with.
          const { data: changed, error: spreadErr } = await (supabase.from("professional_appointments" as any) as any)
            .update(serviceOnly).in("id", spreadIds).eq("status", "scheduled").select("id");
          const n = spreadErr ? 0 : ((changed as unknown[]) || []).length;
          const missed = spreadIds.length - n;
          spreadToast = {
            title: n
              ? { pt: `Serviço trocado neste e em mais ${n} agendamento(s)`, en: `Service changed here and on ${n} more appointment(s)`, es: `Servicio cambiado en esta y en ${n} cita(s) más` }[lang3]
              : { pt: "Só este agendamento foi alterado", en: "Only this appointment was changed", es: "Solo se cambió esta cita" }[lang3],
            description: missed
              ? { pt: `${missed} agendamento(s) escolhido(s) não foram alterados. Confira na Agenda.`, en: `${missed} chosen appointment(s) were not changed. Check the schedule.`, es: `${missed} cita(s) elegida(s) no se cambiaron. Revise la Agenda.` }[lang3]
              : undefined,
            variant: missed ? "destructive" : undefined,
            duration: missed ? 9000 : 4000,
          };
        } else if (spreadUnchecked) {
          spreadToast = {
            title: t("schedule.updated"),
            description: { pt: "Não foi possível conferir os outros agendamentos deste paciente; só este foi alterado.", en: "The patient's other appointments could not be checked; only this one changed.", es: "No se pudieron revisar las otras citas del paciente; solo se cambió esta." }[lang3],
            duration: 9000,
          };
        }
        const rule = extras.recurrence;
        if (rule) {
          const tbl = () => (supabase.from("professional_appointments" as any) as any);
          // Read the series from the saved row: the on-screen list can be older than this dialog.
          const { data: savedRow, error: savedErr } = await tbl().select("series_id").eq("id", editId).maybeSingle();
          const current = savedErr ? (appointments.find((a: any) => a.id === editId) as any) : savedRow;
          const existingSeries: string | null = current?.series_id ?? null;
          // Replace only future, still-scheduled occurrences of this series; realized sessions stay.
          if (existingSeries) {
            const { error: delErr } = await tbl().delete()
              .eq("series_id", existingSeries).gt("appointment_date", payload.appointment_date).eq("status", "scheduled");
            if (delErr) throw delErr;
          }
          if (rule.freq === "none") {
            await tbl().update({ series_id: null, recurrence_rule: null }).eq("id", editId);
          } else {
            const seriesId = existingSeries || crypto.randomUUID();
            await tbl().update({ series_id: seriesId, recurrence_rule: rule }).eq("id", editId);
            const all = expandRecurrence(payload.appointment_date, rule).filter((d) => d !== payload.appointment_date);
            let created = 0;
            const taken = await fetchSeriesOccupants(all, payload, clinicId);
            const plan = planRecurrenceDates(all, { time: payload.appointment_time, professional_id: payload.professional_id, patient_name: payload.patient_name, patient_email: payload.patient_email }, taken);
            const rows = plan.free.map((d) => ({ ...payload, appointment_date: d, service_type: payload.service_type || "fisioterapia", series_id: seriesId, recurrence_rule: rule, status: "scheduled" }));
            if (rows.length) {
              const { error } = await tbl().insert(rows);
              if (error) throw error;
            }
            created = rows.length;
            const note = seriesNotes(language, plan.duplicates, plan.shared);
            seriesToast = {
              title: language === "pt" ? `Repetição ajustada: ${created} próximo(s) agendamento(s)` : `Recurrence updated: ${created} upcoming`,
              description: note,
              duration: note ? 9000 : 4000,
            };
          }
        }
        if (!isCommitmentPayload && (trimmedEmail || payload.patient_name)) {
          let matchQuery = (supabase.from("patients" as any) as any).select("id");
          if (clinicId) matchQuery = matchQuery.eq("clinic_id", clinicId);
          else if (effectiveProfId) matchQuery = matchQuery.eq("professional_id", effectiveProfId).is("clinic_id", null);
          if (trimmedEmail) matchQuery = matchQuery.eq("email", trimmedEmail);
          else matchQuery = matchQuery.eq("full_name", payload.patient_name);
          const { data: existing } = await matchQuery.limit(1);
          if (existing && existing.length > 0) {
            await (supabase.from("patients" as any) as any).update(patientRow).eq("id", existing[0].id);
          } else if (clinicId || effectiveProfId) {
            await (supabase.from("patients" as any) as any).insert(patientRow);
          }
          window.dispatchEvent(new CustomEvent("reload-pro-patients"));
        }
      } else {
        const rule = extras.recurrence;
        if (rule && rule.freq !== "none") {
          const all = expandRecurrence(payload.appointment_date, rule);
          const taken = await fetchSeriesOccupants(all, payload, clinicId);
          const { free, duplicates, shared } = planRecurrenceDates(all, { time: payload.appointment_time, professional_id: payload.professional_id, patient_name: payload.patient_name, patient_email: payload.patient_email }, taken);
          const seriesId = crypto.randomUUID();
          const rows = free.map((d) => ({ ...payload, appointment_date: d, service_type: payload.service_type || "fisioterapia", series_id: seriesId, recurrence_rule: rule }));
          if (rows.length) {
            const { error } = await (supabase.from("professional_appointments" as any) as any).insert(rows);
            if (error) throw error;
          }
          const note = seriesNotes(language, duplicates, shared);
          seriesToast = {
            title: rows.length
              ? (language === "pt" ? `${rows.length} atendimento(s) criados na série` : language === "es" ? `${rows.length} cita(s) creadas en la serie` : `${rows.length} appointment(s) created`)
              : (language === "pt" ? "Nenhum atendimento novo foi criado" : language === "es" ? "No se creó ninguna cita nueva" : "No new appointment was created"),
            description: note,
            variant: rows.length ? undefined : "destructive",
            duration: note ? 9000 : 4000,
          };
        } else {
          const { error } = await (supabase.from("professional_appointments" as any) as any).insert(payload);
          if (error) throw error;
        }
        if (!isCommitmentPayload && extras.selectedPatientKey === "__new__" && payload.patient_name && (clinicId || effectiveProfId)) {
          // Cadastra o paciente na tabela `patients` para aparecer na aba Profissional.
          // NÃO cria mais um assessment placeholder com status "completed" — isso disparava
          // o toast de "Avaliação concluída" e fazia o card mostrar uma avaliação fantasma.
          await (supabase.from("patients" as any) as any).upsert(patientRow, { ignoreDuplicates: true });
          window.dispatchEvent(new CustomEvent("reload-pro-patients"));
          if (trimmedEmail) {
            toast({
              title: t("schedule.patient_created"),
              description: t("schedule.suggest_pre_assessment"),
              duration: 8000,
            });
          }
        }
      }

      // The series summary is the last word: the generic confirmation used to replace it on screen.
      // One toast shows at a time: the service summary joins the series one.
      if (seriesToast && spreadToast) seriesToast.description = [spreadToast.title, spreadToast.description, seriesToast.description].filter(Boolean).join(" ");
      toast(seriesToast ?? spreadToast ?? { title: isEdit ? t("schedule.updated") : t("schedule.created") });
      closeAppointmentModal();
      setKnownPatients((prev) => {
        if (trimmedEmail && !prev.find((p) => p.email === trimmedEmail)) {
          return [...prev, { name: payload.patient_name, email: trimmedEmail }];
        }
        return prev;
      });
      fetchAppointments();
      return true;
    } catch {
      toast({ title: t("schedule.error"), variant: "destructive" });
      return false;
    }
  }, [clinicId, closeAppointmentModal, fetchAppointments, isSimulated, language, resolveServiceSpread, t, toast]);

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    if (isSimulated) {
      setAppointments(prev => prev.filter(a => a.id !== deleteId));
      toast({ title: t("schedule.deleted") });
      setDeleteId(null);
      closeAppointmentModal();
      setDeleting(false);
      return;
    }
    try {
      const target = appointments.find((a: any) => a.id === deleteId) as any;
      if (deleteScope === "following" && target?.series_id) {
        // Only future scheduled sessions of the series; realized ones stay.
        const { data: rows } = await (supabase.from("professional_appointments" as any) as any)
          .select("id").eq("series_id", target.series_id).gte("appointment_date", target.appointment_date).eq("status", "scheduled");
        const ids = (rows || []).map((r: any) => r.id);
        if (!ids.includes(deleteId)) ids.push(deleteId);
        await (supabase.from("professional_appointments" as any) as any).delete().in("id", ids);
      } else {
        await (supabase.from("professional_appointments" as any) as any).delete().eq("id", deleteId);
      }
      setDeleteScope("one");
      toast({ title: t("schedule.deleted") });
      setDeleteId(null);
      closeAppointmentModal();
      fetchAppointments();
    } catch {
      toast({ title: t("schedule.error"), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const handleMarkComplete = async (id: string) => {
    if (isSimulated) {
      setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: "completed" } : a));
      return;
    }
    await (supabase.from("professional_appointments" as any) as any)
      .update({ status: "completed" })
      .eq("id", id);
    fetchAppointments();
  };

  const handleSetStatus = async (id: string, newStatus: string) => {
    if (isSimulated) {
      setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: newStatus } : a));
      return;
    }
    const { data, error } = await (supabase.from("professional_appointments" as any) as any)
      .update({ status: newStatus })
      .eq("id", id).select("id").single();
    if (error) throw error;
    if (!data) throw new Error("Não foi possível confirmar o comparecimento salvo.");
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: newStatus } : a));
  };


  const todayStr = format(new Date(), "yyyy-MM-dd");
  const todayScheduledCount = appointments.filter(a => a.appointment_date === todayStr && a.status === "scheduled").length;

  // ---- Phone day view (presentation only) ----
  const selectedStr = format(viewDate, "yyyy-MM-dd");
  const serviceLabelOf = (apt: Appointment) => {
    if (apt.service_type === CUSTOM_SERVICE_TYPE && apt.service_id) {
      const custom = customServices.find((cs) => cs.id === apt.service_id);
      if (custom) return custom.name;
    }
    const labels = SERVICE_TYPE_LABELS[apt.service_type || "fisioterapia"];
    return labels ? (labels[language] || labels.en) : "";
  };
  const statusLabelOf = (apt: Appointment) =>
    apt.status === "cancelled" ? L("Cancelado", "Cancelled", "Cancelado")
      : apt.status !== "scheduled" && STATUS_LABELS[apt.status] ? (STATUS_LABELS[apt.status][language] || STATUS_LABELS[apt.status].en) : undefined;
  const evolutionOf = (apt: Appointment) => sessionNoteMap.get(apt.id) || (apt.patient_email ? (evolutionMap.get(buildEvolutionKey(apt.patient_email, apt.appointment_date, apt.appointment_time)) || evolutionMap.get(buildEvolutionDayKey(apt.patient_email, apt.appointment_date))) : undefined);
  const selectedDayApts = appointments
    .filter((a) => a.appointment_date === selectedStr && isServiceVisible(a))
    .sort((a, b) => (toMinutes(a.appointment_time) ?? 0) - (toMinutes(b.appointment_time) ?? 0));
  const listItems: AgendaListItem[] = !isMobile ? [] : selectedDayApts.map((apt) => ({
    id: apt.id,
    time: apt.appointment_time?.slice(0, 5) || "",
    end: endTimeFrom(apt.appointment_time, apt.duration_minutes || 50),
    name: apt.patient_name,
    serviceLabel: serviceLabelOf(apt),
    dotClass: SERVICE_TYPE_DOT[apt.service_type || "fisioterapia"] || "bg-muted-foreground",
    statusLabel: statusLabelOf(apt),
    cardClass: cn(STATUS_COLORS[apt.status] || STATUS_COLORS.scheduled, SERVICE_TYPE_COLORS[apt.service_type || "fisioterapia"] || ""),
    series: !!(apt as any).series_id,
    hasEvolution: !!evolutionOf(apt),
    cancelled: apt.status === "cancelled",
  }));
  const stripMarkers = isMobile ? dayMarkers(appointments, isServiceVisible) : new Map();

  // Open the day on the current hour (today) or on its first appointment, once per selected day.
  const scrolledDayRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isMobile || loading || mobileView !== "grid") return;
    if (scrolledDayRef.current === selectedStr) return;
    const container = gridScrollRef.current;
    if (!container) return;
    scrolledDayRef.current = selectedStr;
    const slot = initialScrollSlot(timeSlots, selectedDayApts.map((a) => a.appointment_time), selectedStr === todayStr, new Date());
    const cell = slot ? container.querySelector(`[data-cell-hour="${slot}"]`) as HTMLElement | null : null;
    if (!cell) { container.scrollTop = 0; return; }
    container.scrollTop += cell.getBoundingClientRect().top - container.getBoundingClientRect().top - 8;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, loading, mobileView, selectedStr]);

  // The list always opens at its top; going back to the grid re-centres it on the hour.
  useEffect(() => {
    if (!isMobile || mobileView !== "list") return;
    scrolledDayRef.current = null;
    if (gridScrollRef.current) gridScrollRef.current.scrollTop = 0;
  }, [isMobile, mobileView, selectedStr]);

  // Horizontal swipe over free grid area changes the day; cards keep tap and long-press for themselves.
  const swipeStart = useRef<{ x: number; y: number; at: number } | null>(null);
  const onGridTouchStart = (e: React.TouchEvent) => {
    swipeStart.current = null;
    if (!isMobile || e.touches.length !== 1) return;
    if ((e.target as HTMLElement).closest("[data-apt-card]")) return;
    swipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: Date.now() };
  };
  const onGridTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || !e.changedTouches.length) return;
    const step = swipeDayStep(e.changedTouches[0].clientX - start.x, e.changedTouches[0].clientY - start.y, Date.now() - start.at);
    if (step !== 0) setViewDate((prev) => addDays(prev, step));
  };
  const canImport = canEditGrid && !isSimulated && (!!professionalId || isClinicOnlyMode);
  const serviceChips = (large: boolean) => (
    <>
      <button
        type="button"
        onClick={() => setServiceFilters([])}
        className={cn("rounded-full font-medium border transition-colors", large ? "px-3.5 py-2 text-xs" : "px-2.5 py-1 text-[10px]",
          serviceFilters.length === 0 ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground hover:bg-muted"
        )}
      >
        {L("Todos", "All", "Todos")}
      </button>
      {[
        ...Object.entries(SERVICE_TYPE_LABELS).filter(([key]) => key !== CUSTOM_SERVICE_TYPE),
        ...customServices.map((cs) => [`svc:${cs.id}`, { pt: cs.name, en: cs.name, es: cs.name }] as [string, Record<string, string>]),
      ].map(([key, labels]) => {
        const active = serviceFilters.includes(key);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => toggleServiceFilter(key)}
            className={cn("rounded-full font-medium border transition-colors flex items-center gap-1.5", large ? "px-3.5 py-2 text-xs" : "px-2.5 py-1 text-[10px]",
              active ? "bg-foreground text-background border-foreground" : "border-border text-muted-foreground hover:bg-muted"
            )}
          >
            <span className={cn("w-2 h-2 rounded-full", SERVICE_TYPE_DOT[key.startsWith("svc:") ? CUSTOM_SERVICE_TYPE : key])} />
            {labels[language] || labels.en}
            {active && <Check className="h-3 w-3" />}
          </button>
        );
      })}
    </>
  );

  const handleBatchConfirm = async () => {
    const todayScheduled = appointments.filter(a => a.appointment_date === todayStr && a.status === "scheduled");
    if (todayScheduled.length === 0) return;
    setBatchConfirming(true);
    try {
      if (isSimulated) {
        setAppointments(prev => prev.map(a =>
          a.appointment_date === todayStr && a.status === "scheduled" ? { ...a, status: "completed" } : a
        ));
      } else {
        const ids = todayScheduled.map(a => a.id);
        await (supabase.from("professional_appointments" as any) as any)
          .update({ status: "completed" })
          .in("id", ids);
        await fetchAppointments();
      }
      toast({ title: isPt ? `${todayScheduled.length} atendimento(s) confirmado(s)` : `${todayScheduled.length} appointment(s) confirmed` });
    } catch {
      toast({ title: t("schedule.error"), variant: "destructive" });
    } finally {
      setBatchConfirming(false);
    }
  };

  // --- Drag & Drop (Pointer Events: works on mouse + touch) ---
  // We avoid HTML5 native DnD because it doesn't work on touch devices.
  const persistMove = async (apt: Appointment, dateStr: string, slotHour: string) => {
    const newTime = slotHour.slice(0, 2) + ":" + (apt.appointment_time?.slice(3, 5) || "00");
    const sameDate = apt.appointment_date === dateStr;
    const sameTime = apt.appointment_time?.slice(0, 2) === slotHour.slice(0, 2);
    if (sameDate && sameTime) return;

    setAppointments((prev) =>
      prev.map((a) => (a.id === apt.id ? { ...a, appointment_date: dateStr, appointment_time: newTime } : a))
    );
    if (isSimulated) {
      toast({ title: isPt ? "Agendamento movido" : "Appointment moved" });
      return;
    }
    try {
      await (supabase.from("professional_appointments" as any) as any)
        .update({ appointment_date: dateStr, appointment_time: newTime })
        .eq("id", apt.id);
      toast({ title: isPt ? "Agendamento movido" : "Appointment moved" });
    } catch {
      fetchAppointments();
      toast({ title: t("schedule.error"), variant: "destructive" });
    }
  };

  const handleCardPointerDown = (e: React.PointerEvent, apt: Appointment) => {
    // Only left mouse button or touch/pen
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    if (!canEditGrid) {
      const up = () => { window.removeEventListener("pointerup", up); openEdit(apt); };
      window.addEventListener("pointerup", up);
      return;
    }

    const cardEl = e.currentTarget as HTMLElement;
    const startX = e.clientX;
    const startY = e.clientY;
    const THRESHOLD = 6; // px before considered a drag (else click) — mouse only
    const isTouch = e.pointerType !== "mouse";
    const LONG_PRESS_MS = 600;
    let dragging = false;
    let ghost: HTMLElement | null = null;
    let didMove = false;
    let lastDropDate: string | null = null;
    let lastDropHour: string | null = null;
    let scrollRaf = 0;

    const beginDrag = () => {
      dragging = true;
      cardEl.style.opacity = "0.35";
      // Floating ghost preview
      ghost = cardEl.cloneNode(true) as HTMLElement;
      ghost.style.position = "fixed";
      ghost.style.pointerEvents = "none";
      ghost.style.zIndex = "9999";
      ghost.style.opacity = "0.9";
      ghost.style.width = `${cardEl.offsetWidth}px`;
      ghost.style.left = `${startX - cardEl.offsetWidth / 2}px`;
      ghost.style.top = `${startY - 12}px`;
      ghost.style.transform = "rotate(-1.5deg)";
      ghost.style.boxShadow = "0 8px 24px rgba(0,0,0,0.18)";
      document.body.appendChild(ghost);
      // Prevent text selection while dragging
      document.body.style.userSelect = "none";
    };

    const findCellAt = (x: number, y: number): { date: string; hour: string } | null => {
      // Hide ghost momentarily so elementFromPoint reads the cell beneath
      const prevDisplay = ghost?.style.display;
      if (ghost) ghost.style.display = "none";
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      if (ghost && prevDisplay !== undefined) ghost.style.display = prevDisplay;
      if (!el) return null;
      const cell = el.closest("[data-cell-date][data-cell-hour]") as HTMLElement | null;
      if (!cell) {
        // Phone day view: dropping on a day of the week strip moves the card to that day, same time.
        const dayEl = el.closest("[data-drop-day]") as HTMLElement | null;
        if (dayEl?.dataset.dropDay) return { date: dayEl.dataset.dropDay, hour: `${(apt.appointment_time || "09").slice(0, 2)}:00` };
        return null;
      }
      return { date: cell.dataset.cellDate!, hour: cell.dataset.cellHour! };
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        beginDrag();
      }
      didMove = true;
      ev.preventDefault();
      if (ghost) {
        ghost.style.left = `${ev.clientX - cardEl.offsetWidth / 2}px`;
        ghost.style.top = `${ev.clientY - 12}px`;
      }
      const target = findCellAt(ev.clientX, ev.clientY);
      if (target) {
        lastDropDate = target.date;
        lastDropHour = target.hour;
        setDropTarget({ date: target.date, hour: target.hour });
      } else {
        lastDropDate = null;
        lastDropHour = null;
        setDropTarget(null);
      }
      // Auto-scroll confined to the grid container (never the page/window)
      cancelAnimationFrame(scrollRaf);
      const container = gridScrollRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const margin = 48;
        let dxScroll = 0;
        let dyScroll = 0;
        if (ev.clientY < rect.top + margin) dyScroll = -10;
        else if (ev.clientY > rect.bottom - margin) dyScroll = 10;
        if (ev.clientX < rect.left + margin) dxScroll = -10;
        else if (ev.clientX > rect.right - margin) dxScroll = 10;
        if (dxScroll !== 0 || dyScroll !== 0) {
          scrollRaf = requestAnimationFrame(() => container.scrollBy(dxScroll, dyScroll));
        }
      }
    };

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      cardEl.style.opacity = "1";
      document.body.style.userSelect = "";
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
      ghost = null;
      cancelAnimationFrame(scrollRaf);
      setDropTarget(null);
    };

    const onUp = (ev: PointerEvent) => {
      if (dragging && didMove && lastDropDate && lastDropHour) {
        persistMove(apt, lastDropDate, lastDropHour);
        cleanup();
        // Suppress the synthetic click that would re-open the modal
        const blockClick = (cev: MouseEvent) => {
          cev.stopPropagation();
          cev.preventDefault();
          window.removeEventListener("click", blockClick, true);
        };
        window.addEventListener("click", blockClick, true);
        setTimeout(() => window.removeEventListener("click", blockClick, true), 50);
      } else if (!dragging) {
        // Treat as click → open editor
        cleanup();
        openEdit(apt);
      } else {
        cleanup();
      }
    };

    if (isTouch) {
      // Long-press: card only lifts after LONG_PRESS_MS without moving
      const blockTouchScroll = (tev: TouchEvent) => { if (dragging) tev.preventDefault(); };
      window.addEventListener("touchmove", blockTouchScroll, { passive: false });
      let pressTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
        pressTimer = null;
        beginDrag();
        cardEl.style.transform = "scale(1.04)";
        try { navigator.vibrate?.(15); } catch {}
      }, LONG_PRESS_MS);
      const cancelPress = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
      const onTouchMove = (ev: PointerEvent) => {
        if (!dragging) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 8) {
            cancelPress();
            endAll();
          }
          return;
        }
        onMove(ev);
      };
      const onTouchUp = (ev: PointerEvent) => {
        const wasPress = !!pressTimer;
        cancelPress();
        if (!dragging) {
          endAll();
          if (ev.type === "pointerup" && wasPress) openEdit(apt);
          return;
        }
        endAll();
        onUp(ev);
      };
      const endAll = () => {
        window.removeEventListener("pointermove", onTouchMove);
        window.removeEventListener("pointerup", onTouchUp);
        window.removeEventListener("pointercancel", onTouchUp);
        window.removeEventListener("touchmove", blockTouchScroll);
        cardEl.style.transform = "";
      };
      window.addEventListener("pointermove", onTouchMove, { passive: false });
      window.addEventListener("pointerup", onTouchUp);
      window.addEventListener("pointercancel", onTouchUp);
      return;
    }

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  return (
    <div className="space-y-3 max-w-full min-w-0 overflow-x-hidden" style={{ touchAction: "pan-x pan-y" }}>
      {/* Header */}
      {isMobile && (
        <div className="space-y-2" data-testid="agenda-mobile-header">
          <div className="flex items-center justify-between gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="min-w-0 truncate text-base font-semibold text-foreground capitalize px-1 py-0.5 rounded-md hover:bg-muted/60 focus:outline-none focus:ring-2 focus:ring-ring"
                  aria-label={L("Selecionar data", "Pick date", "Elegir fecha")}
                >
                  {format(viewDate, "MMMM yyyy", { locale })}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={viewDate} onSelect={(d) => d && setViewDate(d)} initialFocus locale={locale} className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button variant="outline" size="sm" className="text-xs h-8" onClick={() => setViewDate(new Date())}>
                {t("schedule.today")}
              </Button>
              {(todayScheduledCount > 0 || canImport) && (
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="h-8 w-8 relative" aria-label={L("Mais ações da agenda", "More schedule actions", "Más acciones de la agenda")}>
                      <MoreVertical className="h-4 w-4" />
                      {todayScheduledCount > 0 && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-500 border border-background" />}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {todayScheduledCount > 0 && (
                      <DropdownMenuItem disabled={batchConfirming} onSelect={() => void handleBatchConfirm()} className="gap-2">
                        <Check className="h-4 w-4 text-emerald-600" />
                        {L(`Confirmar ${todayScheduledCount} de hoje`, `Confirm today's ${todayScheduledCount}`, `Confirmar ${todayScheduledCount} de hoy`)}
                      </DropdownMenuItem>
                    )}
                    {canImport && (
                      <DropdownMenuItem onSelect={() => setImportModalOpen(true)} className="gap-2">
                        <Upload className="h-4 w-4" />
                        {L("Importar agenda", "Import schedule", "Importar agenda")}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {canEditGrid && (
                <Button size="sm" className="gap-1.5 rounded-xl text-xs h-8" onClick={() => openNew(viewDate)} aria-label={t("schedule.new") as string}>
                  <Plus className="h-3.5 w-3.5" />{L("Novo", "New", "Nuevo")}
                </Button>
              )}
            </div>
          </div>
          <AgendaWeekStrip
            days={stripDays} selected={viewDate} markers={stripMarkers} locale={locale}
            onSelect={setViewDate} onShift={navigateWeek} dropDate={dropTarget?.date ?? null}
            labels={{
              prev: L("Semana anterior", "Previous week", "Semana anterior"),
              next: L("Próxima semana", "Next week", "Semana siguiente"),
              hasCare: L("com atendimentos", "has appointments", "con citas"),
            }}
          />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs shrink-0" onClick={() => setFilterSheetOpen(true)} data-testid="agenda-filter-button">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {L("Filtrar", "Filter", "Filtrar")}{serviceFilters.length > 0 ? ` · ${serviceFilters.length}` : ""}
            </Button>
            <div className="flex rounded-md border border-border overflow-hidden shrink-0" role="group" aria-label={L("Modo de exibição", "View mode", "Modo de vista")}>
              {(["grid", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={mobileView === v}
                  onClick={() => chooseMobileView(v)}
                  className={cn("h-8 px-2.5 flex items-center gap-1 text-xs", mobileView === v ? "bg-primary/15 text-primary font-semibold" : "text-muted-foreground")}
                >
                  {v === "grid" ? <LayoutGrid className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
                  {v === "grid" ? L("Grade", "Grid", "Horario") : L("Lista", "List", "Lista")}
                </button>
              ))}
            </div>
            <p className="min-w-0 flex-1 text-right text-[10px] leading-tight text-muted-foreground/70">
              {!canEditGrid
                ? L("Toque no atendimento para registrar presença", "Tap an appointment to record attendance", "Toque la cita para registrar asistencia")
                : mobileView === "list"
                ? L("Toque para abrir", "Tap to open", "Toque para abrir")
                : L("Segure o card e arraste para outro horário ou dia", "Hold a card and drag to another time or day", "Mantenga la tarjeta y arrastre a otra hora o día")}
            </p>
          </div>
          <AgendaFilterSheet
            open={filterSheetOpen} onOpenChange={setFilterSheetOpen}
            title={L("Filtrar por serviço", "Filter by service", "Filtrar por servicio")}
            description={L("Só muda o que aparece na tela; nenhum atendimento é alterado.", "Only changes what is shown; no appointment is modified.", "Solo cambia lo que se muestra; ninguna cita se modifica.")}
            clearLabel={L("Limpar", "Clear", "Limpiar")} applyLabel={L("Ver agenda", "Show schedule", "Ver agenda")} closeLabel={L("Fechar", "Close", "Cerrar")}
            onClear={() => setServiceFilters([])} canClear={serviceFilters.length > 0}
          >
            {serviceChips(true)}
          </AgendaFilterSheet>
        </div>
      )}
      {!isMobile && <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 min-w-0">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigateWeek(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="text-sm font-semibold text-foreground whitespace-nowrap hover:text-primary transition-colors px-1 py-0.5 rounded-md hover:bg-muted/60 focus:outline-none focus:ring-2 focus:ring-ring"
                aria-label={isPt ? "Selecionar data" : "Pick date"}
              >
                {format(days[0], "dd MMM", { locale })} — {format(days[days.length - 1], "dd MMM yyyy", { locale })}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={viewDate}
                onSelect={(d) => d && setViewDate(d)}
                initialFocus
                locale={locale}
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => navigateWeek(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant="outline" size="sm" className="text-xs" onClick={() => setViewDate(new Date())}>
            {t("schedule.today")}
          </Button>
          {todayScheduledCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs text-emerald-600 border-emerald-200 hover:bg-emerald-50"
              onClick={handleBatchConfirm}
              disabled={batchConfirming}
            >
              {batchConfirming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isPt ? `Confirmar ${todayScheduledCount}` : `Confirm ${todayScheduledCount}`}</span>
            </Button>
          )}
          {canEditGrid && !isSimulated && (professionalId || isClinicOnlyMode) && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setImportModalOpen(true)}>
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isPt ? "Importar" : "Import"}</span>
            </Button>
          )}
          {canEditGrid && <Button size="sm" className="gap-1.5 rounded-xl text-xs shrink-0" onClick={() => openNew()} aria-label={t("schedule.new") as string}>
            <Plus className="h-3.5 w-3.5" />
            {t("schedule.new")}
          </Button>}
        </div>
      </div>}

      {agendaAccess && agendaAccess.scope !== "clinic" && (
        <p className="text-[11px] text-muted-foreground rounded-md border border-border/60 bg-muted/30 px-2.5 py-1.5" data-testid="agenda-access-notice">
          {(language === "en" ? "Your view of this schedule: " : language === "es" ? "Su vista de esta agenda: " : "Sua visão desta agenda: ")
            + agendaScopeSummary(agendaAccess.scope, agendaAccess.services, (language === "en" || language === "es" ? language : "pt"), customServices)
            + (language === "en" ? ". Set by the clinic management." : language === "es" ? ". Definida por la gestión de la clínica." : ". Definida pela gestão da clínica.")}
        </p>
      )}
      {/* Service filter (multi-select) */}
      {!isMobile && <div className="flex items-center gap-2 flex-wrap">
        {serviceChips(false)}
        {serviceFilters.length > 1 && (
          <span className="text-[10px] text-muted-foreground">
            {isPt ? `${serviceFilters.length} serviços exibidos` : `${serviceFilters.length} services shown`}
          </span>
        )}

        <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1 ml-auto">
          <GripVertical className="h-3 w-3" />
          {!canEditGrid
            ? (isPt ? "Agenda gerida pela recepção — toque no atendimento para registrar presença" : language === "es" ? "Agenda gestionada por recepción — toque la cita para registrar asistencia" : "Schedule managed by front desk — tap an appointment to record attendance")
            : (isPt ? "Arraste os cards para reagendar" : "Drag cards to reschedule")}
        </p>
      </div>}

      {user && <AgendaStartHelp
        key={`${user.id}:${clinicId ?? professionalId}`}
        scopeKey={`${user.id}:${clinicId ? `clinic:${clinicId}` : `solo:${professionalId}`}`}
        appointments={appointments} loading={loading} hasError={!!loadError}
        canSchedule={canEditGrid} clinical={!isClinicSecretary && (!!professionalId || isClinicOwner)} demo={isSimulated}
        onNew={() => openNew(startDate)}
      />}

      {/* Time-slot grid */}
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">
          <span>{language === "pt" ? "Não foi possível carregar a agenda." : language === "es" ? "No se pudo cargar la agenda." : "Could not load the schedule."}</span>
          <Button variant="outline" size="sm" onClick={() => void fetchAppointments()}>
            {language === "pt" ? "Tentar novamente" : language === "es" ? "Reintentar" : "Retry"}
          </Button>
        </div>
      )}
      <div
        ref={gridScrollRef}
        data-testid="agenda-grid"
        onTouchStart={onGridTouchStart}
        onTouchEnd={onGridTouchEnd}
        style={{ touchAction: "pan-x pan-y", ...(isMobile ? { height: "max(420px, calc(100dvh - 300px))" } : {}) }}
        className={cn("max-w-full rounded-lg border border-border/40 overflow-auto overscroll-contain", !isMobile && "h-[420px]")}
      >
        {isMobile && mobileView === "list" ? (
          loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : (
            <AgendaDayList
              items={listItems}
              onOpen={(id) => { const apt = appointments.find((a) => a.id === id); if (apt) openEdit(apt); }}
              onNew={canEditGrid ? () => openNew(viewDate) : undefined}
              labels={{
                empty: L("Nenhum atendimento neste dia.", "No appointments on this day.", "Ninguna cita este día."),
                create: L("Novo agendamento", "New appointment", "Nueva cita"),
                series: L("Faz parte de uma série", "Part of a series", "Forma parte de una serie"),
                evolution: L("Evolução registrada", "Evolution recorded", "Evolución registrada"),
              }}
            />
          )
        ) : (
        <div className="min-w-0">
          {/* Day headers — sticky (phones use the week strip above) */}
          {!isMobile && <div className="grid sticky top-0 z-20 bg-background border-b border-border/40 grid-cols-[48px_repeat(7,1fr)]">
            <div className="py-2 px-1 sticky left-0 z-10 bg-background" /> {/* time gutter */}
            {days.map((day) => {
              const isToday = isSameDay(day, new Date());
              return (
                <div
                  key={format(day, "yyyy-MM-dd")}
                  className={cn(
                    "text-center py-2 border-l border-border/30",
                    isToday && "bg-primary/10"
                  )}
                >
                  <p className="text-[10px] uppercase text-muted-foreground font-medium">
                    {format(day, "EEE", { locale })}
                  </p>
                  <p className={cn("text-sm font-bold", isToday ? "text-primary" : "text-foreground")}>
                    {format(day, "dd")}
                  </p>
                </div>
              );
            })}
          </div>}

          {/* Time rows */}
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : (
            timeSlots.map((slot) => {
              const rowMax = Math.max(0, ...days.map((d) => {
                const ds = format(d, "yyyy-MM-dd");
                return getAptsForSlot(appointments.filter((a) => a.appointment_date === ds && isServiceVisible(a)), slot).length;
              }));
              const rowPx = slotRowHeight(rowMax, hourPx);
              return (
              <div
                key={slot}
                className={cn("grid border-b border-border/20", isMobile ? "grid-cols-[44px_minmax(0,1fr)]" : "grid-cols-[48px_repeat(7,1fr)]")}
              >
                {/* Time label */}
                <div className={cn("py-2 px-1 text-muted-foreground font-medium text-right pr-2 tabular-nums border-r border-border/30 sticky left-0 z-10 bg-background", isMobile ? "text-[11px]" : "text-[10px]")}>
                  {slot}
                </div>

                {/* Day cells */}
                {days.map((day) => {
                  const dateStr = format(day, "yyyy-MM-dd");
                  const filteredApts = appointments.filter(
                    (a) => a.appointment_date === dateStr && isServiceVisible(a),
                  );
                  const cellApts = getAptsForSlot(filteredApts, slot);
                  const lanes = assignLanes(filteredApts.map((a) => {
                    const st = toMinutes(a.appointment_time) ?? 0;
                    return { id: a.id, start: st, end: st + Math.max(15, a.duration_minutes || 50) };
                  }));
                  const isOver = dropTarget?.date === dateStr && dropTarget?.hour === slot;
                  const nowTop = isMobile && dateStr === todayStr ? nowLineTop(nowTick, slot, rowPx) : null;

                  return (
                    <div
                      key={`${dateStr}-${slot}`}
                      data-cell-date={dateStr}
                      data-cell-hour={slot}
                      style={{ height: rowPx }}
                      className={cn(
                        "relative border-l border-border/20 min-w-0 transition-colors cursor-pointer hover:bg-muted/30",
                        isOver && "bg-primary/10 ring-1 ring-primary/40"
                      )}
                      onClick={(e) => {
                        // Free area of the hour (cards stop their own clicks): add another appointment,
                        // including beside existing ones, since simultaneous care is allowed.
                        if (canEditGrid && e.target === e.currentTarget) openNew(day, slot);
                      }}
                    >
                      {nowTop != null && (
                        <div data-testid="agenda-now-line" aria-hidden className="absolute left-0 right-0 z-[7] pointer-events-none border-t-2 border-destructive/70" style={{ top: nowTop }}>
                          <span className="absolute -left-1 -top-[5px] h-2 w-2 rounded-full bg-destructive" />
                        </div>
                      )}
                      {[...cellApts].sort((a, b) => (toMinutes(a.appointment_time) ?? 0) - (toMinutes(b.appointment_time) ?? 0)).map((apt, idx, arr) => {
                        const st = toMinutes(apt.appointment_time) ?? 0;
                        const crowd = crowdedSlotPosition(idx, arr.length);
                        const dur = Math.max(15, apt.duration_minutes || 50);
                        const ln = lanes.get(apt.id) ?? { lane: 0, lanes: 1 };
                        const concurrent = ln.lanes > 1;
                        const h = cardPixelHeight(dur, hourPx, concurrent);
                        const forcedMin = h > (dur / 60) * hourPx - 2;
                        return (
                          <div
                            key={apt.id}
                            className={cn("absolute flex", forcedMin ? "z-[6]" : "z-[5]")}
                            style={crowd ? {
                              top: crowd.top,
                              height: crowd.height,
                              left: `calc(${crowd.col * 50}% + 2px)`,
                              width: "calc(50% - 4px)",
                            } : {
                              top: ((st % 60) / 60) * hourPx + 1,
                              height: h,
                              left: `calc(${(ln.lane / ln.lanes) * 100}% + 2px)`,
                              width: `calc(${100 / ln.lanes}% - 4px)`,
                            }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <AppointmentCard
                              apt={apt}
                              isConcurrent={ln.lanes > 1}
                              onPointerDownCard={handleCardPointerDown}
                              isMobile={isMobile}
                              isPt={isPt}
                              evolution={evolutionOf(apt)}
                              serviceLabel={serviceLabelOf(apt)}
                              statusLabel={statusLabelOf(apt)}
                              seriesLabel={L("Faz parte de uma série", "Part of a series", "Forma parte de una serie")}
                            />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
              );
            })
          )}
        </div>
        )}
      </div>

      {/* Appointment Editor — fully isolated, fresh per open */}
      {modalState.open && (
        <AppointmentEditorDialog
          key={`apt-editor-${modalState.sessionId}`}
          open={modalState.open}
          onClose={closeAppointmentModal}
          initialApt={modalState.apt as unknown as AptInput | null}
          defaultDate={modalState.defaultDate}
          defaultTime={modalState.defaultTime}
          professionalId={professionalId}
          clinicId={clinicId}
          isSimulated={isSimulated}
          isClinicOnlyMode={isClinicOnlyMode}
          clinicProfessionals={clinicProfessionals}
          knownPatients={knownPatients}
          language={language}
          isPt={isPt}
          t={t}
          serviceMaps={{ labels: SERVICE_TYPE_LABELS, dot: SERVICE_TYPE_DOT }}
          onSubmit={handleSubmitAppointment}
          onRequestDelete={(id) => setDeleteId(id)}
          readOnly={!canEditGrid}
          onSetStatus={handleSetStatus}
          onViewPatient={onViewPatient}
          onEvolutionChanged={() => setEvolutionReloadTick((v) => v + 1)}
        />
      )}

      {spreadRequest && <ServiceSpreadDialog request={spreadRequest} language={language} onResolve={closeSpread} />}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => { if (!open) { setDeleteId(null); setDeleteScope("one"); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("schedule.delete_title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("schedule.delete_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          {(appointments.find((a: any) => a.id === deleteId) as any)?.series_id && (
            <div className="space-y-1.5 text-sm">
              <p className="text-xs text-muted-foreground">{language === "pt" ? "Este atendimento faz parte de uma série." : "This appointment is part of a series."}</p>
              {(["one", "following"] as const).map((sc) => (
                <label key={sc} className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="del-scope" checked={deleteScope === sc} onChange={() => setDeleteScope(sc)} className="accent-primary" />
                  {sc === "one" ? (language === "pt" ? "Só este" : "Only this one") : (language === "pt" ? "Este e os seguintes (sessões realizadas são mantidas)" : "This and following (completed sessions are kept)")}
                </label>
              ))}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("session_notes.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : t("schedule.confirm_delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AI Agenda Import Modal */}
      {(professionalId || isClinicOnlyMode) && (
        <AgendaImportModal
          open={importModalOpen}
          onOpenChange={setImportModalOpen}
          professionalId={professionalId || formProfessionalId}
          clinicId={clinicId}
          onImported={() => {
            if (isSimulated) return;
            fetchAppointments();
          }}
        />
      )}
    </div>
  );
};

/** Appointment card with pointer-based drag (mouse + touch) */
const AppointmentCard = ({
  apt, isConcurrent, onPointerDownCard, isMobile, isPt, evolution, serviceLabel, statusLabel, seriesLabel,
}: {
  apt: Appointment;
  isConcurrent: boolean;
  onPointerDownCard: (e: React.PointerEvent, apt: Appointment) => void;
  isMobile: boolean;
  isPt: boolean;
  evolution?: { at: string; content: string; kind: "assessment" | "note" };
  serviceLabel?: string;
  statusLabel?: string;
  seriesLabel?: string;
}) => {
  // Phones show one day per screen, so the card has room for the full time range and name.
  const roomy = isMobile;
  const isCommitment = apt.service_type === "compromisso";
  const inSeries = !!(apt as any).series_id;
  const Icon = TYPE_ICONS[apt.type] || MapPin;
  const statusColor = STATUS_COLORS[apt.status] || STATUS_COLORS.scheduled;
  const serviceColor = SERVICE_TYPE_COLORS[apt.service_type || "fisioterapia"] || "";
  const typeLabel = apt.type === "video_call" ? "Videochamada" : apt.type === "in_person" ? "Presencial" : "Externo";
  const hasEvolution = !!evolution;

  const card = (
      <div
      className={cn(
        "relative rounded-md border cursor-grab active:cursor-grabbing transition-all hover:shadow-sm select-none",
        statusColor,
        serviceColor,
        apt.status === "cancelled" && "opacity-50",
        "h-full w-full min-w-0 overflow-hidden", roomy ? "px-2 py-1" : isConcurrent ? "p-0.5" : "p-1"
      )}
        data-apt-card={apt.id}
        style={{ touchAction: "pan-x pan-y", WebkitTouchCallout: "none", WebkitUserSelect: "none", ...(roomy && isCommitment ? { backgroundImage: COMMITMENT_HATCH } : {}) } as React.CSSProperties}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => onPointerDownCard(e, apt)}
    >
      {hasEvolution && evolution && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className={cn("absolute top-0.5 right-0.5 rounded hover:bg-emerald-200/60", roomy ? "p-1" : "p-0.5")}
              aria-label={isPt ? "Ver última evolução" : "View last evolution"}
            >
              <Pencil className={cn("text-emerald-600", roomy ? "h-3.5 w-3.5" : "h-2.5 w-2.5")} />
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-72 p-3 text-xs"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold text-emerald-700">
                {evolution.kind === "assessment"
                  ? (isPt ? "Avaliação" : "Assessment")
                  : (isPt ? "Evolução" : "Evolution note")}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {new Date(evolution.at).toLocaleString(isPt ? "pt-BR" : "en-US", {
                  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
                })}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-foreground/90 max-h-48 overflow-y-auto">
              {evolution.content?.trim() || (isPt ? "(sem conteúdo)" : "(no content)")}
            </p>
          </PopoverContent>
        </Popover>
      )}
      {roomy ? (
        <>
          <div className={cn("flex items-center gap-1 min-w-0", hasEvolution && "pr-6")}>
            <span className="text-[11px] font-bold tabular-nums shrink-0">
              {apt.appointment_time?.slice(0, 5)}–{endTimeFrom(apt.appointment_time, apt.duration_minutes || 50)}
            </span>
            {serviceLabel && !isConcurrent && <span className="text-[10px] text-muted-foreground truncate">· {serviceLabel}</span>}
            {inSeries && <Repeat className="h-3 w-3 shrink-0 text-muted-foreground" aria-label={seriesLabel} />}
            {statusLabel && <span className="ml-auto shrink-0 text-[9px] font-semibold uppercase tracking-wide">{statusLabel}</span>}
          </div>
          <p className={cn("text-[13px] font-semibold leading-tight mt-0.5", isConcurrent ? "truncate" : "break-words")}>{apt.patient_name}</p>
        </>
      ) : (<>
      <div className="flex items-center gap-0.5">
        <span className="text-[9px] font-bold tabular-nums">{apt.appointment_time?.slice(0, 5)}{apt.duration_minutes > 60 && !isConcurrent ? `–${endTimeFrom(apt.appointment_time, apt.duration_minutes)}` : ""}</span>
        {!isConcurrent && !hasEvolution && <GripVertical className="h-2 w-2 ml-auto text-muted-foreground/40" />}
      </div>
      {isConcurrent ? (
        <div className="flex items-center gap-0.5 mt-0.5">
          <Icon className="h-2 w-2 shrink-0" />
          <p className="text-[8px] font-medium truncate leading-tight">{apt.patient_name.split(" ")[0]}</p>
        </div>
      ) : (
        <>
          <p className="text-[9px] font-medium truncate leading-tight mt-0.5">{apt.patient_name}</p>
          <Icon className="h-2 w-2 mt-0.5" />
        </>
      )}
      </>)}
    </div>
  );

  if (isConcurrent && !isMobile) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{card}</TooltipTrigger>
        <TooltipContent side="top" className="max-w-[200px] space-y-1">
          <p className="text-xs font-semibold">{apt.patient_name}</p>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Clock className="h-3 w-3" /> {apt.appointment_time?.slice(0, 5)}–{endTimeFrom(apt.appointment_time, apt.duration_minutes)}
          </div>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Icon className="h-3 w-3" /> {typeLabel}
          </div>
          {apt.patient_email && <p className="text-[10px] text-muted-foreground truncate">{apt.patient_email}</p>}
          {apt.notes && <p className="text-[10px] text-muted-foreground italic line-clamp-2">{apt.notes}</p>}
        </TooltipContent>
      </Tooltip>
    );
  }

  return card;
};

export default ProSchedule;
