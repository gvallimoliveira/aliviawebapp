import { z } from 'npm:zod@3.25.76';

const text = z.string().max(12000);
const key = z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/);
const day = z.number().int().min(0).max(3650);
const track = z.enum(['physio', 'gym', 'sport', 'cardio']);
const base = { key, day };
const ref = key.optional();
const json = z.record(z.unknown());
const schemas = {
  assessments: z.object({ ...base, anamnesis_data: json, pain_regions: z.array(z.string()).default([]), pain_score: z.number().min(0).max(10).nullable(), pain_extent: z.number().min(0).max(100).optional(), pain_mechanism: json.optional(), red_flags: json.nullable().default(null), test_results: z.array(json).default([]), diagnosis: json, treatment_plan: json.optional(), original_assessment_id: ref }).strict(),
  professional_appointments: z.object({ ...base, appointment_time: z.string().regex(/^\d{2}:\d{2}$/), duration_minutes: z.number().int().min(1).max(480), status: z.enum(['scheduled','completed','no_show','no_show_justified','cancelled']), service_type: z.string().default('fisioterapia'), type: z.string().default('session'), assessment_id: ref, notes: text.optional() }).strict(),
  periodization_plans: z.object({ ...base, title: text, sport: text.optional(), injured_limb: text.optional(), status: z.enum(['active','completed']).default('active'), end_day: day.optional(), assessment_id: ref, notes: text.optional() }).strict(),
  periodization_cycles: z.object({ ...base, plan_id: key, parent_id: ref, name: text, level: z.enum(['macro','micro','meso']), end_day: day.optional(), goal: text.optional(), exit_criteria: text.optional(), sort_order: z.number().int().default(0), is_current: z.boolean().default(false) }).strict(),
  exercise_programs: z.object({ ...base, assessment_id: key, notes: text.optional(), domain: z.string().default('physio') }).strict(),
  exercise_program_items: z.object({ ...base, program_id: key, custom_name: text, sets: text, reps: text, frequency: text, load_kg: z.number().min(0).optional(), observations: text.optional(), sort_order: z.number().int().default(0) }).strict(),
  periodization_sessions: z.object({ ...base, plan_id: key, cycle_id: ref, exercise_program_id: ref, title: text, track, planned_duration_min: z.number().int().min(1).max(480), planned_rpe: z.number().min(0).max(10), planned_load: z.enum(['rest','low','moderate','high']).default('moderate'), notes: text.optional() }).strict(),
  srpe_entries: z.object({ ...base, plan_id: key, session_id: key, track, duration_min: z.number().int().min(1).max(480), rpe: z.number().min(0).max(10), allow_dose_exception: z.boolean().default(false), notes: text.optional() }).strict(),
  readiness_checkins: z.object({ ...base, plan_id: ref, pain: z.number().int().min(0).max(10).optional(), sleep: z.number().int().min(1).max(10).optional(), fatigue: z.number().int().min(1).max(10).optional(), soreness: z.number().int().min(1).max(10).optional(), stress: z.number().int().min(1).max(10).optional(), readiness: z.number().int().min(1).max(10).optional(), note: text.optional() }).strict(),
  pending_questionnaires: z.object({ ...base, assessment_id: ref, questionnaire_id: key, answers: json, score: json, domain: z.enum(['general','cardio','geri','psychosocial','spine']).default('general') }).strict(),
  session_notes: z.object({ ...base, appointment_id: key, content: text.refine(v => { const n=v.split('\n').filter(s=>s.trim()).length; return n>=3 && n<=6; }, 'Evolução deve ter 3–6 linhas'), observation: text.optional() }).strict(),
  cardio_functional_tests: z.object({ ...base, test_type: z.enum(['tsl1','tc6m','td6m']), data: json, notes: text.optional() }).strict(),
  clinic_feedback_surveys: z.object({ ...base, service_type: z.string().default('fisioterapia'), service_answers: json, professional_answers: json, clinic_answers: json, general_observations: text.optional() }).strict(),
};
const shape = Object.fromEntries(Object.entries(schemas).map(([t,s]) => [t,z.array(s).max(1000).default([])]));
export const SpecSchema = z.object({ clinic_id: z.string().uuid(), patient: z.object({ full_name: z.string().min(3).max(120), email: z.string().regex(/^[a-z0-9._+-]+@exemplo\.com$/), phone: z.string().regex(/^\(21\) 90000-00\d{2}$/), birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), sex: z.enum(['male','female','other']).optional(), occupation: text.optional(), prescribed_weekly_frequency: z.number().int().min(1).max(7).optional(), load_monitoring_enabled: z.boolean().default(true), d0_days_ago: z.number().int().min(9).max(3650) }).strict(), records: z.object(shape).strict() }).strict();

const dateAt = (today: string, ago: number, offset: number) => { const d=new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate()-ago+offset); return d.toISOString().slice(0,10); };
const instruments = new Set(['odi','spadi','quickdash','koos','ikdc','visa_p','kujala','hoos','faos','visa_a','ndi','hit6','lefs8','psfs','mmrc','cat','borg_cr10','tug','fes_i','berg','sppb','fabq_brasil','fabq_pa','srs22r','acl_rsi']);
/** Knee instruments scored by raw sum: the supplied result must match the instrument's maximum. */
const rawSumMax: Record<string,number> = { ikdc: 87, visa_p: 100, kujala: 100 };
const checkRawSum = (id: string, score: Record<string, any>) => {
  const max=rawSumMax[id]; if(!max) return;
  const total=Number(score?.totalScore), pct=Number(score?.percentageScore);
  if(Number(score?.maxScore)!==max || !(total>=0 && total<=max) || pct!==Math.round(total/max*100)) throw new Error(`Pontuação incoerente: ${id}`);
};
/** ACL-RSI: 12 items, each 0–100 in steps of 10; total = rounded mean (max 100). Complements the knee instrument. */
const checkAclRsi = (answers: Record<string, any>, score: Record<string, any>) => {
  const vals=Array.from({length:12},(_,i)=>Number(answers?.[`rsi${i+1}`]));
  const ok=Object.keys(answers||{}).length===12 && vals.every(v=>Number.isInteger(v) && v>=0 && v<=100 && v%10===0);
  if(!ok || Number(score?.max)!==100 || Number(score?.total)!==Math.round(vals.reduce((a,b)=>a+b,0)/12)) throw new Error('Pontuação incoerente: acl_rsi');
};
const referenceTables: Record<string,string> = { assessment_id:'assessments', original_assessment_id:'assessments', plan_id:'periodization_plans', parent_id:'periodization_cycles', cycle_id:'periodization_cycles', program_id:'exercise_programs', exercise_program_id:'exercise_programs', session_id:'periodization_sessions', appointment_id:'professional_appointments' };
type Row = Record<string, any>;
/** No arbitrary IDs, scope, SQL, auth, post-op records or billing fields enter this bundle. */
export function prepareSpec(input: unknown, today: string, makeId: () => string = () => crypto.randomUUID()) {
  const parsed=SpecSchema.parse(input);
  const records=parsed.records as Record<string,Row[]>;
  const skipped: string[]=[];
  records.pending_questionnaires=records.pending_questionnaires.filter(r=>{ if(instruments.has(r.questionnaire_id)) return true; skipped.push(`Instrumento indisponível: ${r.questionnaire_id}`); return false; });
  for (const a of records.assessments) a.test_results=a.test_results.filter((r:Row)=>{ if(instruments.has(r.questionnaireId)) return true; skipped.push(`Instrumento indisponível: ${r.questionnaireId}`); return false; });
  for (const r of records.pending_questionnaires) { checkRawSum(r.questionnaire_id, r.score); if(r.questionnaire_id==='acl_rsi') checkAclRsi(r.answers, r.score); }
  for (const a of records.assessments) {
    const specialty=Array.isArray(a.anamnesis_data?.specialtyResults) ? a.anamnesis_data.specialtyResults : [];
    for (const r of specialty) if(r?.questionnaireId==='acl_rsi') checkAclRsi(r.answers, r.score);
    for (const r of a.test_results) checkRawSum(r.questionnaireId, r);
    // One knee instrument per assessment, as in the live flow.
    if (a.test_results.filter((r:Row)=>['koos','ikdc','visa_p','kujala'].includes(r.questionnaireId)).length>1) throw new Error('Apenas um instrumento de joelho por avaliação');
  }
  const ids=new Map<string,{ id:string; table:string; row:Row }>();
  for(const [t,rows] of Object.entries(records)) for(const r of rows) { if(ids.has(r.key)) throw new Error('Chave duplicada'); ids.set(r.key,{id:makeId(),table:t,row:r}); }
  if(ids.size>4000) throw new Error('Limite de 4000 registros por chamada');
  const ago=parsed.patient.d0_days_ago;
  if(parsed.patient.birth_date && (parsed.patient.birth_date>today || Number.isNaN(Date.parse(`${parsed.patient.birth_date}T12:00:00Z`)))) throw new Error('Data de nascimento inválida ou futura');
  const width=Math.max(1,Math.ceil(ago/9));
  const starts=[0,Math.floor((ago-width)/2),ago-width+1];
  const dense=new Set(['periodization_sessions','srpe_entries','readiness_checkins','session_notes']);
  const seenCheckins=new Set<number>();
  const seenSessions=new Set<string>();
  for(const [t,rows] of Object.entries(records)) for(const r of rows) {
    if(r.day>ago && !(t==='professional_appointments' && r.status==='scheduled')) throw new Error(`Data futura não permitida: ${t}`);
    if(r.end_day!==undefined && (r.end_day<r.day || r.end_day>ago)) throw new Error('Fim de ciclo inválido ou futuro');
    if(dense.has(t) && !starts.some(s=>r.day>=s && r.day<s+width)) throw new Error(`Registro fora das três janelas: ${t}`);
    for(const [field,target] of Object.entries(referenceTables)) if(r[field]) { const found=ids.get(r[field]); if(!found || found.table!==target) throw new Error(`Referência inválida: ${field}`); }
    if(t==='readiness_checkins') { if(seenCheckins.has(r.day)) throw new Error('Check-in duplicado no dia'); seenCheckins.add(r.day); }
    if(t==='srpe_entries') {
      if(seenSessions.has(r.session_id)) throw new Error('Carga duplicada para a sessão'); seenSessions.add(r.session_id);
      const session=ids.get(r.session_id)?.row;
      if(!session || session.day!==r.day || session.track!==r.track || session.plan_id!==r.plan_id) throw new Error('Carga não corresponde à sessão planejada');
      const planned=session.planned_duration_min*session.planned_rpe;
      if(!r.allow_dose_exception && (planned===0 ? r.rpe>0 : Math.abs(r.duration_min*r.rpe/planned-1)>0.150001)) throw new Error('Carga fora de ±15% sem exceção explícita');
    }
    if(t==='session_notes') { const slot=ids.get(r.appointment_id)?.row; if(!slot || slot.day!==r.day || slot.status!=='completed') throw new Error('Evolução exige atendimento realizado na mesma data'); }
    if(t==='professional_appointments') { const [h,m]=r.appointment_time.split(':').map(Number); if(h>23 || m>59) throw new Error('Horário inválido'); }
    if(t==='periodization_cycles' && r.level==='macro' && /alta|discharge/i.test(r.name)) throw new Error('Alta encerra o plano; nunca cria macrociclo');
  }
  const result: Record<string,Row[]>={};
  for(const [t,rows] of Object.entries(records)) result[t]=rows.map(r=>{
    const out:Row={...r,id:ids.get(r.key)?.id};
    const date=dateAt(today,ago,r.day); delete out.key; delete out.day; delete out.allow_dose_exception;
    for(const field of Object.keys(referenceTables)) if(out[field]) out[field]=ids.get(out[field])?.id;
    if(t!=='exercise_program_items') out.created_at=`${date}T12:00:00-03:00`;
    if(['periodization_plans','periodization_cycles'].includes(t)) { out.start_date=date; if(out.end_day!==undefined) out.end_date=dateAt(today,ago,out.end_day); delete out.end_day; }
    if(t==='professional_appointments') { out.appointment_date=date; out.status_changed_at=out.created_at; }
    if(['periodization_sessions','srpe_entries','session_notes'].includes(t)) out.session_date=date;
    if(t==='readiness_checkins') out.checkin_date=date;
    if(t==='cardio_functional_tests') out.test_date=date;
    if(t==='periodization_sessions') out.planned_target_load=Math.round(r.planned_duration_min*r.planned_rpe);
    if(t==='srpe_entries') { out.training_load=Math.round(r.duration_min*r.rpe); out.source='professional'; }
    if(t==='pending_questionnaires') { out.status='completed'; out.completed_at=out.created_at; }
    return out;
  });
  const {d0_days_ago,...patient}=parsed.patient;
  return {clinic_id:parsed.clinic_id,bundle:{patient:{...patient,created_at:`${dateAt(today,ago,0)}T12:00:00-03:00`},records:result},skipped};
}
