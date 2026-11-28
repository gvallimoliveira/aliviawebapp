// @vitest-environment node
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, it, expect } from 'vitest';
import { prepareSpec } from '../../supabase/functions/seed-demo-patient/spec';
import fixture from './fixtures/clinic-showcase-spec.json';
import { questionnaires, calculateQuestionnaireScore } from '@/data/questionnaireData';
import { scoreSpecialtyQuestionnaire } from '@/data/specialtyQuestionnaires';
const ADMIN='e428f8ef-4c84-4c6a-8fd3-7bf97ee74997';
const OTHER='00000000-0000-0000-0000-000000000002';
const REAL='00000000-0000-0000-0000-000000000003';
const CLINIC=fixture.clinic_id;
let db:PGlite;
const spec=()=>structuredClone(fixture);
const as=async(uid:string,role='authenticated')=>{ await db.query(`select set_config('test.uid',$1,false),set_config('test.role',$2,false)`,[uid,role]); };
const seed=async(input:unknown=spec(), actor=ADMIN)=> { const p=prepareSpec(input,'2026-11-28'); return (await db.query<{result:{patient_id:string;records:number}}>('select seed_demo_patient($1,$2,$3) result',[actor,CLINIC,JSON.stringify(p.bundle)])).rows[0].result; };
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$SELECT nullif(current_setting('test.uid',true),'')::uuid$$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT current_setting('test.role',true)$$;
 CREATE FUNCTION is_admin(uuid) RETURNS boolean LANGUAGE sql AS $$SELECT $1='${ADMIN}'::uuid$$;`);
 await db.exec(readFileSync('src/test/fixtures/clinic-showcase-schema.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0093_clinic_showcase_base.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0095_showcase_seed_variable_names.sql','utf8'));
 await db.exec(readFileSync('drizzle/migrations/0096_showcase_respect_generated_loads.sql','utf8'));
 await db.exec(`CREATE FUNCTION get_feedback_clinician_name(uuid,uuid) RETURNS text LANGUAGE sql AS $$SELECT NULL::text$$;`);
 await db.exec(readFileSync('drizzle/migrations/0097_showcase_respect_feedback_team.sql','utf8'));
 await db.exec(`INSERT INTO professionals(id,user_id) VALUES(gen_random_uuid(),'${ADMIN}'); INSERT INTO clinic_members(id,clinic_id,user_id,status,role) VALUES(gen_random_uuid(),'${CLINIC}','${ADMIN}','active','owner'); INSERT INTO patients(id,full_name,email,clinic_id) VALUES('${REAL}','Paciente real','real@exemplo.com','${CLINIC}');`);
 await as(ADMIN,'service_role');
});
afterAll(async()=>{await db.close();});
it('sRPE = 5 × 30 = 150; alvo e sessão permanecem vinculados',()=>{ const p=prepareSpec(spec(),'2026-11-28'); expect(p.bundle.records.srpe_entries[0].training_load).toBe(150); expect(p.bundle.records.periodization_sessions[0].planned_target_load).toBe(150); expect(p.bundle.records.srpe_entries[0].session_id).toBe(p.bundle.records.periodization_sessions[0].id); });
it('datas D0=hoje−90 dias e agenda futura permitida',()=>{const p=prepareSpec(spec(),'2026-11-28');expect(p.bundle.records.assessments[0].created_at).toBe('2026-08-30T12:00:00-03:00');expect(p.bundle.records.professional_appointments[3].appointment_date).toBe('2026-12-05');});
it('rejeita check-in futuro',()=>{const p=spec();p.records.readiness_checkins[0].day=91;expect(()=>prepareSpec(p,'2026-11-28')).toThrow('Data futura');});
it('rejeita carga fora de ±15% sem exceção',()=>{const p=spec();p.records.srpe_entries[0].rpe=6;expect(()=>prepareSpec(p,'2026-11-28')).toThrow('15%');});
it('aceita histórico contínuo de 170 dias sem cortar sessões, cargas, check-ins ou evoluções',()=>{
 const p=spec();p.patient.d0_days_ago=170;
 p.records.readiness_checkins=Array.from({length:171},(_,day)=>({...p.records.readiness_checkins[0],key:`check_${day}`,day}));
 p.records.periodization_sessions[0].day=25;p.records.srpe_entries[0].day=25;
 p.records.professional_appointments[0].day=25;p.records.session_notes[0].day=25;
 const out=prepareSpec(p,'2026-11-28').bundle.records;
 expect(out.readiness_checkins).toHaveLength(171);
 expect(out.readiness_checkins[0].checkin_date).toBe('2026-06-11');
 expect(out.readiness_checkins[170].checkin_date).toBe('2026-11-28');
 for(const t of ['periodization_sessions','srpe_entries','session_notes']) expect(out[t][0].session_date).toBe('2026-07-06');
 expect(out.srpe_entries[0].training_load).toBe(150);
});
it('rejeita dois check-ins no mesmo dia',()=>{const p=spec();p.records.readiness_checkins.push({...p.records.readiness_checkins[0],key:'check2'});expect(()=>prepareSpec(p,'2026-11-28')).toThrow('duplicado');});
it('rejeita referência externa e campos pós-operatórios',()=>{const p=spec();p.records.srpe_entries[0].session_id='externo';expect(()=>prepareSpec(p,'2026-11-28')).toThrow('Referência');expect(()=>prepareSpec({...spec(),post_op_profiles:[]},'2026-11-28')).toThrow();});
it('instrumento ausente é pulado, não convertido em medida inventada',()=>{const p=spec();p.records.pending_questionnaires[0].questionnaire_id='lysholm';const out=prepareSpec(p,'2026-11-28');expect(out.bundle.records.pending_questionnaires).toHaveLength(0);expect(out.skipped).toEqual(['Instrumento indisponível: lysholm']);});
it('aceita IKDC, VISA-P e Kujala com o resultado do calculador do app',()=>{
 for(const id of ['ikdc','visa_p','kujala']){
  const def=questionnaires.find(q=>q.id===id)!;const answers:Record<string,number>={};
  for(const q of def.questions){ if(q.group && q.id!=='visa_p8b') continue; answers[q.id]=[...q.options.map(o=>o.value)].sort((a,b)=>b-a)[1]; }
  const score=calculateQuestionnaireScore(def,answers);
  const p=spec();(p.records.pending_questionnaires as any[])[0]={...p.records.pending_questionnaires[0],questionnaire_id:id,answers,score};(p.records.assessments[0] as any).test_results=[score];
  const out=prepareSpec(p,'2026-11-28');expect(out.skipped).toEqual([]);
  expect(out.bundle.records.pending_questionnaires[0].score.percentageScore).toBe(score.percentageScore);
  expect(out.bundle.records.assessments[0].test_results[0].questionnaireId).toBe(id);
 }
});
it('rejeita pontuação incoerente e dois instrumentos de joelho na mesma avaliação',()=>{
 const p=spec();(p.records.pending_questionnaires as any[])[0]={...p.records.pending_questionnaires[0],questionnaire_id:'kujala',score:{totalScore:72,maxScore:100,percentageScore:90}};
 expect(()=>prepareSpec(p,'2026-11-28')).toThrow('Pontuação incoerente: kujala');
 const two=spec();(two.records.assessments[0] as any).test_results=[{questionnaireId:'koos',percentageScore:60},{questionnaireId:'kujala',totalScore:72,maxScore:100,percentageScore:72}];
 expect(()=>prepareSpec(two,'2026-11-28')).toThrow('Apenas um instrumento de joelho');
});
it('aceita ACL-RSI junto do instrumento do joelho e recusa total que não bate com as respostas',()=>{
 const answers=Object.fromEntries(Array.from({length:12},(_,i)=>[`rsi${i+1}`,i<6?60:70]));
 const score=scoreSpecialtyQuestionnaire('acl_rsi',answers)!;
 expect(score.total).toBe(65);
 const p=spec();(p.records.pending_questionnaires as any[])[0]={...p.records.pending_questionnaires[0],questionnaire_id:'acl_rsi',domain:'psychosocial',answers,score};
 (p.records.assessments[0] as any).test_results=[{questionnaireId:'ikdc',totalScore:60,maxScore:87,percentageScore:69}];
 (p.records.assessments[0] as any).anamnesis_data={...(p.records.assessments[0] as any).anamnesis_data,specialtyResults:[{questionnaireId:'acl_rsi',questionnaireName:'ACL-RSI',domain:'psychosocial',answers,score}]};
 const out=prepareSpec(p,'2026-11-28');expect(out.skipped).toEqual([]);
 expect(out.bundle.records.pending_questionnaires[0].score.total).toBe(65);
 const wrong=spec();(wrong.records.pending_questionnaires as any[])[0]={...wrong.records.pending_questionnaires[0],questionnaire_id:'acl_rsi',domain:'psychosocial',answers,score:{...score,total:80}};
 expect(()=>prepareSpec(wrong,'2026-11-28')).toThrow('Pontuação incoerente: acl_rsi');
 const odd=spec();(odd.records.assessments[0] as any).anamnesis_data={specialtyResults:[{questionnaireId:'acl_rsi',answers:{...answers,rsi1:55},score}]};
 expect(()=>prepareSpec(odd,'2026-11-28')).toThrow('Pontuação incoerente: acl_rsi');
});
it('não cria ciclo macro para Alta',()=>{const p=spec();p.records.periodization_cycles[0].name='Alta';expect(()=>prepareSpec(p,'2026-11-28')).toThrow('nunca cria macrociclo');});
it('registro clínico tem evolução de 3–6 linhas',()=>{const p=spec();p.records.session_notes[0].content='Uma linha';expect(()=>prepareSpec(p,'2026-11-28')).toThrow('3–6');});
it('dor 0–10 e PSR bruta 1–10, nunca percentual',()=>{const p=spec();p.records.readiness_checkins[0].readiness=100;expect(()=>prepareSpec(p,'2026-11-28')).toThrow();p.records.readiness_checkins[0].readiness=10;p.records.readiness_checkins[0].pain=0;expect(prepareSpec(p,'2026-11-28').bundle.records.readiness_checkins[0].pain).toBe(0);});
it('nega outro administrador/proprietário e outra clínica',async()=>{await expect(seed(spec(),OTHER)).rejects.toThrow('showcase_admin_only'); await as(ADMIN); const result=await db.query<{ok:boolean}>('select can_manage_demo_patients($1,$2) ok',[ADMIN,OTHER]);expect(result.rows[0].ok).toBe(false);});
it('seed repetido mantém ID do paciente, substitui filhos sem duplicar e preserva real',async()=>{
 await as(ADMIN,'service_role');const first=await seed();const second=await seed();expect(second.patient_id).toBe(first.patient_id);expect(second.records).toBe(first.records);
 const counts=await db.query<{patients:number;records:number}>(`select (select count(*)::int from patients) patients,(select count(*)::int from demo_patient_records) records`);expect(counts.rows[0]).toEqual({patients:2,records:first.records});
 expect((await db.query<{load:number}>('select training_load::int load from srpe_entries')).rows[0].load).toBe(150);
});
it('erro no último registro reverte a substituição inteira',async()=>{
 const before=(await db.query<{id:string}>('select record_id id from demo_patient_records order by record_id')).rows;
 const p=prepareSpec(spec(),'2026-11-28');p.bundle.records.clinic_feedback_surveys[0].nonexistent_column=true;
 await expect(db.query('select seed_demo_patient($1,$2,$3)',[ADMIN,CLINIC,JSON.stringify(p.bundle)])).rejects.toThrow('unknown_column');
 expect((await db.query<{id:string}>('select record_id id from demo_patient_records order by record_id')).rows).toEqual(before);
});
it('não permite marcar paciente real como demo no cliente',async()=>{await as(ADMIN);await expect(db.exec(`UPDATE patients SET is_demo=true WHERE id='${REAL}'`)).rejects.toThrow('demo_marker_server_only');});
it('limpeza bloqueia dados pós-operatórios e preserva os registros',async()=>{const p=(await db.query<{id:string}>(`select id from patients where is_demo`)).rows[0];await db.query('insert into pre_op_profiles(id,patient_id) values(gen_random_uuid(),$1)',[p.id]);await expect(db.query('select delete_demo_patients($1,1)',[CLINIC])).rejects.toThrow('especializados');expect((await db.query(`select * from patients where is_demo`)).rows).toHaveLength(1);await db.query('delete from pre_op_profiles where patient_id=$1',[p.id]);});
it('prévia e quantidade desatualizada: sem limpeza; usuário errado é recusado',async()=>{await as(OTHER);await expect(db.query('select delete_demo_patients($1,1)',[CLINIC])).rejects.toThrow('Acesso restrito');await as(ADMIN);await expect(db.query('select delete_demo_patients($1,2)',[CLINIC])).rejects.toThrow('quantidade mudou');});
it('função de seed não é executável por cliente nem anônimo',async()=>{const result=await db.query<{auth:boolean;anon:boolean}>(`select has_function_privilege('authenticated','seed_demo_patient(uuid,uuid,jsonb)','EXECUTE') auth,has_function_privilege('anon','seed_demo_patient(uuid,uuid,jsonb)','EXECUTE') anon`);expect(result.rows[0]).toEqual({auth:false,anon:false});});
it('exclusão remove todos os filhos rastreados, preserva paciente real',async()=>{await as(ADMIN);const result=await db.query<{data:{deleted:number}}>('select delete_demo_patients($1,1) data',[CLINIC]);expect(result.rows[0].data.deleted).toBe(1);expect((await db.query('select id from patients')).rows).toEqual([{id:REAL}]);expect((await db.query('select * from demo_patient_records')).rows).toHaveLength(0);expect((await db.query('select * from assessments')).rows).toHaveLength(0);expect((await db.query('select * from clinic_feedback_surveys')).rows).toHaveLength(0);});
