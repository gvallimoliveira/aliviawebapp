import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Sparkles, Loader2, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { localISODate, addIsoDays } from '@/lib/periodization';
import { weeklyGuard, weeklyDose, type WeeklyReview, type ReviewInput, type PlanPhase } from '@/lib/weeklyProgression';
import { patientStopRule, patientStopRuleTitle } from '@/constants/patientPlanTexts';

interface Assessment { id: string; type?: string; status?: string; professional_id?: string | null; clinic_id?: string | null; treatment_plan?: unknown; red_flags?: { any_positive?: boolean } | null; }
interface Status {
 reason: string; count: number; nextAt: string | null; singleAt: string | null; single: boolean; hasGym?: boolean; phases: PlanPhase[];
 review: { id: string; suggestion: WeeklyReview; createdAt: string; language: string; evidence: ReviewInput } | null;
}
const AdaptiveProgressionCard = ({ premiumAccess, assessments }: { premiumAccess: { has_access?: boolean; subscription_active?: boolean } | null; assessments: Assessment[] }) => {
 const { user } = useAuth(); const { t, language } = useLanguage(); const client = useQueryClient();
 const today = localISODate(); const lang = language === 'en' || language === 'es' ? language : 'pt';
 const a = assessments.find(a=>a.type==='premium' && a.status==='completed' && !a.professional_id && !a.clinic_id && a.treatment_plan && !a.red_flags?.any_positive);
 const enabled=!!user?.id && !!a && !!(premiumAccess?.has_access || premiumAccess?.subscription_active);
 const queryKey=['weekly-progression',user?.id,a?.id];
 const request=async(action: 'status'|'generate', reflection?: ReviewInput): Promise<Status> => {
  const {data,error}=await supabase.functions.invoke('generate-progression-suggestion',{body:{action,language:lang,assessmentId:a?.id,...reflection}});
  if(error || data?.error) throw new Error('review_failed'); return data as Status;
 };
 const {data:status,isLoading,error,refetch}=useQuery({queryKey,enabled,queryFn:()=>request('status'),staleTime:30_000});
 // Same cache as the check-in card: saving/editing today's answer immediately changes this safety gate.
 const {data:history=[]}=useQuery({queryKey:['self-checkins',user?.id,today],enabled,queryFn:async()=>{
  if(!user) return [];
  const {data,error}=await supabase.from('self_checkins').select('checkin_date,pain,soreness,sleep,stress,fatigue,readiness').eq('user_id',user.id).gte('checkin_date',addIsoDays(today,-29)).order('checkin_date');
  if(error) throw error; return data ?? [];
 }});
 const [open,setOpen]=useState(false); const [generating,setGenerating]=useState(false); const [failed,setFailed]=useState(false);
 const [phaseId,setPhaseId]=useState(''); const [tolerance,setTolerance]=useState<ReviewInput['tolerance']>('unknown'); const [activity,setActivity]=useState('');
 useEffect(()=>{setOpen(false);setPhaseId('');setTolerance('unknown');setActivity('');setFailed(false);},[user?.id,a?.id]);
 const review=status?.review; const guard=weeklyGuard(history,today,review?.evidence?.tolerance ?? 'unknown');
 const phase=status?.phases.find(p=>p.id===review?.evidence?.phaseId);
 const dose=review ? weeklyDose(phase?.exercises ?? [],review.suggestion.focusKey,guard.canProgress,!!status?.hasGym) : null;
 const fmt=(value: string | null | undefined)=>value ? new Date(value).toLocaleDateString(lang) : '';
 const fmtTime=(value: string | null | undefined)=>value ? new Date(value).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'}) : '';
 const generate=async()=>{
  setGenerating(true);setFailed(false);
  try { const result=await request('generate',{phaseId,tolerance,activity});client.setQueryData(queryKey,result); }
  catch {setFailed(true);} finally {setGenerating(false);}
 };
 if(!enabled) return null;
 const reason=status?.reason ?? 'loading';
 const reasonText=reason==='cooldown' ? `${t('progression.next')} ${fmtTime(status?.nextAt)}`
  : reason==='single_wait' ? `${t('progression.single_wait')} ${fmt(status?.singleAt)}`
  : t(`progression.state_${reason}`);
 const actionBlocked=guard.reason!=='eligible';
 const dailyDoseBlocked=!guard.signal || guard.signal.conduct!=='go';
 const Section=({title,text}:{title:string;text:string})=><section className="space-y-1 border-t border-border pt-3"><h4 className="text-sm font-semibold">{title}</h4><p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{text}</p></section>;
 return <>
  <Card data-testid="weekly-progression" className="border-border rounded-lg">
   <CardContent className="p-4 space-y-3">
    <div className="flex items-start gap-2"><Sparkles className="h-5 w-5 text-primary shrink-0"/><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{t('progression.title')}</h3><p className="text-xs text-muted-foreground mt-1">{status?.single ? t('progression.single_hint') : t('progression.cta_hint')}</p></div></div>
    {isLoading ? <Loader2 aria-label={t('progression.analyzing')} className="h-4 w-4 animate-spin"/> : error ? <div className="space-y-2"><p className="text-sm text-destructive">{t('progression.error')}</p><Button variant="outline" size="sm" onClick={()=>void refetch()}>{t('progression.retry')}</Button></div> : <>
     {review && <><div className="flex flex-wrap gap-2 items-center"><Badge variant="secondary">{t('progression.week')}</Badge><span className="text-xs text-muted-foreground">{fmt(review.createdAt)}</span></div>
      {review.language!==lang && <p className="text-xs text-muted-foreground">{t('progression.saved_language')}: {t(`progression.language_${review.language}`)}</p>}
      {actionBlocked && <p className="text-sm flex gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-primary"/>{t(`progression.guard_${guard.reason}`)}</p>}
      <p className="text-sm line-clamp-3">{review.suggestion.summary}</p>
     </>}
     <p className="text-xs text-muted-foreground">{reasonText}</p>
     {!review && reason==='checkins' && <div className="space-y-1"><Progress value={Math.min(100,(status?.count ?? 0)/3*100)} className="h-1.5"/><p className="text-xs text-muted-foreground">{status?.count ?? 0}/3 {t('progression.checkins')}</p></div>}
     {(review || reason==='available') && <Button variant={review ? 'outline':'default'} size="sm" className="w-full sm:w-auto whitespace-normal h-auto min-h-9" onClick={()=>{setOpen(true);setPhaseId('');setTolerance('unknown');setActivity('');setFailed(false);}}>{review ? t('progression.details') : t('progression.generate')}<ArrowUpRight className="h-4 w-4 ml-2 shrink-0"/></Button>}
    </>}
   </CardContent>
  </Card>
  <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-2xl max-h-[85dvh] overflow-y-auto w-[calc(100%-2rem)] rounded-lg">
   <DialogHeader><DialogTitle>{t('progression.title')}</DialogTitle><DialogDescription>{t('progression.disclaimer')}</DialogDescription></DialogHeader>
   {review && <div className="space-y-3 min-w-0">
    <p className="text-xs text-muted-foreground">{fmtTime(review.createdAt)} · {t('progression.saved')}</p>
    {review.language!==lang && <p className="text-xs text-muted-foreground">{t('progression.saved_language')}: {t(`progression.language_${review.language}`)}</p>}
    {actionBlocked && <p className="rounded-md border border-border bg-muted p-3 text-sm">{t(`progression.guard_${guard.reason}`)}</p>}
    <Section title={t('progression.week')} text={review.suggestion.summary}/>
    <Section title="STEPS" text={`${review.suggestion.steps.context}\n\n${review.suggestion.steps.criteria}\n\n${review.suggestion.steps.nextObservation}`}/>
    <section className="space-y-2 border-t border-border pt-3"><h4 className="text-sm font-semibold">D.I.F.I</h4><dl className="grid gap-3 sm:grid-cols-2">{(['pain','inhibition','weakness','disability'] as const).map(key=><div key={key}><dt className="text-xs font-medium text-primary">{t(`progression.difi_${key}`)}</dt><dd className="text-sm text-muted-foreground mt-1">{review.suggestion.difi[key]}</dd></div>)}</dl></section>
    <Section title={t('progression.pattern')} text={review.suggestion.pattern}/>
    {dose && <section className="space-y-2 border-t border-border pt-3"><h4 className="text-sm font-semibold">{t('progression.dose')}</h4><p className="text-sm font-medium">{dose.exercise}</p>{!dailyDoseBlocked && <p className="text-sm">{t('progression.reference_dose')}: {dose.sets} {t('treatment.sets')} × {dose.before}{dose.changed && dose.mode !== 'isometric' ? ` → ${dose.setsAfter} ${t('treatment.sets')} × ${dose.after}` : ''}</p>}<p className="text-xs text-muted-foreground">{dose.changed ? t(dose.mode==='load' ? 'progression.change_load' : dose.mode==='isometric' ? 'progression.change_isometric' : 'progression.change_sets') : t('progression.keep_dose')}</p><p className="text-sm text-muted-foreground">{review.suggestion.rationale}</p></section>}
    <Section title={patientStopRuleTitle(lang)} text={patientStopRule(lang)}/>
   </div>}
   {reason==='available' && <div className="space-y-3 border-t border-border pt-3">
    <h4 className="text-sm font-semibold">{t('progression.reflection')}</h4>
    <div className="space-y-1"><Label htmlFor="weekly-phase">{t('progression.phase_question')}</Label><Select value={phaseId} onValueChange={setPhaseId}><SelectTrigger id="weekly-phase"><SelectValue placeholder={t('progression.choose_phase')}/></SelectTrigger><SelectContent>{status?.phases.map(p=><SelectItem value={p.id} key={p.id}>{['short_term','medium_term','long_term'].includes(p.id) ? t(`treatment.phase.${p.id}`) : p.title}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-1"><Label htmlFor="weekly-tolerance">{t('progression.tolerance_question')}</Label><Select value={tolerance} onValueChange={v=>setTolerance(v as ReviewInput['tolerance'])}><SelectTrigger id="weekly-tolerance"><SelectValue/></SelectTrigger><SelectContent>{(['yes','no','unknown'] as const).map(v=><SelectItem key={v} value={v}>{t(`progression.tolerance_${v}`)}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-1"><Label htmlFor="weekly-activity">{t('progression.activity_question')}</Label><Input id="weekly-activity" maxLength={300} value={activity} onChange={e=>setActivity(e.target.value)}/></div>
    {failed && <p role="alert" className="text-sm text-destructive">{t('progression.error')}</p>}
    <Button onClick={()=>void generate()} disabled={generating || !phaseId} className="w-full whitespace-normal h-auto min-h-9">{generating && <Loader2 className="h-4 w-4 mr-2 animate-spin"/>}{generating ? t('progression.analyzing') : t('progression.generate')}</Button>
   </div>}
   {reason!=='available' && <p className="text-xs text-muted-foreground">{reasonText}</p>}
  </DialogContent></Dialog>
 </>;
};
export default AdaptiveProgressionCard;
