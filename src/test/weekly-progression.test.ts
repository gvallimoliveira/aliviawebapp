import { describe, it, expect } from 'vitest';
import { weeklyEligibility, weeklyGuard, weeklyDose, planPhases, decodeWeeklyResponse, hasWeeklyDoseDirective, type PlanExercise } from '../../supabase/functions/_shared/weeklyProgression';
const today='2026-12-04';
const rows=[{checkin_date:'2026-12-02',pain:3},{checkin_date:'2026-12-03',pain:2},{checkin_date:today,pain:2}];
const now=Date.parse('2026-12-04T15:00:00Z');
const exercise: PlanExercise={key:'short_term:0',name:'Exercício salvo',reps:'10',sets:'3',category:'strength',description:'Descrição salva'};
describe('Revisão semanal do paciente',()=>{
 it('exige 3 check-ins em 7 dias',()=>{expect(weeklyEligibility(rows.slice(1),today,null,false,false,null,now).reason).toBe('checkins');expect(weeklyEligibility(rows,today,null,false,false,null,now).reason).toBe('available');});
 it('7 dias completos entre análises, inclusive em outra avaliação',()=>{const last='2026-11-27T15:00:01Z';expect(weeklyEligibility(rows,today,last,false,false,null,now).reason).toBe('cooldown');expect(weeklyEligibility(rows,today,last,false,false,null,now+1000).reason).toBe('available');});
 it('avulso só a partir do 14º dia',()=>{expect(weeklyEligibility(rows,today,null,true,false,'2026-11-20T15:00:01Z',now).reason).toBe('single_wait');expect(weeklyEligibility(rows,today,null,true,false,'2026-11-20T15:00:00Z',now).reason).toBe('available');});
 it('avulso tem uma revisão por avaliação paga',()=>{expect(weeklyEligibility(rows,today,null,true,true,'2026-11-01',now).reason).toBe('single_used');});
 it('exige resposta de hoje',()=>{expect(weeklyEligibility([...rows.slice(0,2),{checkin_date:'2026-12-01',pain:2}],today,null,false,false,null,now).reason).toBe('today');});
 it('dias sem dor e respostas futuras não contam',()=>{expect(weeklyEligibility([{checkin_date:today},{checkin_date:'2026-12-05',pain:2},{checkin_date:'2026-11-26',pain:2}],today,null,false,false,null,now).count).toBe(0);});
 it('dor 7 sempre veta avanço mesmo com sono e recuperação bons',()=>{expect(weeklyGuard([...rows.slice(0,2),{checkin_date:today,pain:7,sleep:9,readiness:9}],today,'yes').canProgress).toBe(false);});
 it('amarelo por sono ruim + estresse alto veta avanço',()=>{const r=weeklyGuard([...rows.slice(0,2),{checkin_date:today,pain:2,sleep:3,stress:8}],today,'yes');expect(r.reason).toBe('reduce');expect(r.canProgress).toBe(false);});
 it('DOMS alta separada da dor suspende aumento sem alegar lesão',()=>{const r=weeklyGuard([...rows.slice(0,2),{checkin_date:today,pain:2,soreness:7}],today,'yes');expect(r.signal?.reason).toBe('doms');expect(r.canProgress).toBe(false);});
 it('resposta em 24 horas desconhecida ou desfavorável não autoriza aumento',()=>{expect(weeklyGuard(rows,today,'unknown').canProgress).toBe(false);expect(weeklyGuard(rows,today,'no').canProgress).toBe(false);});
 it('sem resposta de hoje suspende inclusive revisão antiga',()=>{expect(weeklyGuard(rows.slice(0,2),today,'yes').reason).toBe('today');});
 it('verde isolado não é critério suficiente',()=>{expect(weeklyGuard([{checkin_date:today,pain:2}],today,'yes').canProgress).toBe(false);});
 it('um avanço conservador muda apenas 10 para 11 repetições de um exercício salvo',()=>{const dose=weeklyDose([exercise],exercise.key,weeklyGuard(rows,today,'yes').canProgress);expect(dose).toMatchObject({before:'10',after:'11',sets:'3',changed:true});expect(exercise.reps).toBe('10');});
 it('veto diário retira aumento previamente sugerido',()=>{expect(weeklyDose([exercise],exercise.key,false)).toMatchObject({after:'10',changed:false});});
 it('não interpreta tempo, faixa ou orientações como repetições',()=>{for(const reps of ['20-30 repetições','30 segundos','2 min'])expect(weeklyDose([{...exercise,reps}],exercise.key,true)?.changed).toBe(false);});
 it('não aumenta mobilidade, carga axial, guidance ou exercício inexistente',()=>{for(const category of ['mobility','guidance','pain_management'])expect(weeklyDose([{...exercise,category}],exercise.key,true)?.changed).toBe(false);expect(weeklyDose([exercise],'inventado',true)).toBeNull();});
 it('seleção usa fases e exercícios reais sem inventar uma fase STEPS',()=>{expect(planPhases({phases:[{id:'short_term',title:'Curto prazo',exercises:[{name:'Mobilidade',sets:'2',reps:'10'}]}]})[0]).toMatchObject({id:'short_term',title:'Curto prazo',exercises:[{key:'short_term:0',reps:'10'}]});expect(planPhases(null)).toEqual([]);});
});

describe('Extração de revisão',()=>{
 it('lê objeto, JSON, markdown e JSON incorporado',()=>{for(const input of [{summary:'medido'},'{"summary":"medido"}','```json\n{"summary":"medido"}\n```','Resposta: {"summary":"medido"}'])expect(decodeWeeklyResponse(input)).toEqual({summary:'medido'});});
 it('não inventa final de resposta truncada',()=>{expect(()=>decodeWeeklyResponse('{"summary":"truncado')).toThrow('invalid_review');});
});

describe('Observações sem comandos de dose',()=>{
 const base={summary:'Dor relatada 2/10.',difi:{pain:'Registrada.',inhibition:'Não medida.',weakness:'Não medida.',disability:'Não medida.'},steps:{context:'Plano salvo.',criteria:'Não aferidos.',nextObservation:'Tolerância a observar.'},pattern:'Sem padrão demonstrável.',focusKey:null,rationale:'Exercício do plano.'};
 it('rejeita conselho de aumento escondido na narrativa, nos três idiomas',()=>{for(const summary of ['Aumente as repetições para 12.','Increase the load now.','Aumenta la carga.'])expect(hasWeeklyDoseDirective({...base,summary})).toBe(true);});
 it('não aceita segurança irrestrita para dor muscular',()=>{expect(hasWeeklyDoseDirective({...base,pattern:'Pode continuar com segurança.'})).toBe(true);});
 it('aceita observações e critérios não medidos sem comando de dose',()=>{expect(hasWeeklyDoseDirective(base)).toBe(false);});
});
