# Clínica vitrine — base persistida

## Estado e limites
Base implementada, sem cadastrar os casos comerciais nesta entrega. Diferente do PRO Demo temporário: os pacientes gerados existem nas tabelas normais e entram nos indicadores. Nenhum filtro por `is_demo` foi adicionado às telas/Insights. Não misturar atendimento real e vitrine se precisar de indicadores exclusivamente reais.

Somente o usuário administrador designado, proprietário ativo da clínica, pode gerar ou apagar os casos. Não foi concedido esse poder aos administradores comuns de clínicas, secretárias ou terapeutas.

## Mapeamento confirmado
| Dado | Destino existente |
|---|---|
| Cadastro e responsável | `patients.full_name/email/phone/birth_date/sex/occupation/prescribed_weekly_frequency/clinic_id/professional_id/load_monitoring_enabled` |
| Marca interna | `patients.is_demo`, padrão false; só escrita de servidor |
| Agenda | `professional_appointments.appointment_date/appointment_time/duration_minutes/status/service_type/assessment_id` — `completed`, `no_show`, `no_show_justified`, `scheduled`, `cancelled` |
| Anamnese | `assessments.anamnesis_data`: chiefComplaint/chiefComplaints/history/duration/onset/aggravatingFactors/relievingFactors/medications/previousSurgeries/comorbidities/healthConditions/workDemand/participationGoal/complementaryExams |
| Triagem e mapa | `assessments.red_flags`, `pain_regions`, `pain_score`; scores regionais em `anamnesis_data.painScoresPerRegion` |
| ADM | `assessments.anamnesis_data.romTable`: joint, leftValue, rightValue; valores em graus |
| Dinamometria | `assessments.anamnesis_data.strengthTable`: **movement, leftValue, rightValue, unit:'kgf'**, opcional leftTrials/rightTrials; não usar leftKgf/rightKgf |
| Testes funcionais | `assessments.anamnesis_data.functionalTests`; cardiorrespiratórios em `cardio_functional_tests.test_type/data/test_date` (tsl1, tc6m, td6m) |
| Questionários da avaliação | `assessments.test_results[]`: questionnaireId/questionnaireName/answers/subscaleScores/totalScore/maxScore/percentageScore/interpretation_pt/interpretation_en/severity |
| Hipótese/impressão | `assessments.diagnosis.hypothesis/clinicalImpression/summary/text`; terminologia clínica preliminar; não atribuir diagnóstico ao sistema |
| Reavaliação | Nova avaliação, `assessments.original_assessment_id` quando aplicável; datas próprias |
| PDF comparativo | Gerado pelos caminhos existentes sobre avaliações selecionadas, sem tabela nova de PDF; seed não executa IA nem exporta PDFs |
| Questionários de evolução | `pending_questionnaires.patient_id/assessment_id/questionnaire_id/answers/score/completed_at/status/domain` — domain general/cardio/geri/psychosocial/spine |
| Plano STEPS | `periodization_plans.patient_id/assessment_id/start_date/end_date/status/title/sport/injured_limb`; Alta = status completed, **não** macrociclo de Alta |
| Macro/meso/micro | `periodization_cycles.plan_id/parent_id/level/name/start_date/end_date/is_current/sort_order/goal/exit_criteria` |
| Dose planejada | `periodization_sessions.plan_id/patient_id/cycle_id/session_date/track/planned_duration_min/planned_rpe/planned_load`; planned_target_load é coluna calculada |
| Dose realizada | `srpe_entries.patient_id/plan_id/session_id/session_date/track/duration_min/rpe`; training_load é coluna calculada |
| Trilhas | physio, gym, sport, cardio — não rehab/strength |
| Carga aguda/crônica/ACWR | Motores existentes: soma 7 dias / média semanal de 28 dias (soma÷4); baseline atual exige 4 sessões e 14 dias na janela. Nada de mudar fórmula para favorecer a demonstração |
| Check-in | `readiness_checkins.checkin_date/patient_id/plan_id/pain/sleep/fatigue/soreness/stress/readiness/note`. PSR bruta readiness: **1–10**, não porcentagem; percentual composto calculado pelo app. Dor 0–10; demais itens 1–10 |
| Evolução | `session_notes.appointment_id/clinic_id/professional_id/patient_email/session_date/content/observation`; não cria avaliação de atendimento |
| HEP | `exercise_programs.assessment_id/clinic_id/professional_id/patient_name/token` + `exercise_program_items.program_id/custom_name/sets/reps/frequency/load_kg/observations` |
| Diário de dor | `pain_diary_entries.user_id/assessment_id/logged_at/pain_score/condition_key/notes` — exige identidade do paciente |
| Pesquisa/NPS | `clinic_feedback_surveys.clinic_id/patient_email/service_type/service_answers/professional_answers/clinic_answers/general_observations/clinician_member_id/clinician_name`. Mesmas respostas do formulário; recommend=sim/talvez/nao, não inventar escala numérica 0–10 |

## O que não é gerado
- Diário de dor: não há conta fictícia de paciente nesta base; `user_id` é obrigatório. **Não vincular ao admin** nem criar conta/autenticação artificial para contornar isso. Pular e relatar nos casos.
- Lysholm, ATRS e LEFS longo não existem no catálogo. **Pular**, não esconder valores em texto livre nem tratá-los como instrumentos implementados. LEFS existente é LEFS-8.
- Catálogo principal existente: ODI, SPADI, KOOS, IKDC, VISA-P, Kujala, HOOS, FAOS, VISA-A, QuickDASH, NDI, HIT-6, LEFS-8, PSFS. Especializados: mMRC, CAT, Borg CR10, TUG, FES-I, Berg, SPPB, FABQ-Brasil, FABQ-PA, SRS-22r, ACL-RSI (`acl_rsi`, complementar ao instrumento do joelho: 12 itens `rsi1`–`rsi12` de 0 a 100 em passos de 10, total = média arredondada, máximo 100; o gerador recusa total que não corresponda às respostas). As respostas/resultados fornecidos devem vir dos calculadores existentes; o gerador não cria pontuação clínica via IA. Joelho: um único instrumento por avaliação (KOOS, IKDC, VISA-P ou Kujala); IKDC (máx. 87), VISA-P e Kujala (máx. 100) têm total, máximo e percentual conferidos e são recusados se incoerentes.
- Nenhum pós-operatório/preparação especializada, upload, laudo PhysioTech, pagamento, usuário ou serviço é criado. Se houver esses vínculos posteriormente, limpeza bloqueia para revisão em vez de apagar em cascata.
- Proprietário administrativo não é elegível à seleção de profissional do NPS: mantém respostas por serviço/qualidade sem forçar vínculo clínico. Não mudar o papel da conta para fins de demonstração.
- Histórico contínuo é aceito. Ausência de dados é ausência, **não descanso zero**. Preservar indicador indisponível quando o histórico não satisfaz o motor; não inventar carga para preencher lacunas.

## Como chamar
Usar sessão autenticada do administrador:
```ts
const { data, error } = await supabase.functions.invoke('seed-demo-patient', {
  body: especificacao
});
```
Formato de referência completo: `src/test/fixtures/clinic-showcase-spec.json` (paciente técnico, não caso comercial). Contrato de entrada em `supabase/functions/seed-demo-patient/spec.ts`.

- `patient.d0_days_ago`: D0 = hoje em America/Sao_Paulo menos N dias.
- `records`: listas das tabelas suportadas, cada linha com `key` local e `day` (dias desde D0).
- Referências (assessment_id, plan_id, session_id etc.) usam a **key do mesmo pacote**, nunca IDs de registros reais.
- O gerador resolve IDs, responsável, clínica e e-mail; recusa escopos/colunas extras, datas futuras exceto agenda scheduled, cargas fora de ±15% salvo `allow_dose_exception:true`, check-in duplicado e evolução sem atendimento completed correspondente.
- Registros podem abranger todos os dias desde D0 até hoje, sem restrição a três janelas. Frequência, check-ins, reavaliações e trajetória clínica são montados na especificação de cada caso, revisados antes da chamada. Mantêm-se limites de volume, referências, datas futuras, unicidade e dose; não preencher registros ausentes com valores clínicos inventados.
- Resultado: `{patient_id,records,skipped}`. Repetir o mesmo e-mail na mesma clínica mantém ID do cadastro e substitui filhos **em uma transação**; qualquer erro reverte toda a substituição. Colisão com paciente real/nome existente bloqueia.

## Limpeza
Clínica → Equipe & Config → Configurações da Clínica → Apagar todos os pacientes simulados. Prévia da quantidade + digitar nome da clínica. Mudança da quantidade exige nova confirmação. Falha conserva todos os registros.

`demo_patient_records` é apenas índice técnico de IDs para rastrear filhos (não tabela clínica); triggers acompanham novos registros ligados ao paciente/avaliação/plano/HEP/horário. Antes da limpeza, dependências externas não rastreadas bloqueiam a operação. Fotos/arquivos e vínculos especializados bloqueiam, sem tocar no armazenamento. Avisos de avaliação são suprimidos somente dentro da transação de seed; avaliações normais continuam notificando.

## Validação desta entrega
- Criação real de paciente técnico com 17 filhos; repetição manteve ID e não duplicou.
- Lista, Agenda e prévia administrativa conferidas; cancelar, nome errado, confirmar, excluir e recarregar conferidos em 1280×1800 e 440×667.
- Paciente técnico removido; quatro cadastros anteriores mantiveram a mesma assinatura de conteúdo antes/depois da limpeza.
- Testes incluem rollback, permissões, dados reais, referência inválida, check-in único, datas, carga, bloqueio especializado e coluna calculada.
- Não verificados: todos os gráficos individualmente, PDF comparativo, fluxo público HEP/check-in/diário, todos os idiomas na tela, dispositivos físicos e publicação. Casos futuros exigem validação clínica e do percurso correspondente.
