import { describe, it, expect } from 'vitest';
import { weeklyEligibility, weeklyGuard, weeklyDose, supportsIntermediateHold, planPhases, decodeWeeklyResponse, hasWeeklyDoseDirective, type PlanExercise } from '../../supabase/functions/_shared/weeklyProgression';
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
 it('amarelo por sono ruim + estresse alto veta avanço',()=>{const r=weeklyGuard([...rows.slice(0,2),{checkin_date:today,pain:2,sleep:3,stress:8}],today,'yes');expect(r.reason).toBe('rest');expect(r.canProgress).toBe(false);});
 it('DOMS alta separada da dor suspende aumento sem alegar lesão',()=>{const r=weeklyGuard([...rows.slice(0,2),{checkin_date:today,pain:2,soreness:7}],today,'yes');expect(r.signal?.reason).toBe('soreness_reduce');expect(r.canProgress).toBe(false);});
 it('resposta em 24 horas desconhecida ou desfavorável não autoriza aumento',()=>{expect(weeklyGuard(rows,today,'unknown').canProgress).toBe(false);expect(weeklyGuard(rows,today,'no').canProgress).toBe(false);});
 it('sem resposta de hoje suspende inclusive revisão antiga',()=>{expect(weeklyGuard(rows.slice(0,2),today,'yes').reason).toBe('today');});
 it('verde isolado não é critério suficiente',()=>{expect(weeklyGuard([{checkin_date:today,pain:2}],today,'yes').canProgress).toBe(false);});
 it('sem academia: o avanço é uma série a mais, com as mesmas repetições',()=>{const dose=weeklyDose([{...exercise,reps:'12-15'}],exercise.key,weeklyGuard(rows,today,'yes').canProgress,false);expect(dose).toMatchObject({before:'12-15',after:'12-15',sets:'3',setsAfter:'4',changed:true,mode:'sets'});expect(weeklyDose([exercise],exercise.key,true,false)).toMatchObject({after:'10',setsAfter:'4',changed:true});expect(exercise.sets).toBe('3');});
 it('com academia: 12-15 repetições viram 8-10 para subir a carga, mantendo as séries',()=>{expect(weeklyDose([{...exercise,reps:'12-15'}],exercise.key,true,true)).toMatchObject({before:'12-15',after:'8-10',setsAfter:'3',changed:true,mode:'load'});});
 it('com academia e dose já em 8-10 repetições, o avanço é uma série a mais até cinco',()=>{expect(weeklyDose([{...exercise,reps:'8-10'}],exercise.key,true,true)).toMatchObject({before:'8-10',after:'8-10',sets:'3',setsAfter:'4',changed:true,mode:'sets'});expect(weeklyDose([{...exercise,reps:'8-10',sets:'4'}],exercise.key,true,true)).toMatchObject({setsAfter:'5',after:'8-10'});});
 it('no teto de cinco séries, com academia pode subir carga de 8-10 para 6-8 sem aumentar volume',()=>{expect(weeklyDose([{...exercise,reps:'8-10',sets:'5'}],exercise.key,true,true)).toMatchObject({after:'6-8',setsAfter:'5',mode:'load',changed:true});expect(weeklyDose([{...exercise,reps:'6-8',sets:'5'}],exercise.key,true,true)?.changed).toBe(false);});
 it('isometria de 10 a 20 segundos apenas nas duas últimas séries de movimento compatível',()=>{expect(weeklyDose([{...exercise,name:'Ponte de glúteos',reps:'6-8',sets:'5'}],exercise.key,true,false)).toMatchObject({mode:'isometric',changed:true,holdSeconds:{min:10,max:20},holdLastSets:2,after:'6-8',setsAfter:'5'});});
 it('não duplica isometria existente nem aplica em movimento não compatível',()=>{for(const x of [{name:'Ponte de glúteos',description:'Sustentar 15 segundos'},{name:'Exercício não identificado',description:''}])expect(weeklyDose([{...exercise,...x,sets:'5'}],exercise.key,true,false)?.changed).toBe(false);});
 it('veto diário também suspende carga 6-8 e isometria',()=>{for(const gym of [true,false])expect(weeklyDose([{...exercise,name:'Ponte de glúteos',sets:'5',reps:'8-10'}],exercise.key,false,gym)).toMatchObject({changed:false,holdSeconds:null,after:'8-10'});});
 it.each(['Bíceps','Tríceps','Remada','Puxada','Agachamento','Afundo','Elevação de panturrilha','Elevação de quadril','Ponte de glúteos','Perdigueiro','Rotação externa de ombro','Cadeira flexora','Cadeira extensora','Cadeira adutora','Cadeira abdutora'])('reconhece isometria intermediária para %s',name=>expect(supportsIntermediateHold(name)).toBe(true));
 it('rejeita doses malformadas e mantém exercícios abaixo da faixa de progressão',()=>{for(const x of [{reps:'4',sets:'3'},{reps:'15-12',sets:'3'},{reps:'10',sets:'6'},{reps:'10',sets:'5-3'}])expect(weeklyDose([{...exercise,...x}],exercise.key,true,true)?.changed).toBe(false);});
 it('veto diário retira aumento previamente sugerido',()=>{for(const gym of [true,false])expect(weeklyDose([{...exercise,reps:'12-15'}],exercise.key,false,gym)).toMatchObject({after:'12-15',setsAfter:'3',changed:false});});
 it('não interpreta tempo como repetições nem passa de 5 séries',()=>{for(const reps of ['30 segundos','2 min'])expect(weeklyDose([{...exercise,reps}],exercise.key,true)?.changed).toBe(false);expect(weeklyDose([{...exercise,sets:'5'}],exercise.key,true)?.changed).toBe(false);});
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

import { weeklyNarrativeViolation, buildFallbackReview, redactNarrative } from '../../supabase/functions/_shared/weeklyNarrative';
describe('Filtro do texto da revisão',()=>{
 const base={summary:'Dor relatada 2/10.',difi:{pain:'Registrada.',inhibition:'Não medida.',weakness:'Não medida.',disability:'Não medida.'},steps:{context:'Plano salvo.',criteria:'Não aferidos.',nextObservation:'Tolerância a observar.'},pattern:'Sem padrão demonstrável.',focusKey:null,rationale:'Exercício do plano.'};
 const reject=(reason: string,texts: string[])=>{for(const pattern of texts)expect(weeklyNarrativeViolation({...base,pattern}),pattern).toBe(reason);};
 it('barra a palavra diagnóstico nos três idiomas',()=>reject('diagnosis',['Seu diagnóstico é tendinopatia.','This is consistent with a diagnosis of tendinopathy.','El diagnóstico probable es tendinitis.']));
 it('barra afirmações de causa',()=>reject('cause',['Sua dor é causada por fraqueza do glúteo.','A dor subiu por causa do sono ruim.','Your pain is due to poor sleep.','El dolor fue provocado por el estrés.']));
 it('barra promessas de melhora ou prazo',()=>reject('promise',['Você vai melhorar se mantiver o plano.','A recuperação completa acontece em 4 semanas.','You will recover soon.','Melhora garantida.','Te vas a mejorar en 2 semanas.']));
 it('barra a ideia de que substitui o fisioterapeuta',()=>reject('replaces_professional',['Esta revisão substitui o fisioterapeuta.','Você não precisa de consulta presencial.','This review replaces your physiotherapist.','No necesitas un fisioterapeuta.']));
 it('mantém o veto a comandos de dose',()=>reject('dose',['Aumente as repetições para 12.']));
 it('aceita o aviso de que não substitui e descrições sem causa',()=>{for(const pattern of ['Esta revisão não substitui o fisioterapeuta.','This review does not replace your physiotherapist.','Nos 3 dias com sono 4 a dor média foi 5; nos demais, 3. É uma descrição dos registros.','A dor ficou entre 2 e 4 em 5 dias da semana.'])expect(weeklyNarrativeViolation({...base,pattern}),pattern).toBeNull();});
});

describe('Texto por regras fixas (plano B)',()=>{
 const phase={id:'short_term',title:'Fase 1',exercises:[{key:'short_term:0',name:'Mobilidade',sets:'2',reps:'10',category:'mobility',description:''},{...exercise,key:'short_term:1',name:'Ponte'}]};
 const data=[{checkin_date:'2026-11-24',pain:6,sleep:3},{checkin_date:'2026-11-25',pain:5,sleep:4},{checkin_date:'2026-11-26',pain:5,sleep:7},{checkin_date:'2026-12-02',pain:3,sleep:8},{checkin_date:'2026-12-03',pain:2,sleep:7},{checkin_date:today,pain:2,sleep:8}];
 it('usa só os números do paciente e declara o que o check-in não mede',()=>{
  const r=buildFallbackReview(data,today,phase,'pt');
  expect(r.summary).toContain('3 check-in(s)');expect(r.summary).toContain('entre 2 e 3');expect(r.summary).toContain('média 2,3');expect(r.summary).toContain('média foi 5,3');
  expect(r.difi.weakness).toContain('Não medida');expect(r.steps.context).toContain('curto prazo');
  expect(r.pattern).toContain('2 dia(s) com sono até 4 a dor média foi 5,5');
 });
 it('escolhe como referência só um exercício de força do próprio plano',()=>{expect(buildFallbackReview(data,today,phase,'pt').focusKey).toBe('short_term:1');expect(buildFallbackReview(data,today,{...phase,exercises:phase.exercises.slice(0,1)},'pt').focusKey).toBeNull();});
 it('com poucos registros não descreve padrão',()=>{expect(buildFallbackReview(rows,today,phase,'pt').pattern).toContain('pelo menos 5');});
 it('o próprio texto fixo passa no filtro, nos três idiomas e nos três ramos',()=>{for(const lang of ['pt','en','es'] as const)for(const set of [data,rows,data.map(r=>({...r,sleep:8}))])for(const p of [phase,{...phase,exercises:[]}])expect(weeklyNarrativeViolation(buildFallbackReview(set,today,p,lang)),lang).toBeNull();});
});

describe('Amostra anonimizada',()=>{
 it('remove nome da conta, e-mail, link e telefone, preservando o restante',()=>{
  const out=redactNarrative({summary:'Maria Silva relatou dor 3. Contato maria@teste.com ou (11) 98888-7777, https://x.io/a. Marianne segue.',difi:{pain:'da Silva',inhibition:'',weakness:'',disability:''}},['Maria da Silva',null]);
  expect(out.summary).toBe('[nome] [nome] relatou dor 3. Contato [e-mail] ou [número], [link] Marianne segue.');expect(out.difi?.pain).toBe('da [nome]');
 });
});
