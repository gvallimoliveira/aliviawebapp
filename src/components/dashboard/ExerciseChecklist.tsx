import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dumbbell, CheckCircle2, Trophy, ChevronDown, Play, ExternalLink, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { youtubeEmbedUrl, youtubeVideoId } from "@/lib/hepVideo";
import { groupByCareProvider } from "@/lib/careProviders";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface ProgramWithItems {
  programId: string;
  programName: string;
  professionalName: string;
  /** Who prescribed it: the clinic when the program belongs to one, else the solo professional. */
  providerKey: string;
  providerName: string;
  assessmentId: string | null;
  /** Token of the patient's own exercise link; null when the server did not return one. */
  token: string | null;
  items: ChecklistItem[];
}

interface ChecklistItem {
  id: string;
  name: string;
  sets: string;
  reps: string;
  frequency: string;
  description: string;
  observations: string;
  videoId: string | null;
}

interface Props {
  /** IDs das avaliações da condição em foco (vazio/undefined = sem filtro) */
  conditionAssessmentIds?: string[];
  /** Rótulo da condição em foco, usado no aviso de filtro */
  conditionLabel?: string;
  /** Só filtra quando o paciente tem mais de uma condição */
  filterByCondition?: boolean;
  /** Care provider chosen by the patient ("kind:id"); empty = every provider. */
  providerKey?: string | null;
  providerName?: string;
  /** Aba Hoje: sem programa ativo, diz isso em uma linha em vez de sumir. */
  showEmptyNote?: boolean;
}

const ExerciseChecklist = ({
  conditionAssessmentIds,
  conditionLabel,
  filterByCondition = false,
  providerKey = null,
  providerName,
  showEmptyNote = false,
}: Props) => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [programs, setPrograms] = useState<ProgramWithItems[]>([]);
  const [completedToday, setCompletedToday] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [allDone, setAllDone] = useState(false);
  const [detail, setDetail] = useState<{ item: ChecklistItem; token: string | null } | null>(null);

  const today = new Date().toISOString().split("T")[0];

  const fetchData = useCallback(async () => {
    if (!user) return;

    // Get ONLY programs that belong to this user (via assessment user_id, patient_email,
    // or matching patient record by email). Uses a security-definer RPC to enforce ownership.
    const [{ data: myPrograms, error: rpcErr }, { data: owners }, { data: links }] = await Promise.all([
      (supabase as any).rpc("get_my_active_exercise_programs"),
      (supabase as any).rpc("get_my_exercise_program_providers"),
      (supabase as any).rpc("get_my_exercise_program_links"),
    ]);
    const tokenByProgram = new Map<string, string>(
      ((links as any[]) || []).filter((l) => typeof l?.token === "string" && l.token).map((l) => [l.program_id, l.token]),
    );
    const ownerByProgram = new Map<string, { kind: string; provider_id: string; provider_name: string | null }>(
      ((owners as any[]) || []).map((o) => [o.program_id, o]),
    );

    if (rpcErr || !myPrograms || myPrograms.length === 0) {
      setPrograms([]);
      setLoading(false);
      return;
    }


    const programIds = myPrograms.map((p: any) => p.program_id);

    // Fetch items for those programs only
    const { data: items } = await (supabase as any)
      .from("exercise_program_items")
      .select(`
        id, sets, reps, frequency, sort_order, custom_name, custom_video_url, observations, program_id,
        exercise:exercise_library(name_pt, name_en, name_es, description_pt, description_en, description_es, video_url)
      `)
      .in("program_id", programIds);

    const itemsByProgram = new Map<string, any[]>();
    (items || []).forEach((it: any) => {
      const arr = itemsByProgram.get(it.program_id) || [];
      arr.push(it);
      itemsByProgram.set(it.program_id, arr);
    });

    const mapped: ProgramWithItems[] = myPrograms
      .map((p: any) => ({
        programId: p.program_id,
        programName: p.patient_name || "",
        professionalName: p.professional_name || "",
        providerKey: ownerByProgram.has(p.program_id)
          ? `${ownerByProgram.get(p.program_id)!.kind}:${ownerByProgram.get(p.program_id)!.provider_id}`
          : `professional:${p.professional_id}`,
        providerName: ownerByProgram.get(p.program_id)?.provider_name || p.professional_name || "",
        assessmentId: p.assessment_id || null,
        token: tokenByProgram.get(p.program_id) || null,
        items: (itemsByProgram.get(p.program_id) || [])

          .sort((a: any, b: any) => a.sort_order - b.sort_order)
          .map((item: any) => ({
            id: item.id,
            name: item.custom_name || (
              language === "en" ? (item.exercise?.name_en || item.exercise?.name_pt) :
              language === "es" ? (item.exercise?.name_es || item.exercise?.name_pt) :
              item.exercise?.name_pt
            ) || "Exercício",
            sets: item.sets,
            reps: item.reps,
            frequency: item.frequency,
            description: (item.custom_name ? "" : (
              language === "en" ? (item.exercise?.description_en || item.exercise?.description_pt) :
              language === "es" ? (item.exercise?.description_es || item.exercise?.description_pt) :
              item.exercise?.description_pt
            )) || "",
            observations: item.observations || "",
            videoId: youtubeVideoId(item.exercise ? item.exercise.video_url : item.custom_video_url),
          })),
      }))
      .filter((p) => p.items.length > 0);

    setPrograms(mapped);

    // Fetch today's completions
    const allItemIds = mapped.flatMap((p) => p.items.map((i) => i.id));
    if (allItemIds.length > 0) {
      const { data: completions } = await (supabase as any)
        .from("exercise_completions")
        .select("exercise_item_id")
        .eq("user_id", user.id)
        .eq("completed_at", today)
        .in("exercise_item_id", allItemIds);

      const completedSet = new Set<string>(
        (completions || []).map((c: any) => c.exercise_item_id)
      );
      setCompletedToday(completedSet);
    }

    setLoading(false);
  }, [user, today, language]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Mostra apenas os HEP vinculados à condição em foco.
  // Programas sem avaliação vinculada (legado / criados manualmente) seguem visíveis.
  const conditionPrograms = useMemo(() => {
    if (!filterByCondition || !conditionAssessmentIds || conditionAssessmentIds.length === 0) {
      return programs;
    }
    const allowed = new Set(conditionAssessmentIds);
    const matched = programs.filter((p) => p.assessmentId && allowed.has(p.assessmentId));
    const unlinked = programs.filter((p) => !p.assessmentId);
    return [...matched, ...unlinked];
  }, [programs, filterByCondition, conditionAssessmentIds]);

  const hiddenCount = programs.length - conditionPrograms.length;

  // Um bloco por quem prescreveu; com um profissional escolhido, só o dele.
  const groups = useMemo(() => groupByCareProvider(conditionPrograms, providerKey), [conditionPrograms, providerKey]);
  const visiblePrograms = useMemo(() => groups.flatMap((g) => g.programs), [groups]);

  // Com 2+ prescritores, só um bloco abre por vez no início (o primeiro com pendência); o paciente abre os demais.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const defaultOpenRef = useRef<string | null>(null);

  // Check if all done
  useEffect(() => {
    const totalItems = visiblePrograms.reduce((sum, p) => sum + p.items.length, 0);
    const doneVisible = visiblePrograms
      .flatMap((p) => p.items)
      .filter((i) => completedToday.has(i.id)).length;
    if (totalItems > 0 && doneVisible === totalItems && !allDone) {
      setAllDone(true);
      setTimeout(() => setAllDone(false), 3000);
    }
  }, [completedToday, visiblePrograms]);


  const toggleExercise = async (programId: string, itemId: string) => {
    if (!user) return;

    const isCompleted = completedToday.has(itemId);
    const newSet = new Set(completedToday);

    if (isCompleted) {
      newSet.delete(itemId);
      setCompletedToday(newSet);
      await (supabase as any)
        .from("exercise_completions")
        .delete()
        .eq("user_id", user.id)
        .eq("exercise_item_id", itemId)
        .eq("completed_at", today);
    } else {
      newSet.add(itemId);
      setCompletedToday(newSet);
      await (supabase as any)
        .from("exercise_completions")
        .insert({
          user_id: user.id,
          program_id: programId,
          exercise_item_id: itemId,
          completed_at: today,
        });

      // Check if all done after this toggle
      const visibleIds = visiblePrograms.flatMap((p) => p.items.map((i) => i.id));
      if (visibleIds.length > 0 && visibleIds.every((id) => newSet.has(id))) {
        toast.success(t("exercise_checklist.all_done") || "Parabéns! Todos os exercícios concluídos hoje! 🎉");
      }
    }
  };

  if (loading) return null;
  if (visiblePrograms.length === 0) {
    if (!providerKey || conditionPrograms.length === 0) {
      return showEmptyNote ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground" data-testid="no-exercises-today">
          {t("exercise_checklist.none_active")}
        </p>
      ) : null;
    }
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground" data-testid="no-exercises-for-provider">
        {(t("exercise_checklist.none_for_provider") || "Nenhum exercício ativo de {name} no momento.").replace("{name}", providerName || "—")}
      </p>
    );
  }

  const grouped = groups.length > 1;
  if (grouped && (!defaultOpenRef.current || !groups.some((g) => g.key === defaultOpenRef.current))) {
    defaultOpenRef.current = (groups.find((g) => g.programs.some((p) => p.items.some((i) => !completedToday.has(i.id)))) || groups[0]).key;
  }
  const isOpen = (key: string) => !grouped || (openGroups[key] ?? key === defaultOpenRef.current);

  const totalItems = visiblePrograms.reduce((sum, p) => sum + p.items.length, 0);
  const completedCount = visiblePrograms
    .flatMap((p) => p.items)
    .filter((i) => completedToday.has(i.id)).length;
  const progressPercent = totalItems > 0 ? (completedCount / totalItems) * 100 : 0;


  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-foreground flex items-center gap-2 flex-wrap">
        <Dumbbell className="h-5 w-5 text-muted-foreground" />
        {t("exercise_checklist.title") || "Exercícios do Dia"}
        {filterByCondition && conditionLabel && (
          <Badge variant="outline" className="text-[10px] font-normal max-w-[200px] truncate">
            {conditionLabel}
          </Badge>
        )}
      </h2>
      {hiddenCount > 0 && (
        <p className="text-xs text-muted-foreground">
          {hiddenCount === 1
            ? t("exercise_checklist.hidden_one") || "1 programa de outra condição está oculto."
            : (t("exercise_checklist.hidden_many") || "{n} programas de outras condições estão ocultos.").replace("{n}", String(hiddenCount))}
        </p>
      )}


      {/* Progress Card */}
      <Card className="border-border/60">
        <CardContent className="py-4">
          <div className="flex items-center gap-3 mb-3">
            <AnimatePresence>
              {allDone && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                >
                  <Trophy className="h-6 w-6 text-amber-500" />
                </motion.div>
              )}
            </AnimatePresence>
            <div className="flex-1">
              <div className="flex items-center justify-between text-sm mb-1.5">
                <span className="text-muted-foreground">
                  {t("exercise_checklist.progress") || "Progresso de hoje"}
                </span>
                <span className="font-semibold text-foreground">
                  {completedCount}/{totalItems}
                </span>
              </div>
              <Progress value={progressPercent} className="h-2.5" />
            </div>
          </div>
          {completedCount === totalItems && totalItems > 0 && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t("exercise_checklist.completed_msg") || "Todos os exercícios concluídos! Continue assim!"}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Exercise Items, grouped by who prescribed them */}
      {groups.map((group) => {
        const groupItems = group.programs.flatMap((p) => p.items);
        const groupDone = groupItems.filter((i) => completedToday.has(i.id)).length;
        const open = isOpen(group.key);
        return (
        <section key={group.key} className="space-y-3" data-testid="exercise-provider-group">
          {grouped && (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenGroups((prev) => ({ ...prev, [group.key]: !open }))}
              className="flex w-full items-center gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2.5 text-left"
            >
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{group.name || "—"}</span>
              <Badge variant={groupDone === groupItems.length ? "default" : "outline"} className="shrink-0 text-[10px]">
                {groupDone}/{groupItems.length}
              </Badge>
              <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
          )}
          {open && group.programs.map((prog) => (
        <Card key={prog.programId}>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-start justify-between gap-2">
              <span className="flex flex-col min-w-0">
                <span className="truncate">
                  {(t("exercise_checklist.prescribed_by") || "Prescrito por {name}").replace(
                    "{name}",
                    prog.professionalName || "—",
                  )}
                </span>
                {prog.programName && (
                  <span className="text-[10px] text-muted-foreground/80 truncate">
                    {(t("exercise_checklist.for_patient") || "Para: {name}").replace("{name}", prog.programName)}
                  </span>
                )}
              </span>
              <Badge variant="outline" className="text-[10px] shrink-0">
                {prog.items.length} {prog.items.length === 1
                  ? (t("exercise_checklist.exercise") || "exercício")
                  : (t("exercise_checklist.exercises") || "exercícios")}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-1">
            {prog.token && (
              <Link
                to={`/hep/${prog.token}`}
                className="mb-1 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-primary hover:underline"
                data-testid="open-full-program"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t("exercise_checklist.open_program") || "Abrir programa completo"}
              </Link>
            )}
            {prog.items.map((item) => {
              const done = completedToday.has(item.id);
              return (
                <motion.div
                  key={item.id}
                  className={`flex items-center gap-3 py-2.5 px-3 rounded-lg transition-colors cursor-pointer ${
                    done ? "bg-emerald-50 dark:bg-emerald-950/20" : "hover:bg-muted/50"
                  }`}
                  onClick={() => toggleExercise(prog.programId, item.id)}
                  whileTap={{ scale: 0.98 }}
                >
                  <Checkbox
                    checked={done}
                    onCheckedChange={() => toggleExercise(prog.programId, item.id)}
                    className="shrink-0"
                  />
                  <div className={`flex-1 min-w-0 ${done ? "opacity-60" : ""}`}>
                    <p className={`text-sm font-medium ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                      {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.sets}×{item.reps} · {item.frequency}
                    </p>
                  </div>
                  {done && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  )}
                  {/* Play só onde há link de demonstração; orientação escrita abre pelo "i"; sem nada, sem botão. */}
                  {(item.videoId || item.description || item.observations) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-primary"
                      data-testid={item.videoId ? "exercise-demo" : "exercise-how-to"}
                      title={item.videoId ? (t("exercise_checklist.demo") || "Ver demonstração") : (t("exercise_checklist.how_to") || "Como fazer")}
                      aria-label={`${item.videoId ? (t("exercise_checklist.demo") || "Ver demonstração") : (t("exercise_checklist.how_to") || "Como fazer")}: ${item.name}`}
                      onClick={(e) => { e.stopPropagation(); setDetail({ item, token: prog.token }); }}
                    >
                      {item.videoId ? <Play className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                    </Button>
                  )}
                </motion.div>
              );
            })}
          </CardContent>
        </Card>
          ))}
        </section>
        );
      })}
      <Dialog open={detail !== null} onOpenChange={(o) => { if (!o) setDetail(null); }}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>{detail.item.name}</DialogTitle>
                <DialogDescription>
                  {detail.item.sets}×{detail.item.reps} · {detail.item.frequency}
                </DialogDescription>
              </DialogHeader>
              {detail.item.videoId && (
                <div className="aspect-video overflow-hidden rounded-lg bg-muted">
                  <iframe
                    src={youtubeEmbedUrl(detail.item.videoId)}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    title={detail.item.name}
                  />
                </div>
              )}
              {detail.item.description && <p className="text-sm leading-relaxed text-muted-foreground">{detail.item.description}</p>}
              {detail.item.observations && (
                <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-foreground">
                  <span className="font-medium">{t("exercise_checklist.pro_note") || "Orientação do seu fisioterapeuta"}: </span>
                  {detail.item.observations}
                </p>
              )}
              {!detail.item.videoId && !detail.item.description && !detail.item.observations && (
                <p className="text-sm text-muted-foreground">{t("exercise_checklist.no_details") || "Este exercício não tem vídeo ou orientação cadastrados aqui."}</p>
              )}
              {detail.token && (
                <Button asChild variant="outline" className="w-full gap-2">
                  <Link to={`/hep/${detail.token}`}>
                    <ExternalLink className="h-4 w-4" />
                    {detail.item.videoId
                      ? (t("exercise_checklist.open_program") || "Abrir programa completo")
                      : (t("exercise_checklist.find_video") || "Ver demonstração no programa completo")}
                  </Link>
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExerciseChecklist;
