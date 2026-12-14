import { useMemo, useState } from "react";
import { Activity, ArrowDownAZ, ArrowDownWideNarrow, Archive, ArchiveRestore, Calendar, ChevronRight, Download, Dumbbell, Eye, EyeOff, FileCheck, FilePlus, Link2, Loader2, Lock, NotebookPen, Pencil, Plus, Search, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import AddPatientModal from "../AddPatientModal";
import ManualAssessmentModal from "../ManualAssessmentModal";
import logoAlivia from "@/assets/logo-alivia.png";
import { isPlaceholderAssessment, lastRealAssessmentDate } from "@/lib/patientAssessmentDates";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { withLinkKind, type AssessmentLinkKind } from "@/lib/seniorModule";
import { isSeniorTagged } from "@/lib/seniorSynthesis";
import { RECORD as SENIOR_RECORD, tri as seniorTri } from "@/constants/seniorModuleTexts";
import { PRO_HOME, tri as homeTri } from "@/constants/proHomeTexts";
import { pendingAssessmentsOf } from "@/lib/reviewQueue";
import ReviewQueueList from "../home/ReviewQueueList";

export default function PatientListView(props: any) {
  const {
    t,
    language,
    patients,
    hiddenKeys,
    showHidden,
    setShowHidden,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    readOnly,
    canAddPatient,
    allowManualAssessment,
    allowAssessmentLink,
    allowQuickNote,
    setEditPatientData,
    setAddPatientOpen,
    batchExporting,
    handleBatchExport,
    assessments,
    exerciseAdherence,
    handleAcquireBadgeClick,
    longPressFiredRef,
    longPressTimerRef,
    setLongPressPatient,
    setSelectedEmail,
    handleRestorePatient,
    handleArchivePatient,
    archiving,
    ensurePatientAssessmentToken,
    buildPersonalizedAssessmentLink,
    professionalId,
    clinicId,
    toast,
    setQuickNotePatient,
    setQuickNoteContent,
    addPatientOpen,
    setAddPatientOpenState,
    editPatientData,
    manualAssessmentTarget,
    setManualAssessmentTarget,
    quickNotePatient,
    setQuickNotePatientState,
    quickNoteContent,
    setQuickNoteContentState,
    handleQuickNoteSave,
    quickNoteSaving,
    longPressPatient,
    setLongPressPatientState,
    deleteConfirmPatient,
    setDeleteConfirmPatient,
    deletingPatient,
    handleDeletePatient,
    isDemo,
    reviewQueue,
    backTab = "professional",
    headerSlot,
  } = props;

  // Fila de revisão: quem tem avaliação pendente ganha a etiqueta "Revisar" e entra no filtro "Pendentes".
  const pendingIds = useMemo(
    () => new Set<string>((reviewQueue?.assessments || []).map((a: any) => String(a.id))),
    [reviewQueue?.assessments],
  );
  const pendingOf = (p: any) => pendingAssessmentsOf(p.assessments, pendingIds);
  const pendingPatientCount = pendingIds.size ? patients.filter((p: any) => !hiddenKeys.has(p.groupKey) && pendingOf(p).length > 0).length : 0;
  const [reviewPatientKey, setReviewPatientKey] = useState<string | null>(null);
  const reviewPatient = reviewPatientKey ? patients.find((p: any) => p.groupKey === reviewPatientKey) : null;
  const reviewPatientPending = reviewPatient ? pendingOf(reviewPatient) : [];

  // Default to the most recently attended patients: the daily routine opens the
  // record of whoever came last, so alphabetical order is the opt-in view.
  const [sortMode, setSortMode] = useState<"alpha" | "recent">("recent");

  const realAssessmentsOf = (p: any) =>
    (p.assessments || []).filter((a: any) => !isPlaceholderAssessment(a));

  const filteredPatients = [...patients].sort((a: any, b: any) => {
    if (sortMode === "recent") {
      return new Date(b.lastDate).getTime() - new Date(a.lastDate).getTime();
    }
    return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  }).filter((p: any) => {
    const isHidden = hiddenKeys.has(p.groupKey);
    if (isHidden && !showHidden) return false;
    if (statusFilter === "pending") {
      if (pendingOf(p).length === 0) return false;
    } else if (statusFilter !== "all") {
      const daysSinceLast = Math.floor((Date.now() - new Date(p.lastDate).getTime()) / (1000 * 60 * 60 * 24));
      const isActive = daysSinceLast <= 30;
      if (statusFilter === "active" && !isActive) return false;
      if (statusFilter === "inactive" && isActive) return false;
    }
    if (!searchQuery.trim()) return true;
    const textQuery = searchQuery.trim().toLowerCase();
    const q = searchQuery.toLowerCase().replace(/[.\-/()\s]/g, "");
    const rec = p.patientRecord;
    const cpfRaw = (rec?.cpf || "").replace(/\D/g, "");
    const phoneRaw = (rec?.phone || "").replace(/\D/g, "");
    return p.name.toLowerCase().includes(textQuery) || p.email.toLowerCase().includes(textQuery) || cpfRaw.includes(q) || phoneRaw.includes(q);
  });

  const countLabel = language === "pt" || language === "es"
    ? `Mostrando ${filteredPatients.length} ${filteredPatients.length === 1 ? "paciente" : "pacientes"}`
    : `Showing ${filteredPatients.length} ${filteredPatients.length === 1 ? "patient" : "patients"}`;

  return (
    <div className="space-y-3">
      <div className="space-y-3">
        {/* Celular e tablet: o link ocupa a primeira linha. Computador largo: fica na linha do título. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          {headerSlot && <div className="order-first basis-full min-w-0 xl:order-2 xl:basis-0 xl:flex-1">{headerSlot}</div>}
          <div className={`min-w-0 flex-1 ${headerSlot ? "xl:order-1 xl:flex-none" : ""}`}>
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              {t("pro.patients_title")}
            </h3>
            <p className="text-xs text-muted-foreground" data-testid="patient-count">{countLabel}</p>
          </div>
          {!readOnly && (
            <div className="order-3 flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => { setEditPatientData(null); setAddPatientOpen(true); }}>
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("pro.add_patient")}</span>
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" disabled={batchExporting} title={t("pro.export_pdfs")} aria-label={t("pro.export_pdfs")} onClick={() => handleBatchExport(assessments)}>
                {batchExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                <span className={`hidden sm:inline ${headerSlot ? "xl:hidden" : ""}`}>{t("pro.export_pdfs")}</span>
              </Button>
            </div>
          )}
          {readOnly && canAddPatient && (
            <div className="order-3 flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" className="gap-1.5 rounded-xl" onClick={() => { setEditPatientData(null); setAddPatientOpen(true); }}>
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t("pro.add_patient")}</span>
              </Button>
            </div>
          )}
        </div>
        <div className="space-y-3 xl:flex xl:items-center xl:gap-2 xl:space-y-0">
        <div className="flex items-center gap-2 xl:min-w-0 xl:flex-1">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={language === "pt" ? "Buscar por nome, email, CPF ou telefone..." : "Search by name, email, CPF or phone..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          {hiddenKeys.size > 0 && (
            <Button variant={showHidden ? "secondary" : "outline"} size="sm" className="gap-1.5 shrink-0 text-xs" title={showHidden ? "Ocultar arquivados" : `Arquivados (${hiddenKeys.size})`} onClick={() => setShowHidden(!showHidden)}>
              {showHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span className="xl:hidden">{showHidden ? "Ocultar arquivados" : `Arquivados (${hiddenKeys.size})`}</span>
              <span className="hidden xl:inline">{hiddenKeys.size}</span>
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap xl:shrink-0 xl:flex-nowrap">
          {(["all", "pending", "active", "inactive"] as const).filter((status) => status !== "pending" || pendingPatientCount > 0 || statusFilter === "pending").map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? "default" : "outline"}
              size="sm"
              data-testid={`patient-filter-${status}`}
              className={`text-xs rounded-xl h-7 ${status === "pending" && statusFilter !== "pending" ? "border-amber-300/70 bg-amber-500/5 text-amber-800 hover:bg-amber-500/10 hover:text-amber-900 dark:text-amber-300" : ""}`}
              onClick={() => setStatusFilter(status)}
            >
              {status === "all" ? (language === "pt" ? "Todos" : language === "es" ? "Todos" : "All")
                : status === "pending" ? `${homeTri(PRO_HOME.pendingFilter, language)} ${pendingPatientCount}`
                : status === "active" ? (language === "pt" ? "Ativos" : language === "es" ? "Activos" : "Active")
                : <>{language === "pt" ? "Inativos" : language === "es" ? "Inactivos" : "Inactive"}<span className="hidden sm:inline xl:hidden">&nbsp;(30d+)</span></>}
            </Button>
          ))}
          {/* Celular: um botão só alterna a ordem, para os filtros caberem em uma linha. */}
          <Button
            variant="outline"
            size="sm"
            data-testid="sort-toggle"
            className="ml-auto text-xs rounded-xl h-7 gap-1 sm:hidden"
            onClick={() => setSortMode(sortMode === "recent" ? "alpha" : "recent")}
            aria-label={sortMode === "recent"
              ? (language === "pt" ? "Ordem: mais recentes. Tocar para ordem alfabética" : language === "es" ? "Orden: más recientes. Tocar para orden alfabético" : "Order: most recent. Tap for alphabetical")
              : (language === "pt" ? "Ordem: alfabética. Tocar para mais recentes" : language === "es" ? "Orden: alfabético. Tocar para más recientes" : "Order: alphabetical. Tap for most recent")}
          >
            {sortMode === "recent" ? <ArrowDownWideNarrow className="h-3.5 w-3.5" /> : <ArrowDownAZ className="h-3.5 w-3.5" />}
          </Button>
          <div className="ml-auto hidden items-center gap-1 sm:flex">
            <Button
              variant={sortMode === "alpha" ? "default" : "outline"}
              size="sm"
              className="text-xs rounded-xl h-7 gap-1"
              onClick={() => setSortMode("alpha")}
              title={language === "pt" ? "Ordem alfabética" : language === "es" ? "Orden alfabético" : "Alphabetical"}
            >
              <ArrowDownAZ className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">A-Z</span>
            </Button>
            <Button
              variant={sortMode === "recent" ? "default" : "outline"}
              size="sm"
              className="text-xs rounded-xl h-7 gap-1"
              onClick={() => setSortMode("recent")}
              title={language === "pt" ? "Avaliação mais recente" : language === "es" ? "Evaluación más reciente" : "Most recent assessment"}
            >
              <ArrowDownWideNarrow className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{language === "pt" ? "Recentes" : language === "es" ? "Recientes" : "Recent"}</span>
            </Button>
          </div>
        </div>
        </div>
      </div>

      {(() => {
        const VISIBLE_LIMIT = 8;
        const isScrollable = filteredPatients.length > VISIBLE_LIMIT;
        const isEmpty = filteredPatients.length === 0;
        const hasSearch = !!searchQuery.trim();

        return (
          <>
            {isEmpty ? (
              <Card className="border-dashed">
                <CardContent className="py-10 text-center space-y-3">
                  <Activity className="h-8 w-8 text-muted-foreground/40 mx-auto" />
                  <p className="text-sm text-muted-foreground">
                    {hasSearch
                      ? (language === "pt"
                          ? "Nenhum paciente encontrado para a busca."
                          : language === "es"
                          ? "Ningún paciente encontrado para la búsqueda."
                          : "No patients found for your search.")
                      : t("pro.no_patients")}
                  </p>
                  {!hasSearch && !readOnly && (
                    <Button
                      size="sm"
                      className="gap-1.5 rounded-xl"
                      onClick={() => { setEditPatientData(null); setAddPatientOpen(true); }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t("pro.add_patient")}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
            <div
              className={`space-y-3 lg:space-y-2 ${
                isScrollable
                  ? "max-h-[70vh] sm:max-h-[640px] overflow-y-auto rounded-xl sm:border sm:border-border/40 sm:p-2 sm:pr-1 sm:bg-background/40"
                  : ""
              }`}
            >

              {filteredPatients.map((p: any) => {
                const realAssessments = realAssessmentsOf(p);
                const lastAssessmentDate = lastRealAssessmentDate(realAssessments);
                const isHidden = hiddenKeys.has(p.groupKey);
                const patientRec = p.patientRecord;
                const isIncomplete = patientRec && (!patientRec.email || !patientRec.cpf || !patientRec.phone);
                const isImportedOnly = !patientRec && realAssessments.length === 0;
                const showIncomplete = isIncomplete || isImportedOnly;

                const startLongPress = () => {
                  longPressFiredRef.current = false;
                  longPressTimerRef.current = setTimeout(() => {
                    longPressTimerRef.current = null;
                    longPressFiredRef.current = true;
                    setLongPressPatient({ groupKey: p.groupKey, name: p.name });
                  }, 400);
                };
                const cancelLongPress = () => {
                  if (longPressTimerRef.current) {
                    clearTimeout(longPressTimerRef.current);
                    longPressTimerRef.current = null;
                  }
                };
                const patientAdherence = realAssessments.reduce((acc: { total: number; completed: number }, a: any) => {
                  const adh = exerciseAdherence[a.id];
                  if (adh) {
                    acc.total += adh.total;
                    acc.completed += adh.completed;
                  }
                  return acc;
                }, { total: 0, completed: 0 });
                const pct = patientAdherence.total > 0 ? Math.round((patientAdherence.completed / patientAdherence.total) * 100) : null;
                const color = pct == null ? "" : pct >= 70 ? "bg-emerald-500/10 text-emerald-600 border-emerald-200" : pct >= 40 ? "bg-amber-500/10 text-amber-600 border-amber-200" : "bg-destructive/10 text-destructive border-destructive/20";


                return (
                  <Card
                    key={p.groupKey}
                    className={`relative overflow-hidden [overflow:clip] cursor-pointer hover:shadow-md transition-all hover:border-primary/20 group select-none ${isHidden ? "opacity-50" : ""}`}
                    onClick={() => {
                      if (longPressFiredRef.current) { longPressFiredRef.current = false; return; }
                      setSelectedEmail(isDemo ? p.groupKey : p.email || p.groupKey);
                    }}
                    onTouchStart={readOnly ? undefined : startLongPress}
                    onTouchEnd={readOnly ? undefined : cancelLongPress}
                    onTouchMove={readOnly ? undefined : cancelLongPress}
                    onMouseDown={readOnly ? undefined : startLongPress}
                    onMouseUp={readOnly ? undefined : cancelLongPress}
                    onMouseLeave={readOnly ? undefined : cancelLongPress}
                  >
                    <img
                      src={logoAlivia}
                      alt=""
                      aria-hidden
                      draggable={false}
                      className="pointer-events-none select-none absolute -right-6 top-1/2 -translate-y-1/2 h-[135%] w-auto object-contain opacity-[0.07] group-hover:opacity-[0.12] transition-opacity duration-300 z-0"
                    />
                    <CardContent className="relative z-10 py-2.5 px-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3">
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-muted-foreground" />{p.name}</p>
                            {isSeniorTagged(p.assessments) && <Badge variant="outline" data-testid="senior-tag" title={seniorTri(SENIOR_RECORD.tagTitle, language as any)} className="text-[10px] border-primary/40 text-primary">{seniorTri(SENIOR_RECORD.tag, language as any)}</Badge>}
                            {pendingOf(p).length > 0 && (
                              <Badge
                                variant="outline"
                                role="button"
                                tabIndex={0}
                                data-testid="review-tag"
                                className="text-[10px] gap-1 cursor-pointer border-amber-300/70 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                                onClick={(e) => { e.stopPropagation(); setReviewPatientKey(p.groupKey); }}
                                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setReviewPatientKey(p.groupKey); } }}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                              >
                                <FileCheck className="h-3 w-3" />{homeTri(PRO_HOME.reviewTag, language)}
                              </Badge>
                            )}
                            {isHidden && <Badge variant="outline" className="text-[10px] bg-muted text-muted-foreground">Arquivado</Badge>}
                            {realAssessments.length > 0 && (
                              <Badge variant="outline" className="hidden text-[10px] sm:inline-flex">{realAssessments.length} {t("pro.assessments_count")}</Badge>
                            )}
                            {realAssessments.some((a: any) => a.treatment_plan) ? (
                              <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-200 gap-1"><FileCheck className="h-3 w-3" /> Tratamento Liberado</Badge>
                            
                            ) : null}
                            {showIncomplete && !readOnly && (
                              <Badge variant="outline" className="text-[10px] bg-orange-500/10 text-orange-600 border-orange-200 gap-1 cursor-pointer hover:bg-orange-500/20 transition-colors" onClick={(e) => {
                                e.stopPropagation();
                                const rec = { ...(patientRec || { id: "", full_name: p.name, email: p.email || null }), assessmentIds: p.assessments.map((a: any) => a.id) };
                                setEditPatientData(rec);
                                setAddPatientOpen(true);
                              }}>
                                <Pencil className="h-3 w-3" />
                                {language === "pt" ? "Completar cadastro" : "Complete registration"}
                              </Badge>
                            )}
                            {pct != null && p.assessments.some((a: any) => a.user_id) && <Badge variant="outline" className={`text-[10px] gap-1 ${color}`}><Dumbbell className="h-3 w-3" /> {pct}% {language === "pt" ? "adesão" : "adherence"}</Badge>}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            {lastAssessmentDate && <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{t("pro.last_assessment")}: {new Date(lastAssessmentDate).toLocaleDateString(language === "pt" ? "pt-BR" : language === "es" ? "es-ES" : "en-US")}</span>}
                          </div>
                        </div>
                        <div className="flex w-full flex-wrap items-center gap-1 shrink-0 sm:w-auto sm:flex-nowrap sm:justify-end sm:self-auto sm:pt-0 -mr-1 sm:mr-0">
                          {(!readOnly || allowManualAssessment) && (
                            <Button variant="ghost" size="icon" className="h-8 w-8" title={language === "pt" ? "Nova avaliação manual" : "New manual assessment"} onClick={(e) => { e.stopPropagation(); setManualAssessmentTarget({ name: p.name, email: p.email || "", id: patientRec?.id, assessments: p.assessments, birthDate: patientRec?.birth_date ?? null, sex: patientRec?.sex ?? null }); }}>
                              <FilePlus className="h-4 w-4 text-primary" />
                            </Button>
                          )}
                          {(!readOnly || allowAssessmentLink) && patientRec && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="personal-link-menu" title={language === "pt" ? "Copiar link de avaliação personalizado" : "Copy personalized assessment link"} onClick={(e) => e.stopPropagation()}>
                                  <Link2 className="h-4 w-4 text-primary" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                                {(["padrao", "60mais"] as AssessmentLinkKind[]).map((kind) => (
                                  <DropdownMenuItem key={kind} onSelect={async () => {
                                    if (isDemo) { toast({ title: t("pro.demo_notice") }); return; }
                                    try {
                                      const token = await ensurePatientAssessmentToken(patientRec);
                                      const link = withLinkKind(buildPersonalizedAssessmentLink({ professionalId, clinicId }, token), kind);
                                      const { createShortAppLink } = await import("@/lib/shortLink");
                                      const short = await createShortAppLink(link);
                                      await navigator.clipboard.writeText(short);
                                      toast({ title: language === "pt" ? "Link copiado!" : "Link copied!", description: language === "pt" ? "Envie ao paciente. A avaliação será vinculada automaticamente a este card." : "Send to the patient. The assessment will be auto-linked to this card." });
                                    } catch (err: any) {
                                      toast({ title: "Erro", description: err.message, variant: "destructive" });
                                    }
                                  }}>
                                    {seniorTri(kind === "60mais" ? SENIOR_RECORD.linkMenuSenior : SENIOR_RECORD.linkMenuStandard, language as any)}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                          {(!readOnly || allowQuickNote) && !isHidden && (
                            <Button variant="ghost" size="icon" className="h-8 w-8" title={language === "pt" ? "Nota rápida" : "Quick note"} onClick={(e) => {
                              e.stopPropagation();
                              const emailKey = p.email || `imported:${p.groupKey || p.name}`;
                              setQuickNotePatient({ groupKey: p.groupKey, email: emailKey, name: p.name });
                              setQuickNoteContent("");
                            }}>
                              <NotebookPen className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                          {( !readOnly || canAddPatient) && (isHidden ? (
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Restaurar paciente" disabled={archiving === p.groupKey} onClick={(e) => handleRestorePatient(p.groupKey, e)}>
                              {archiving === p.groupKey ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArchiveRestore className="h-4 w-4 text-muted-foreground" />}
                            </Button>
                          ) : (
                            <Button variant="ghost" size="icon" className="h-8 w-8" title="Arquivar paciente" disabled={archiving === p.groupKey} onClick={(e) => handleArchivePatient(p.groupKey, e)}>
                              {archiving === p.groupKey ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4 text-muted-foreground" />}
                            </Button>
                          ))}
                          <ChevronRight className="hidden sm:block h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            )}
          </>

        );
      })()}

      <AddPatientModal
        open={addPatientOpen}
        onOpenChange={(open) => {
          setAddPatientOpenState(open);
          if (!open) setEditPatientData(null);
        }}
        professionalId={professionalId}
        clinicId={clinicId}
        demoMode={!!isDemo}
        onAdded={() => { window.dispatchEvent(new CustomEvent("reload-pro-patients")); }}
        editPatient={editPatientData}
        onCreateManualAssessment={(p: any) => setManualAssessmentTarget(p)}
      />

      {manualAssessmentTarget && (
        <ManualAssessmentModal
          open={!!manualAssessmentTarget}
          onOpenChange={(o) => { if (!o) setManualAssessmentTarget(null); }}
          professionalId={professionalId}
          clinicId={clinicId}
          patientName={manualAssessmentTarget.name}
          patientEmail={manualAssessmentTarget.email}
          patientId={manualAssessmentTarget.id}
          seniorHistory={manualAssessmentTarget.assessments || null}
          patientBirthDate={manualAssessmentTarget.birthDate ?? null}
          patientSex={manualAssessmentTarget.sex ?? null}
          demoMode={!!isDemo}
        />
      )}

      <Dialog open={!!reviewPatient && reviewPatientPending.length > 0} onOpenChange={(open) => { if (!open) setReviewPatientKey(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base"><FileCheck className="h-4 w-4 text-primary" />{homeTri(PRO_HOME.reviewTitle, language)}</DialogTitle>
            <DialogDescription>{reviewPatient?.name}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[50vh] overflow-y-auto">
            <ReviewQueueList
              assessments={reviewPatientPending}
              language={language}
              backTab={backTab}
              showName={false}
              onMarkReviewed={(id: string) => reviewQueue?.onMarkReviewed(id)}
            />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!quickNotePatient} onOpenChange={(open) => { if (!open) setQuickNotePatientState(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><NotebookPen className="h-4 w-4 text-primary" />{language === "pt" ? "Nota rápida de evolução" : "Quick evolution note"}</DialogTitle>
            <DialogDescription>{quickNotePatient?.name} — {new Date().toLocaleDateString("pt-BR")}</DialogDescription>
          </DialogHeader>
          <Textarea placeholder={language === "pt" ? "Ex: Paciente relata melhora de 30% na dor. Mantém exercícios..." : "Ex: Patient reports 30% pain improvement..."} value={quickNoteContent} onChange={(e) => setQuickNoteContentState(e.target.value)} className="min-h-[100px] resize-y text-sm" />
          <DialogFooter>
            <Button variant="ghost" size="sm" onClick={() => setQuickNotePatientState(null)}>{language === "pt" ? "Cancelar" : "Cancel"}</Button>
            <Button size="sm" className="gap-1.5 rounded-xl" onClick={handleQuickNoteSave} disabled={quickNoteSaving || !quickNoteContent.trim()}>
              {quickNoteSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <NotebookPen className="h-3.5 w-3.5" />}
              {language === "pt" ? "Salvar" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!longPressPatient} onOpenChange={(open) => { if (!open) setLongPressPatientState(null); }}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>{longPressPatient?.name}</AlertDialogTitle>
            <AlertDialogDescription>O que deseja fazer com este paciente?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancelar</AlertDialogCancel>
            <Button variant="outline" className="gap-1.5" onClick={(e) => {
              e.stopPropagation();
              if (longPressPatient) {
                handleArchivePatient(longPressPatient.groupKey);
                setLongPressPatientState(null);
              }
            }}><Archive className="h-4 w-4" />Arquivar</Button>
            <Button variant="destructive" className="gap-1.5" onClick={(e) => {
              e.stopPropagation();
              if (longPressPatient) {
                const p = patients.find((pat: any) => pat.groupKey === longPressPatient.groupKey);
                if (p) {
                  setDeleteConfirmPatient({ groupKey: longPressPatient.groupKey, name: longPressPatient.name, assessmentIds: p.assessments.map((a: any) => a.id) });
                }
                setLongPressPatientState(null);
              }
            }}><Archive className="h-4 w-4" />Excluir permanentemente</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteConfirmPatient} onOpenChange={(open) => { if (!open) setDeleteConfirmPatient(null); }}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão permanente</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir <span className="font-semibold">{deleteConfirmPatient?.name}</span> e todas as suas {deleteConfirmPatient?.assessmentIds.length} avaliação(ões)?
              <br /><br />
              <span className="text-destructive font-medium">Esta ação é irreversível. Todos os dados de avaliações, planos de tratamento, exercícios e notas serão permanentemente apagados.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!deletingPatient} onClick={(e) => e.stopPropagation()}>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90 gap-1.5" disabled={!!deletingPatient} onClick={(e) => {
              e.stopPropagation();
              if (deleteConfirmPatient) handleDeletePatient(deleteConfirmPatient.groupKey, deleteConfirmPatient.assessmentIds);
            }}>
              {deletingPatient ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}Excluir permanentemente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}