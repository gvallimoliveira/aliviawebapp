# Roadmap

## TROM de ombro no prontuário, laudo e IA
- [x] Regra única calculada das rotações da tabela de mobilidade (importadas ou digitadas); nada guardado à parte.
- [x] Tabela de mobilidade (avaliação manual, prontuário, resumo), laudo profissional com reaferição, relatório de evolução/autoavaliação, relatório livre.
- [x] Hipótese, diferencial, impressão clínica e resumo de evolução recebem o TROM calculado; versões de cache avançadas.
- [ ] Curva própria do TROM em "Evolução por movimento" e meta terapêutica sugerida (não pedido; oferecer).

## Inclinômetro: rotações complementares e TROM de ombro
- [x] Oferta da complementar ao escolher RI/RE; preserva teste/lado e medidas individuais.
- [x] TROM dos dois lados com quatro medidas completas e métodos compatíveis; faixas ≤5°/≤10° conforme Guilherme, sem diagnóstico.
- [x] 46 testes das regras/UI; navegador 440/1280 px com quatro capturas simuladas, sequência por braço, TROM, medidas individuais, aceitação/recusa e recarga; compilação sem erros.
- [ ] Sensor e posicionamento em iPhone físico não exercitados; publicação depende de autorização.

## Cinco metas e relatório fiel ao modelo da parceira (22/12/2026)
- [x] Limite de cinco metas; metas preenchidas têm prioridade sobre a lista genérica da impressão, sem apagar o histórico.
- [x] 39 testes relacionados; tela real de metas isolada em 440/1280 px (cinco, sexta bloqueada, remover e preencher); PDF fictício com cinco metas e sem plano (3 páginas), lista genérica omitida/restaurada, páginas inspecionadas.
- [x] Guilherme aprovou o nível visual da amostra v1 (22/12); refino fino só se pedir.
- [x] Fase 4: importação das medidas da avaliação Aliv.iA para a ficha, com data de origem, sem trocar o digitado.
- [x] Fase 5: editor por blocos, redação opcional em terceira pessoa, prévia, PDF no layout do modelo e versões guardadas no prontuário.
- [x] 13 testes novos; fluxo no navegador em 440 e 1280 px com dados fictícios e gravação simulada (importar, editar, ocultar, bloqueio do diagnóstico, prévia, emissão); PDF de 3 páginas com as respostas fictícias da Marina inspecionado.
- [ ] Não exercitado: conta real do Guilherme com a Marina (gravação em banco, arquivos privados, assinatura dele), redação por IA de verdade, iPhone físico.
- [ ] Sem importação automática: Lawton (versão a confirmar com a parceira) e tabela de equilíbrio (protocolo diferente).
- [ ] Não publicado (a função de redação já está implantada, mas só responde ao dono da ficha com a IA ligada).

## Relatórios: Fase 3 de 5, impressão clínica com o cadastro e objetivos ligados aos achados (22/12/2026)
- [x] Impressão clínica: perfil do cadastro (idade exata, ocupação, escolaridade, estado civil, com quem mora, naturalidade), só o preenchido e sem identificação; novos campos 60+ (estado geral, ausculta, FR, cômodos, Katz, Lawton, MEEM com somas do sistema); idade na checagem de coerência.
- [x] Objetivos terapêuticos por regras fixas (sem IA), com caixas de seleção no Plano da avaliação manual; só os marcados vão ao relatório, com o valor lido do campo na emissão; limite de 3 mantido.
- [x] Aba Hoje do paciente: "O que estamos trabalhando", sem números. Ajuda pt/en/es e clínica.
- [x] Testes das regras; lista e aba Hoje no navegador em 440 e 1280 px (componentes reais, paciente fictícia); geração real da impressão com e sem cadastro (texto fictício); laudo fictício com e sem plano (3 páginas).
- [ ] Não exercitado: avaliação manual real de ponta a ponta até o PDF, prontuário real (Mary/Carlos), clínica, inglês/espanhol na tela, iPhone físico, conta real de paciente.
- [ ] Limites: metas só se editam abrindo a avaliação; autonomia traduzida no painel do paciente ainda não entrou. Objetivos genéricos ficam ocultos quando há meta preenchida no Plano (22/12).
- [x] Guilherme confirmou até 5 metas; regras fixas sem IA mantidas.
- [ ] Função da impressão clínica já implantada (vale no site publicado); telas só na prévia.

## Relatórios: Fase 2 de 5, coerência texto x dados e revisão de texto (21/12/2026)
- [x] Checagem por regras fixas (sem IA) da impressão clínica contra os campos: equilíbrio por posição, soma, "dentro da referência" sem tandem, TUG, sentar e levantar, preensão (valor e lado), tentativas, "não documentado" com dado existente.
- [x] Geração: texto divergente é refeito uma vez e não entra no cache enquanto divergir. Prontuário: trecho em vermelho, aviso compacto com o valor registrado, também no editor; nada bloqueia.
- [x] Revisão de texto por clique abaixo da impressão clínica: proposta por campo, aprovação, texto digitado intacto, "Ver texto original", voltar atrás; relatório do profissional/clínica usa o texto revisado.
- [x] Ajuda pt/en/es e clínica. 15 testes novos; textos reais da Mary (erro acusado) e do Carlos (nenhum alarme); componente real no navegador em 440 e 1280 px com gravação simulada; função de revisão e geração da impressão chamadas de verdade com texto fictício; PDF fictício com e sem revisão.
- [ ] Não exercitado: prontuário real (Mary/Carlos) na tela, clínica e secretaria, inglês/espanhol na tela, iPhone físico; salvar uma revisão num prontuário real.
- [ ] Limites: checagem não cobre ADM, questionários nem dinamometria fora da preensão; tela do paciente mostra o texto digitado, não o revisado; revisão não é automática.
- [ ] Funções da impressão clínica e da revisão já implantadas (valem no site publicado); telas só na prévia.

## Relatório da parceira e melhorias dos relatórios: Fase 1 de 5 (21/12/2026)
- [x] Cadastro: escolaridade (anos), estado civil, naturalidade e com quem mora, opcionais.
- [x] 60+: FR e SpO2 junto da PA; leitura da PA sem rótulo; estado geral por cards com (i) e frase automática; ausculta; ambiente por cômodo; Katz, Lawton e MEEM por domínio com soma e leitura; cortes na tabela de referência.
- [x] Laudo imprime só o que foi registrado; paciente vê sinais vitais e descrição da casa, sem vocabulário de exame nem escores.
- [x] Ajuda pt/en/es e clínica; testes das regras; componente real no navegador em 440 e 1280 px; laudo fictício da Marina Duarte com e sem os campos.
- [ ] Não exercitado: avaliação manual real salva de ponta a ponta, cadastro salvo na conta real, clínica, inglês/espanhol na tela, iPhone físico.
- [x] Lawton padrão confirmado pelo Guilherme: 7 itens, 7 a 21 pontos (versão brasileira).
- [ ] Decisão do Guilherme: leitura do Katz por faixa (provisória: 6 independente, 3 a 5 parcial, 0 a 2 importante).
- [x] Fase 2 (21/12): ver bloco abaixo.
- [x] Fase 3 (22/12): ver bloco acima.
- [ ] Fase 4: ficha da parceira ligada à avaliação Aliv.iA escolhida, com datas de origem (checkpoint: gravação da Marina).
- [ ] Fase 5: editor, PDF fiel ao modelo, versões no prontuário (checkpoint: PDF lado a lado).
- [ ] Com a parceira (Guilherme): versão do Lawton e aceite do PDF assinado.
- [ ] Não publicado.

## Agenda no celular: um dia por tela (21/12/2026)
- [x] Celular: 1 dia na grade, faixa da semana com marcação de dias com atendimento, cabeçalho com mês/Hoje/menu/Novo, filtros em gaveta, Grade/Lista, cartão com horário completo e nome inteiro, compromisso hachurado, ícone de série, linha da hora atual.
- [x] Reagendar: segurar e arrastar para outro horário ou soltar sobre outro dia da faixa; deslizar em área livre troca o dia.
- [x] Tablet e computador sem mudança (semana). Ajuda pt/en/es e clínica.
- [x] 6 testes novos + testes da Agenda; demonstração no navegador em 440 px (grade, troca de dia, filtro, lista, recarga, menu, toque no cartão, arrastar para outro dia, deslizar) e 1280 px.
- [ ] Não exercitado: conta real (PRO e clínica/secretaria), iPhone físico, inglês/espanhol na tela, importação pelo menu (oculta na demonstração).
- [ ] Sem contador "sessão X de Y": depende de pacotes no financeiro, que não existem.
- [ ] Não publicado.

## Minha Conta por perfil (21/12/2026)
- [x] Paciente não recebe assinatura digital, identificação de emissor nem módulos acadêmicos; conta, segurança, notificações, assinatura/plano e privacidade preservados.
- [x] Acadêmicos sem CREFITO e equipe de clínica sem PRO pessoal continuam reconhecidos; identificação ainda desconhecida não exibe ferramentas profissionais.
- [x] 9 testes passaram; página real com respostas simuladas em 440/1280 px para paciente, PRO, acadêmico e equipe, incluindo recarga e ausência de rolagem horizontal; build OK. Outros usos dos módulos conferidos por leitura.
- [ ] Conta real do Carlos e iPhone físico não exercitados; não publicado.

## Painel: prevenção sem transformar área de atenção em queixa (21/12/2026)
- [x] Títulos preventivos destacam acompanhamento funcional; síntese 60+ compartilhada com o laudo e área de atenção secundária. Chaves e histórico preservados; casos com dor inalterados.
- [x] Ajuda do paciente e clínica em pt/en/es.
- [x] 22 testes passaram; cartões e seletor reais no navegador em 440 e 1280 px com cenários simulados de Carlos sem dor e Mary com dor; abertura e ausência de rolagem horizontal conferidas.
- [ ] Conta real do paciente e iPhone físico não exercitados; não publicado.

## Aba Hoje do paciente perto do PDF e dor por região no laudo (17/12/2026)
- [x] Hoje: fase do tratamento + resumo da última avaliação liberada (60+ e demais), atalho para avaliação/relatório, aviso quando não há exercícios; ajuda pt/en/es e clínica.
- [x] Laudo: notas de dor por região da avaliação manual ao lado da escala, na página do mapa; nota geral em branco usa a maior regional; avaliação manual passa a gravar essa nota geral.
- [x] 7 testes novos; laudo da Mary regerado com os dados reais (somente leitura); aba Hoje em 440 e 1280 px com respostas simuladas na conta pessoal do Guilherme.
- [ ] Conta real de paciente (Mary/Carlos não têm conta) e clínica não exercitadas; inglês/espanhol na tela não conferidos.
- [ ] Decisão do Guilherme: frase de síntese ("Rastreio de quedas positivo") na aba Hoje (em uso: igual ao laudo).
- [ ] Fora desta entrega: próximo agendamento na aba Hoje; laudo da Mary segue com 4 páginas (plano e assinatura na última).
- [ ] Não publicado (a função da impressão clínica foi implantada: passa a ler as notas por região da avaliação manual em novas gerações).

## Link pessoal dentro do prontuário (17/12/2026)
- [x] Atalho no menu Outras ações, Padrão e 60+, com as mesmas permissões da lista; ajuda pt/en/es e clínica.
- [x] 23 testes passaram (7 novos); clínica no navegador em 1280 e 440 px, Padrão/60+ com cópia e gravação de token simuladas, sem alterações em cadastros reais. Compilação OK.
- [ ] Conta PRO real e secretaria não exercitadas no navegador (sessão disponível sem PRO ativo); regras do atalho testadas.
- [ ] Publicação e envio no WhatsApp/iPhone físico não exercitados.

## Painel do paciente 60+ igual ao prontuário e ao PDF (16/12/2026)
- [x] Resumo da avaliação (paciente, família e aba Resumo do profissional) com o bloco 60+ lido das mesmas funções do laudo: indicadores, medidas da consulta, síntese por domínio sem domínios vazios; dinamometria; avaliação clínica e plano para o paciente.
- [x] PDF baixado pelo paciente em avaliação liberada de profissional autônomo usa o emissor (nome e conselho) e o formato profissional; sem assinatura digital (decisão provisória, a confirmar com o Guilherme).
- [x] Testes: 2 de acesso ao emissor (banco de teste), 5 de tela/emissor. Navegador como profissional (conta gvallimoliveira), avaliação real do Carlos em 1280 e 440 px, somente leitura; PDF baixado e números comparados com a tela.
- [ ] Carlos ainda não tem conta: a avaliação está liberada e a liberação do cadastro vale até 22/12/2026; a tela e o PDF como paciente não foram exercitados com uma conta de paciente real.
- [ ] Avaliações de clínica: o PDF baixado pelo paciente continua no formato anterior (sem emissor). Decisão do Guilherme.
- [ ] Decisão do Guilherme: manter ou trocar "Rastreio de quedas positivo" na tela do paciente (hoje igual ao PDF); cadastro do Carlos com nascimento 04/03/1938 e avaliação com 03/03/1938.
- [ ] Não publicar sem o OK do Guilherme (a leitura nova do banco já está ativa, pois uma instância atende prévia e site publicado; ela só responde a quem já pode abrir a avaliação).

## Padrões do laudo para o sistema todo (16/12/2026)
- [x] Mobilidade em graus (sem percentual) no laudo, no relatório de evolução e nos textos de IA; percentual mantido na força; telas e inclinômetro inalterados (resposta do Guilherme: "Laudo e IA").
- [x] Termo e rodapé aprovados no relatório de evolução emitido por profissional; sem emissor, aviso de IA mantido (agora também em espanhol).
- [x] Força lida do mesmo jeito em hipótese, diferenciais, plano de tratamento, evolução e impressão; valor único nunca vira número de tentativas.
- [x] Plano opcional sugere os testes medidos na avaliação; ajuda pt/en/es e da clínica.
- [x] Testes das regras; laudos fictícios comuns (3 cenários) e relatório de evolução fictício conferidos.
- [ ] Funções de IA alteradas não implantadas (a mesma instância atende o site publicado): aguardam OK de publicação. Nenhuma geração real de IA exercitada.
- [ ] Não exercitado: campo de plano na avaliação manual real (só teste de tela), salvamento real, inglês/espanhol na tela.
- [x] Relatório de evolução com emissor: título "Resumo narrativo", sem "(IA)" (pedido do Guilherme); sem emissor o rótulo continua.

## Revisão do laudo 60+ (16/12/2026)
- [x] Equilíbrio por posição, preensão por mão e tentativas, domínios vazios ocultos, PA ortostática, lista de medicamentos e idade.
- [x] Página 1 com síntese funcional e indicadores 60+; plano opcional do profissional; termo e fechamento compacto. Amostra fictícia em 3 páginas.
- [x] Impressão: bloco 60+ compartilhando referências, SARC-F e preensão; sem inferir tentativas, diagnóstico de sarcopenia ou gravidade de testes sem protocolo. Verificado por testes do contexto, sem nova chamada de IA nem regravação do Carlos.
- [x] 127 testes relacionados passaram; laudos fictícios pt/en/es gerados no navegador, conteúdo e páginas conferidos; plano em 1280 e 440 px; ajuda atualizada.
- [x] Conferência de origem com Guilherme: esquerda 17,0 kgf; direita 16,6 e 19,4 kgf (média 18,0, melhor 19,4); flexibilidade por ângulo poplíteo. Confirmações usadas na análise, sem regravar automaticamente o Carlos.
- [x] Suíte completa: 2086 testes passaram; 2 falhas antigas do Studio (texto avaliação/autoavaliação), sem relação com o laudo; 12 testes de integração pulados.
- [ ] Aguardar OK para publicação e implantação da função de impressão (uma instância atende o site publicado; não implantar antes). Geração real de IA e salvamento real do plano ainda não exercitados; textos antigos precisam edição ou geração explícita, nunca automática.

## 60+: pressão no início da avaliação manual (15/12/2026)
- [x] Sinais vitais em repouso e PA deitado e em pé na etapa Anamnese; testes de mobilidade seguem na etapa Testes funcionais, com uma linha do que foi anotado no início; ajuda pt/en/es e da clínica.
- [x] 4 testes novos (regra de abertura e as duas partes na tela); prévia em 1280 e 440 px na Clínica GV Fisio com idade simulada, sem gravações.
- [ ] Não exercitado: continuação de um link 60+ real com tontura/queda (só teste de tela), conta PRO autônoma, salvamento real, inglês e espanhol.
- [ ] Não publicar sem o OK do Guilherme.

## Clareza do link e menu superior (14/12/2026)
- [x] Pré-avaliação em uma linha com endereço real abreviado; seletor compacto sem mudar destinos; referências 60+ no (i). Remover segundo PRO da saudação; plano, instalação e perfil no menu superior; ajuda pt/en/es.
- [x] Clínica GV Fisio em 1280, 440 e 390 px: Padrão/60+ em uma linha, endereço visível e sem rolagem horizontal; nenhuma segunda tag na saudação; situação do plano no menu e diálogo de instalação aberto. Copiar e mensagem de WhatsApp conferidos com área de transferência/abertura externa simuladas, sem gravações. 12 testes existentes passaram.
- [ ] Não exercitado: editar perfil na conta PRO autônoma, conta de secretária, inglês/espanhol e envio efetivo no WhatsApp.
- [ ] Não publicar sem o OK do Guilherme.

## Tela de Pacientes reorganizada (14/12/2026, 13h57)
- [x] Lista no centro; coluna lateral no computador (Para revisar, Ferramentas, Leitura da semana); link de avaliação em uma linha junto ao título; plano e atalhos no selo ao lado do nome; faixa amarela trocada por filtro "Pendentes" e etiqueta "Revisar"; leitura dispensada por artigo; Ferramentas no menu ☰; ajuda pt/en/es e da clínica.
- [x] "Sim" em pergunta de segurança: sinal de atenção e marcar como revisada só depois de abrir. 7 testes novos.
- [x] Prévia: PRO (conta gvallimoliveira) em 440, 768, 1280 e 1440 px: 2 pacientes na primeira tela em 440 × 667 e 6 em 1280 × 800; filtro Pendentes, etiqueta Revisar e marcar como revisada (gravação simulada), menu do plano. Clínica (dono, Clínica GV Fisio) nas 4 larguras: menu, link 60+, "sem profissional", dispensar leitura com recarga, prontuário em largura total.
- [ ] Não exercitado: conta de secretária e fisioterapeuta de equipe; copiar e WhatsApp (criam endereço curto real); item com "Sim" de segurança na fila real (só nos testes); inglês e espanhol na tela; modo escuro.
- [ ] Clínica (dono/secretaria) no celular não atinge os 2 pacientes na primeira tela na clínica de teste (aviso de teste gratuito e filtro por profissional acima da lista).
- [ ] Dono/admin e secretaria continuam sem fila "Para revisar" (já não tinham a faixa); avaliações encerradas pelas perguntas de segurança do 60+ não entram na fila (situação diferente de "concluída"). Decisão do Guilherme.
- [ ] Não publicado.

## Zero Assunção nas escalas — P2 (14/12/2026, 11h19)
- [x] Autoavaliação e links: escala de dor abre vazia, botão "Sem dor" (0), por região exige nota de cada queixa; reavaliação que não pergunta a dor grava em branco, não 5.
- [x] Check-in (acompanhado e pessoal): só a escala arrastada é enviada; as outras ficam em branco ("—"). Dor da região tratada segue obrigatória.
- [x] Esforço percebido da sessão e esforço alvo da dose planejada (microciclo, card de dose e link do treinador) começam sem valor e são exigidos antes de salvar.
- [x] 9 testes novos (7 de regra, 2 de tela) e 17 no conjunto do check-in; etapa de dor conferida na prévia em 440 px (vazia, "Sem dor", por região), sem gravar.
- [ ] Não exercitado na prévia: arrastar as escalas reais do check-in (só teste de tela com escala simulada), diálogos de dose planejada do profissional, envio real de uma autoavaliação até o resultado, inglês e espanhol.
- [ ] Registros antigos com 5 não foram reescritos (não dá para distinguir escolha real de padrão).
- [ ] Próximos, na ordem combinada: P4 (linguagem das telas do paciente); P1 e P3 só após cerca de 2 semanas de uso real do 60+.

## Módulo 60+ — mobilidade e prevenção de quedas (14/12/2026)
- [x] Etapa 1: seletor "Padrão | 60+ Mobilidade" no card do link (PRO, clínica e secretaria), link 60+ com quem responde, autorização do familiar, perguntas de segurança (8 + 4), dor, quedas, força, remédios, autonomia, sentidos e resumo; tabela de referência editável por clínica ou autônomo; ajuda pt/en/es e da clínica.
- [x] 24 testes das regras; percurso no celular (440 px) como filha da Marina até o envio e conferência do registro gravado; pergunta de segurança positiva encerrando o link (gravações simuladas); link padrão inalterado; painel em 1280 e 440 px (copiar, referências salvar/recarregar/restaurar).
- [x] Pendências da Etapa 1 conferidas (14/12): WhatsApp do 60+ com a mensagem aprovada e o link 60+; card da clínica (o mesmo que a secretaria vê) e aba Clínica → Link com o seletor; link público da clínica abrindo a variante 60+ em 440 px.
- [x] Etapa 2: resposta do link 60+ como "pré-avaliação pendente" (nunca a Atual), aviso "Continuar em consulta", modal de continuação com quem respondeu, card-resumo fixo no topo (60+ e link padrão), "Sim" das 8 perguntas de segurança como sinal de atenção, Parte B na etapa de testes funcionais (sinais vitais, PA deitado/em pé, TUG, sentar e levantar, equilíbrio em 4 etapas, panturrilha, ambiente, vulnerabilidades, opcionais) com sinais de atenção pelas referências.
- [x] 17 testes novos (41 no módulo); percurso com a Marina (filha) em 1280 e 440 px, salvamento real conferido no banco e no prontuário; card do link padrão conferido sem gravar; avaliação de teste da Marina apagada.
- [x] Etapa 3 (14/12): painel "Funcionalidade e quedas" acima dos blocos de dor, síntese por domínio, etiqueta 60+ (lista e prontuário), seção do laudo, antes e depois no relatório de evolução, valor anterior e SARC-F em consulta na reavaliação, menu padrão/60+ no link personalizado e convite 60+ ao final do link padrão e da reavaliação por link; ajuda pt/en/es e da clínica.
- [x] 20 testes novos (61 no módulo); com a Marina: painel só com o relato, depois de complementar em consulta e depois de uma reavaliação (1280 e 440 px), link personalizado 60+ (gravação do token simulada), convite ao final do link de reavaliação respondido como familiar até o envio e com "Sim" numa pergunta de segurança (440 px, hipótese simulada); laudo e relatório de evolução de amostra conferidos; todos os dados de teste apagados.
- [ ] Não exercitado na Etapa 3: convite no link padrão puro (só pelo link de reavaliação, mesmo trecho de código) e no link da clínica; conta de secretária; preensão lida da dinamometria na tela (só nos testes de regra e no laudo de amostra); relatório de evolução baixado pelo prontuário real (amostra gerada à parte); inglês e espanhol na tela.
- [x] Ajustes da Etapa 3 (14/12, 09h33): escala de dor da avaliação manual começa vazia com "Sem dor" (geral e por região); "Última avaliação" não conta a pré-avaliação 60+ pendente; "não avaliado" mantido e, na reavaliação, último relato do link com a data (painel, detalhes e laudo). 11 testes novos; conferido na prévia em 1280 e 440 px com dados simulados, sem gravar.
- [ ] Não exercitado nos ajustes: salvar de verdade uma avaliação com a escala vazia e conferir gráficos/laudo; laudo real de uma reavaliação com o último relato (só a regra testada); inglês e espanhol na tela.
- [ ] Marina sem botão de link personalizado: o cadastro dela no perfil autônomo está marcado como caso de estudo, e a lista não carrega cadastros assim. Decisão do Guilherme: desmarcar ou manter.
- [ ] Dois testes antigos do Studio falham (texto "autoavaliação" x "avaliação"), sem relação com o módulo 60+.
- [ ] Guilherme: revisar o texto das 4 perguntas de segurança novas. Não publicar sem OK.


## Troca de serviço replicada na Agenda (12/12/2026)
- [x] Ao trocar o serviço de um card, a Agenda pergunta: só este, todos os próximos em aberto ou datas escolhidas; realizadas, faltas, cancelamentos e compromissos ficam intactos; "Voltar" não salva nada.
- [x] 6 testes da regra; percurso na Agenda de demonstração em 1280 e 440 px (pergunta, voltar, trocar em todos, outro card já como Pilates, sem pergunta quando o serviço não muda); ajuda pt/en/es e da clínica.
- [ ] Gravação em conta real (clínica e PRO autônomo) não exercitada: a demonstração não grava no servidor. Guilherme ou a clínica: trocar o serviço de um paciente com vários agendamentos e conferir.
- [ ] Paciente agendado ora com e-mail, ora sem: os cards sem e-mail não são reconhecidos como o mesmo paciente. Não publicado.

## Modelos privados de avaliação (12/12/2026)
- [x] Tabelas e regras de acesso só do dono; recurso liberado só para gvallimoliveira@gmail.com; ficha cadastrada como dado, fora do git.
- [x] Renderizador genérico (texto, número com unidade, data, escolha única, múltipla, sim/não com detalhe, escala, grade linhas × colunas com média, anexo, calculado), bloco no prontuário, PDF próprio e IA opcional por avaliação em painel separado.
- [x] Isolamento conferido com outra conta autenticada e sem login: nada listado, alterado ou criado; função de IA responde "não encontrado".
- [x] Percurso como dono no navegador (conta gvallimoliveira, aprovada por ele): abrir a amostra da Marina, editar, salvar sozinho, recarregar, IA desligada (sem botão e sem chamada; função responde "desligada"), IA ligada (1 chamada, sugestões no painel, campo de conclusão intacto), PDF baixado sem menção a IA, nova avaliação preenchida pelo cadastro e excluída; 440 px sem rolagem lateral. 8 testes da regra.
- [ ] A amostra da Marina ficou com a IA ligada e as sugestões salvas, para ele ver o painel. Logo do modelo, anexos e assinatura em imagem não exercitados.
- [ ] Guilherme: conferir a prévia e o PDF antes de publicar. Não publicado; a função de IA já existe no servidor, mas só responde ao dono com o interruptor ligado.
- [ ] Fora da fase 1: aproveitar dinamometria e inclinômetro dentro da ficha; tela para criar/editar modelos; etiqueta na lista de pacientes; página de Suporte (recurso de uma conta só).

## Cota da autoavaliação básica do administrador (11/12/2026)
- [x] Isentar somente administradores autenticados, mantendo reservas e cota dos pacientes; sem alterar questionários ou outros limites.
- [x] Dez testes passaram e a definição foi confirmada no Lovable Cloud; compilação sem erros.
- [ ] Conferir a terceira autoavaliação no navegador com a conta administradora; sem sessão autenticada disponível neste ambiente.

## Ambiente do HEP do Agente (11/12, 10h53)
- [x] Gerar HEP pergunta onde o paciente treina (IA decide, Casa, Academia, Pesos livres); a escolha chega ao servidor, entra no texto do programa e na mensagem do Agente.
- [x] Casa e pesos livres nunca recebem exercício de máquina, barra, Smith ou polia (filtro antes e depois da IA); 7 testes da regra; ajuda pt/en/es.
- [ ] Guilherme: gerar um HEP real em Academia e outro em Casa para o mesmo paciente e comparar; geração real e menu não exercitados (sem sessão no ambiente). Não publicado; a função já vale no app publicado.
- [ ] A biblioteca não tem campo de equipamento: o filtro lê o nome do exercício. Um campo próprio seria mais seguro para exercícios novos.

## Laudo do profissional/clínica reorganizado (10/12, 16h31)
- [x] Novo modelo: página 1 em sumário, anamnese na página 2, ADM em tabela única adaptativa, impressão clínica em texto corrido com seções, termo neutro e assinatura com CREFITO sempre junto do conteúdo; rodapé por emissor; cor #2B9681.
- [x] Impressão clínica passa a sair em seções, recebe o sexo do paciente e não cita a sigla do método (função publicada; vale para novas gerações).
- [x] Hipótese editada pelo profissional agora chega também aos PDFs baixados pelo painel PRO, secretaria, exportação em lote e avaliação manual.
- [x] 14 testes novos + 43 no conjunto de relatórios; 3 prévias da Marina Duarte geradas no navegador e conferidas página a página; 14 tamanhos de texto sem assinatura isolada.
- [ ] Guilherme: conferir os 3 PDFs antes de publicar. Não publicado.
- [ ] "Concordo" com a hipótese da IA não fica registrado hoje: o selo "Revisada" só aparece quando a hipótese foi editada.
- [ ] Não feito: página de Suporte; função da impressão não chamada com caso real (sem sessão no ambiente); PDF em conta real, com logo e assinatura reais, não exercitado.

## Aferições datadas de mobilidade e força (10/12, 13h37)
- [x] Cards de Mobilidade e Dinamometria: "Nova aferição" com data, lista de datas, edição e exclusão por data; a medida da avaliação não é reescrita.
- [x] "Evolução por movimento" junta avaliações e aferições, com variação da primeira para a última.
- [x] 11 testes da regra e do salvamento; cards conferidos na demonstração em 1280 e 440 px; Suporte pt/en/es e clínica atualizados.
- [x] 10/12, 13h55: reaferições no laudo da avaliação (abaixo da tabela do dia), nos gráficos e no texto do relatório de evolução e na impressão clínica (regenerada a pedido; prontuário avisa que há novos dados). 8 testes novos, 55 no conjunto; laudo pt/en/es e relatório de evolução gerados e lidos; função de impressão chamada com caso fictício.
- [x] Decisão: relatório de evolução segue exigindo 2 avaliações.
- [ ] Relatório avulso de dinamometria e trajetória pós-operatória ainda leem só a medida da avaliação.
- [ ] Guilherme: regenerar a impressão clínica do Lucas depois de salvar a aferição e baixar o laudo; percurso não exercitado em conta real.
- [ ] Salvamento em conta real (Lucas Kegele) não exercitado no navegador, para não gravar no banco de produção. Não publicado.

## Cartão específico no compartilhamento (10/12, 00h08)
- [x] Preparar o cartão antes de mostrar o compartilhamento do HEP, sem enviar o endereço genérico.
- [x] Usar cartões diretos também nos botões existentes de pré-avaliação, reavaliação e check-in, sem depender do leitor do WhatsApp ou de salvar um link curto.
- [x] Testes de cartões/envio/prazo e compilação aprovados; quatro cartões com leitor comum sem JavaScript, destinos completos e bloqueio externo conferidos em 1280 e 440 px. Botão de cópia do resumo do prontuário alinhado.
- [ ] Conferência final no WhatsApp real depende de publicação e envio pelo Guilherme; mensagens antigas não mudam.

## Programa de exercícios: falso erro, prazo e prévia no WhatsApp (pedido de 09/12, 22h34)
- [x] Falso "sem permissão" ao criar o programa: o aviso ao paciente agora informa só o programa; destinatário e texto são resolvidos no servidor e paciente sem conta deixa de ser erro.
- [x] Estender prazo (90 dias a partir de hoje) na lista de programas do prontuário, inclusive expirados; renova também os links curtos já enviados. 3 testes da regra.
- [x] Prévia com imagem no WhatsApp: tags gerais antes dos scripts; mesma arte da marca com título próprio para programa, pré-avaliação, reavaliação e check-in; links curtos direcionam só o crawler ao cartão estático e pessoas ao fluxo original.
- [x] 31 testes aprovados; quatro cartões e bloqueio de destino externo conferidos no navegador; links reais antigos de programa, pré-avaliação e reavaliação testados no redirecionador implantado.
- [ ] Publicar e confirmar com Guilherme os cartões dentro de uma conversa real do WhatsApp; check-in ainda sem link curto real para teste externo. Não publicado.
- [ ] Guilherme: conferir na tela do prontuário o botão "Estender" e criar um programa novo para confirmar que o aviso de erro sumiu. Não publicado.

## KEPT — déficit de extensão de joelho (pedido de 09/12, 00h15)
- [x] Substituir a extensão comum para novas medições por “Déficit de extensão de joelho (KEPT)”, preservando registros antigos.
- [x] Ler o celular deitado contra a horizontal, congelar uma única vez e não atribuir E/D nem calcular percentual.
- [x] Levar a medida única à avaliação manual, prontuário e PDF sem inventar lado; ajuda pt/en/es e testes do percurso.
- [x] Conferido em celular/computador com sensor simulado, recarga, ajuda, mobilidade e PDF; 138 testes aprovados e compilação limpa. Não publicado.
- [ ] Guilherme: conferir protocolo e precisão com régua e aparelho físico; formulários clínicos completos não abertos no navegador nesta entrega.

## Inclinômetro limpo (pedido de 08/12, 22h30)
- [x] Aviso "Sem leitura válida do sensor" só depois de tocar em Ativar sem leitura; ao abrir, só o botão.
- [x] Só Lunge, RI de quadril (inclinação, celular em pé) e rotação cervical (rotação) ajustam o tipo de medida; os demais testes não mudam nada. Nas janelas da avaliação e do prontuário, só linha com "rotação cervical" abre em Rotação.
- [x] Tipo de medida, borda, plano e mostrador no painel Ajustes (engrenagem); seletor "Teste" por extenso no lugar dos chips; explicações no (i), reescrito curto. Ajuda pt/en/es atualizada.
- [x] Conferido em 440 e 1280 px na página gratuita; janelas clínicas por testes de integração.
- [x] Trocar de teste reseta o modo de medição (padrão ou ajuste dos três testes); a passagem automática após Congelar mantém o ajuste manual.
- [ ] Guilherme: conferir no iPhone físico. Não publicado.

## Landing PRO — oito blocos aprovados (08/12, 20h03)
- [x] Textos pt/en/es, oito blocos, prova entre consultas, STEPS técnico/leigo e mensal R$ 97 / anual R$ 804 com capacidade de IA em janela.
- [x] Nota PEDro removida das landings e ajudas públicas; ferramenta interna preservada. Snapshot PRO e FAQ sincronizados.
- [x] Navegador 1280/440: oito blocos, preços, IA, demonstração, FAQ/JSON-LD e ausência de rolagem lateral. EN/ES e páginas públicas conferidas; entrada do teste preserva mensal/trial sem cobrança. 17 testes aprovados; sem entrega de prints por bloco.
- [x] Ajustes finais de 09/12: H1 exclusivo, "boa parte da consulta", teste com cartão, texto de prevenção e rótulo 08 do FAQ; HTML estático sincronizado, prévia conferida em 440/1280 px, 20 testes aprovados e publicação solicitada.

## Liberação ao concluir avaliação/reavaliação (pedido de 08/12, 18h35)
- [x] Confirmação depois de salvar avaliações novas e pré-avaliações concluídas; “Agora não” mantém privada e “Liberar resumo” afeta somente o ID salvo. Edição de concluída não repete o aviso; falha mantém privada e permite tentar de novo.
- [x] Mesma RPC e sincronia dos controles existentes; encadeamento com questionários pendentes preservado. Ajuda pt/en/es e suporte da clínica atualizados.
- [x] Navegador: no computador, POST 201 antes da pergunta e “Agora não” sem chamada de liberação; no celular 440 px, liberação RPC 200, resumo reaberto como visível e sem rolagem lateral. Banco: primeira avaliação privada e segunda liberada, com autor correto.
- [ ] Visão do paciente não exercitada: a conta técnica ficou na confirmação de e-mail obrigatória; não contornamos a regra. Edição de concluída e cadeia com questionários pendentes cobertas apenas em código/testes unitários, não no navegador.

## Liberação da avaliação: atalho na hipótese e antigas liberadas (pedido de 08/12, 17h30)
- [x] Atalho "Liberar ao paciente" no cartão da hipótese do prontuário, em sincronia com o controle do resumo; exercitado no navegador (liberar, recarregar, recolher) em 1280 e 440 px.
- [x] 146 avaliações de profissional/clínica já existentes religadas; novas seguem nascendo desligadas. Exceção: a 3ª avaliação da Marina de demonstração continua oculta.
- [x] Ajuda pt/en/es, memória e testes da regra.
- [ ] Não exercitado: atalho em conta de clínica e telas EN/ES.

## STEPS de 6 degraus alinhado ao macrociclo (decisão de 08/12)
- [x] Banco: degrau no plano, histórico com autor, só quem atende muda (secretária não), indicador de degrau parado e previsão de alta pelo degrau.
- [x] Migração: 15 planos (degrau 1: 1, degrau 2: 1, degrau 4: 7, degrau 5: 3, degrau 6: 2, Acompanhamento e prevenção: 1); 14 com o aviso "revise"; 2 planos com fase de nome próprio e 4 sem fase marcada ficaram sem degrau.
- [x] Painel do paciente: "Fase do seu tratamento · n/6", nome de leigo, frase, quem definiu e quando, barra de 6 e aviso de ordem; sem prazo. Conferido como Marina (4/6) e Carla em 1280 e 440 px.
- [x] Prontuário: seletor "Degrau do STEPS" com confirmação, histórico e aviso "migrado, revise"; exercitado no navegador (voltar, recarregar, avançar, histórico). Macrociclo só sugere o degrau.
- [x] Insight de degrau parado, resumo do prontuário e ajuda pt/en/es.
- [x] "Abrir programa completo" / "Ver demonstração" só onde há link; frase "o tratamento está funcionando" removida.
- [ ] Guilherme: conferir os prints e publicar.
- [ ] Não exercitado no navegador: sugestão do degrau ao marcar fase no macrociclo, insight de degraus, aviso "revisar" no selo, clínica (terapeuta/secretária) e telas EN/ES. Regras cobertas por testes.
- [ ] Adiado pelo Guilherme: degrau do STEPS nos relatórios em PDF (hoje nenhum PDF mostra a fase).
- [ ] Decisão pendente: a "Diretriz da semana" segue lendo o tempo na fase do macrociclo (referência de semanas e critério de saída só existem lá).

## Ajustes do Claude antes de publicar (08/12)
- [x] "Liberar ao paciente" por avaliação, desligado por padrão (antigas não liberadas); só quem atende libera; paciente lê "Hipótese clínica do seu fisioterapeuta" com a nota de não diagnóstico (pt/en/es).
- [x] Check-in só aparece em Hoje com o controle de carga ativado.
- [x] Contas de demonstração: Paula Mendes, Marina Duarte e Carla Nunes nos aliases do Gmail do Guilherme; limpeza em scripts/cleanup-demo-paula-mendes.sql.
- [x] Bloco "Entre as consultas" em /profissionais, /clinica e /para-pacientes (pt/en/es), 1280 e 440 px sem rolagem lateral.
- [ ] Guilherme: publicar. A regra de liberação já vale no banco; o botão só chega aos profissionais com a publicação.
- [ ] Não exercitado: botão de liberação no navegador com conta profissional real (Paula não tem assinatura); telas EN/ES; painel das pacientes em 440 px.
- [x] Pendências do pedido original do Claude resolvidas na decisão dos 6 degraus (acima).

## Fase STEPS visível ao paciente e card de condições
- [x] Card "Minhas condições": região pela área de atenção ou ADM quando não há dor; "Acompanhamento preventivo" / "Sem nota de dor registrada" no lugar do traço (pt/en/es).
- [x] Selo STEPS no topo do prontuário: marca a fase sem ativar o controle de carga, no mesmo plano do macrociclo; reabre após alta; sugestão apenas destacada.
- [x] Paciente vinculado vê a fase marcada em Minha Evolução (leitura protegida pelo vínculo confirmado). Ajuda pt/en/es.
- [x] Decidido pelo Guilherme: o paciente vê só a fase marcada pelo profissional; o sistema apenas sugere no prontuário.
- [ ] Não exercitado com conta real: selo no prontuário e cartão do paciente no navegador (sem senha das contas); conferir em 440 px após publicar.

## Landing do PRO e da clínica (pendente, aguardando prioridade)
- [x] Bloco "acompanhamento entre as consultas" nas três páginas.
- [x] Página PRO enxugada para oito blocos (decisão acima).
- [ ] Vídeo demonstrativo no topo aguarda o arquivo/link do Guilherme.

## Régua clínica da autoavaliação Premium
- [x] Quatro modelos fixos para semanas 1, 2, 4 e 6, em pt/en/es, com nome e região avaliada, sem IA ou conteúdo comercial; regra de parada e limites de progressão preservados.
- [x] Reutilizar os 23 agendamentos futuros e a rotina diária existente; remetente oficial, chave de idempotência por envio, descadastro sem nova tentativa, limite de envio sem marcar falha e falhas antigas sem reagendamento.
- [x] 76 testes aprovados; compilação Deno e build limpos; 12 prévias locais em pt/en/es sem caracteres corrompidos, overflow ou endereços antigos; capturas em 440/1280 conferidas. Suporte do paciente nos três idiomas e suporte da clínica verificados. Funções implantadas, acessos externos bloqueados e nenhum envio real disparado nos testes.
- [ ] Conferir o primeiro lote real elegível na rotina de 10/12/2026 às 09h (Brasília) e sua leitura no Gmail/Hotmail; domínio novo pede volume baixo e aquecimento nas primeiras 2–4 semanas. Publicação das telas de ajuda pendente.

## E-mails de autenticação Aliv.iA
- [x] Adaptar os seis modelos e assuntos para português com identidade Aliv.iA, preservando links e códigos.
- [x] Seis modelos renderizados e conferidos em 440/1280px, logotipo público, sem rolagem lateral; links/código preservados e verificação Deno aprovada. Modelos implantados.
- [ ] DNS verificado e envio/abertura reais Gmail/Hotmail; confirmação do paciente permanece desligada.

## Confirmação da conta do paciente (e-mail como padrão)
- [x] E-mail de confirmação automático para a conta pendente, com reenvio; links recebidos e "Confirmar conta" como reserva.
- [x] Quadro "Acesso do paciente pelo aplicativo" no cadastro (adicionar/editar): liberação por 7 dias antes de a conta existir, cancelável; ícone "i" no quadro e no aviso do paciente.
- [x] Chave liga/desliga em Admin → Pacientes; desligada, tudo como antes. Ajuda pt/en/es.
- [x] 16 testes das regras; aviso em 440 px, cadastro em 1280/440 e Admin conferidos com respostas simuladas (regra segue desligada).
- [ ] Guilherme: publicar, verificar domínio e testar Gmail/Hotmail antes de ligar a chave no Admin. Até lá o achado do pedido de agendamento segue aberto.
- [ ] Não exercitado: e-mail real chegando e toque no link (Gmail e Hotmail), limite de envios por hora do remetente padrão, liberação/confirmação reais gravadas, telas EN/ES.

## Seletores de dosagem no HEP manual
- [x] Séries 1–5, repetições 1–25 e isometria 5–60s (segundo a segundo), preservando doses antigas. Isometria usa o contrato existente de dosagem por tempo, alternativa às repetições.
- [x] Ajuda pt/en/es; 9 testes aprovados e compilação limpa. Edição real aberta na clínica, valores antigos preservados e seletores exercitados em 440/1280px, sem erros ou overflow.
- Limites: não salvo programa clínico de teste; salvamento/reabertura final, sessão PRO própria e publicação não exercitados.

## Prontidão em crise de dor
- [x] Aplicar modulação proporcional por dor da queixa, preservando respostas e autônomo sem prontidão.
- [x] 79 testes aprovados; crises 7/8/9/10 nos gráficos em 440/1280px e 7/15/30 dias, autônomo sem prontidão e EN/ES conferidos. Histórico salvo aberto e recarregado; sem alterar respostas. Ajuda compartilhada pt/en/es atualizada; compilação aprovada.
- [x] Notificações reutilizam o mesmo cálculo das telas; função de check-in implantada.
- Limites: crises verificadas com dados isolados, não com novos registros clínicos; notificação real e tela do prontuário não exercitadas. Publicação das telas e revisão clínica longitudinal pendentes.

## Plano trimestral do paciente — passo 3
- [x] Stripe: produto Premium Trimestral, R$ 197 a cada 3 meses; compra, verificação, acesso à IA e gestão de assinatura reconhecem o plano; mensal retirado de venda (sem assinantes).
- [x] Até 6 avaliações por período; check-in do avulso vale 12 semanas; assinante mantém check-in/histórico mesmo após usar as avaliações.
- [x] Telas de compra, painel, gaveta do histórico (botão de assinar), ajuda pt/en/es, páginas públicas e arquivos de buscadores atualizados.
- [ ] Compra real do trimestral com cartão de verdade: não feita (geraria cobrança). Publicação pendente.

## Histórico pessoal — passo 2
- [x] Convite ao trimestral na própria gaveta; tocar 15/30 dias mantém 7 dias no avulso e revela o limite; benefícios sob demanda, sem cobrança ou mudança de acesso.
- [x] 13 regressões aprovadas; gaveta avulso/assinatura em 440 e 1280 px com respostas fictícias: 15/30 bloqueados sem liberar dados, convite/benefícios, gráficos, fechar/reabrir e ausência de rolagem lateral/erros conferidos. Ajuda pt/en/es e compilação aprovadas.
- [ ] Conferência com histórico real de uma conta Premium avulsa sem vínculo: sessão disponível é vinculada; não foram criados registros clínicos para simular esse acesso.

## Orientação pessoal visível em Minha Saúde
- [x] Separar orientação do check-in recolhido: resposta de hoje coloca orientação primeiro; pendência coloca check-in primeiro e aviso neutro, sem orientação de ontem.
- [x] 27 regressões aprovadas; orientação, abrir/preencher/salvar/recarregar e ordem dos cartões conferidos em 440, 768 e 1280 px com respostas simuladas, sem gravações reais ou rolagem lateral. Ajuda pt/en/es atualizada. Compilação aprovada.
- [ ] Conferir em conta Premium sem vínculo com resposta real: a sessão disponível está vinculada e não representa esse fluxo; publicação não solicitada.

## Check-in em pares sem perder a leitura no celular
- [x] Mesmos pares nos dois formulários: dor/DOMS → sono/cansaço → estresse/recuperação; separadores discretos preservam os grupos empilhados no celular.
- [x] Duas colunas apenas em tablet/desktop com espaço útil suficiente; sem alterar notas, persistência ou regras clínicas.
- [x] 35 regressões aprovadas; ambos os formulários conferidos em 440, 768 e 1280 px sem rolagem lateral ou erros, com dados fictícios; interação e salvar/reler pessoal simulados, sem gravação real. Compilação aprovada. Publicação não solicitada.

## Primeira leitura do check-in e linguagem de condições
- [x] Dor 6 sem histórico recente: amarelo de manutenção, sem progressão; preservar redução/proteção prioritárias e não inventar subida da dor.
- [x] Subtítulo de Minhas condições: região/queixa em pt/en/es.
- [x] 22 regressões aprovadas e orientação amarela conferida em 440 px com primeira leitura fictícia de dor 6, sem salvar check-in; função de check-in implantada. Falta conferir resposta real salva e publicar as telas (não solicitado).

## Pacote pré-divulgação (ordem: 6, 4, 2, 3, 5, 1)
- [x] 6: frase fixa de autoavaliação sem exame presencial abaixo do responsável técnico no PDF (básico continua em 1 página).
- [x] 4: regra de parada fixa da plataforma no plano do paciente (tela e PDF), pt/en/es; vale para planos já gravados.
- [x] 2: vídeo do paciente: endereço direto curado > busca em português pelo nome, sem canal; nunca "physiotutors"; aviso fixo por fase. Fluxo PRO inalterado.
- [x] 3: endereço curto /v/<id> no link e no QR, com contagem de acessos; PDF de teste salvo em Arquivos. Só abre no domínio público depois de publicar.
- [x] 5: irritabilidade alta determinística (2 perguntas novas + dor noturna); validador veta impacto/salto/corrida/carga axial alta/fim de amplitude no curto prazo e regenera só o item (se a troca falhar, o item sai).
- [x] 1: prova real no domínio público com conta de teste nova e cupom 100% restrito a ela, em iPhone e Android simulados: (a) Básica até a hipótese; (b) sinal de alerta bloqueia na Básica e antes do pagamento; (c) compra zerada, dados da Básica aproveitados, questionários, testes, hipótese, plano gravado e painel recarregado; (d) falha forçada, aviso, geração pelo painel, recarga, sem sobrescrever; (e) 6 gerações simultâneas com 200. Achado corrigido e publicado: a tela antiga da avaliação sobrescrevia um plano já gravado.
- [ ] Não exercitado: aparelhos físicos (iPhone/Safari e Android/Chrome reais), leitura do QR em papel, regeneração de item rejeitado contra a IA real (nenhum item foi rejeitado nas gerações da prova), telas EN/ES. Veto de impacto/corrida/carga vale só para a fase 1; fases seguintes seguem condicionais.
- [ ] Sobras da prova em produção: conta de teste, 2 avaliações Premium completas, 1 Básica, 1 bloqueada por sinal de alerta e 3 compras não concluídas; cupom de teste preso à conta de teste (1 de 3 usos, expira em cerca de 2 dias; não consegui desativar daqui). Apagar só a pedido.

## Ajustes da autoavaliação (4 lotes)
- [x] Lote 1: sexo/idade logo após o motivo da avaliação em todos os fluxos (autoavaliação, link PRO, link clínica, preventivo); título "Sobre você".
- [x] Lote 2: plano Premium pago que ficou por gerar pode ser gerado depois: aviso no painel do paciente e cartão na avaliação; não sobrescreve plano existente; ajuda pt/en/es.
- [x] Lote 3: etapa de padrão da dor em uma tela (chips), mesmas chaves gravadas.
- [x] Lote 4: link de demonstração em vídeo por exercício no PDF (mesma regra da tela) e textos de venda dizendo "link para demonstração".
- [ ] Não exercitado: geração real pelo painel contra o servidor (conferida com respostas simuladas, sem gravação; nenhuma conta está hoje com plano pendente), links PRO/clínica na tela, EN/ES na tela. Dois testes do Studio (studio-subniche-content, "autoavaliação" x "avaliação") falham sem relação com este lote.

## Conservadorismo e individualização Premium
- [x] Política por irritabilidade/resposta e limite inicial conservador; acervo clínico com vínculo verificável exclusivo do Premium paciente, sem nova chamada de IA.
- [x] 25 regressões, compilação e geração autenticada sem gravação clínica: caso quadril com 2 exercícios e caso dorsiflexão com 3, esforço inicial 3–4, regressão e monitoramento exibidos; tela desktop/440 px sem overflow. Primeiras respostas longas do caso quadril foram rejeitadas por referências ausentes (truncamento); resposta compacta validada. Segurança semântica universal, percurso de compra e PDF não comprovados; histórico não regenerado.

## Testes de ombro na avaliação manual
- [x] Queixa no ombro (mapa de dor ou texto) mostra, sem IA, o cluster de Michener (Hawkins-Kennedy, Neer, arco doloroso, Jobe, rotação lateral resistida) com a regra de 3 ou mais positivos (LR+ 2,93 / LR− 0,34, Michener 2009) e o SSMP como teste de conduta. Testes de suspeita labral (compressão passiva, distração passiva, uppercut, Yergason) entram por sinal na história (estalido, tração, arremesso, instabilidade, bíceps) ou por um toque; sem regra de combinação e sem percentuais até fonte conferida. A IA recebe aviso para não repetir esses testes. Ajuda PRO/clínica pt/en/es atualizada. Modo sem dor não exibe.
- [ ] Percentuais de sensibilidade/especificidade dos testes labrais: aguardam decisão do usuário e conferência nos artigos originais.
- [ ] O'Brien e Biceps Load II fora do conjunto fixo (não estavam no material enviado); hoje só como complemento sugerido à IA.

## Inclinômetro Aliv.iA
- [x] Rotação guiada compartilhada nas três entradas: instrução genérica, zero consciente, visor sem ângulo bruto e pt/en/es. 52 testes aprovados; página gratuita em 440/1280 px: zero → captura de 40° → reset, sem rolagem lateral ou erros. Compilação limpa.
- [ ] Rotação guiada: conferir no iPhone físico; formulários completos da avaliação manual e do prontuário não exercitados no navegador nesta entrega (a mesma janela foi exercitada por testes de integração). Publicação não solicitada.
- [x] Seleção/inclusão e nomes dos testes acima das medidas, sem título repetido; proporção igual ao Livre e medidas visíveis com RI quadril/flexão, sensores simulados e recarga em 360/440/1280 px. 33 regressões aprovadas; iPhone físico e publicação não exercitados.
- [x] Seleção E/D: verde contínuo no toque, contorno ativo e rótulo reforçado; 37 regressões aprovadas. Preview 360/440/1280 px: toque/hover/clicar fora, captura simulada 30°/40°, troca automática e manual, recarga preservando ambas as medidas, sem rolagem lateral. Compilação limpa; iPhone físico e publicação não exercitados.
- [x] Levar medidas ao prontuário (conectado): "Enviar medidas ao prontuário" guarda só ângulos da forma de uso selecionada, ligados à conta, por 12 h no mesmo aparelho/navegador; a tabela de mobilidade editável (avaliação manual e prontuário) mostra "Puxar medidas do inclinômetro", com revisão, preenchimento sem substituir valores existentes e descarte. Nada é gravado antes de salvar; demonstração e tabela somente leitura não exibem nem consomem. Textos e ajuda pt/en/es. 10 testes novos (66 no conjunto) e percurso em 440 px e computador: envio vazio, envio, prontuário, preencher, recarregar sem gravação, reenviar e descartar. Não exercitado: avaliação manual aberta, salvar de fato, iPhone físico e atalho da tela de início (armazenamento separado do Safari). Outro aparelho fica fora por decisão.
- [x] Mensagens para conectados: ações sem cadeado orientam à medição na avaliação/prontuário e evolução no painel; janela explicita que medidas temporárias não são transferidas e mantém os acessos existentes. Textos pt/en/es; validação nesta entrega registrada no fechamento.
- [x] Rótulos clínicos rápidos por teste, nome completo no cartão, mão translúcida e assinatura Aliv.iA; seleção preserva medidas e modo do sensor, dados antigos continuam abrindo. Ajuda pt/en/es compartilhada atualizada. 26 testes e captura 38°/44° → diferença 6°/14% → recarga → outro teste conferidos em 390px e desktop, sem erros/overflow. Falta publicar e validar no aparelho físico.
- [x] Página pública abre em Comparar lados; Livre passa a ser a segunda aba e só fica selecionada se a pessoa escolher. Modo offline adiado a pedido. Falta conferir no iPhone real.
- [x] Comparar lados na página pública: alternância Livre/Comparar lados, até 4 testes, Congelar grava no lado destacado e a leitura continua para o outro lado, diferença em graus e porcentagem relativa ao lado maior; lados medidos de formas diferentes não são comparados. Modo Livre e janela da ADM preservados. Falta conferir no iPhone real; sem nome personalizado por teste e sem gravação em prontuário.
- [x] Correção isolada do ícone: HTML inicial de /inclinometro declara manifest e ícone Apple 180px sem depender de JavaScript, com identidade principal/Studio preservada; manifesto explicita imagens convencionais. Testes comparativos não implementados. Validação física e publicação pendentes.
- [x] Inclinação lateral com o celular em pé (lunge com a tela voltada para o avaliador): leitura pela borda nos dois planos, sem zero e a partir do zero; inclinação para frente/trás preservada. Falta conferir no iPhone real.
- [x] Congelar sem zero na Inclinação (ângulo em relação à vertical, 0–90°) e Zerar usando a última leitura estável antes do toque; rotação continua exigindo zero; contorno verde suave no visor quando estável; tabela temporária mostra a referência. 34 testes e navegador 440 px com sensor simulado aprovados. iPhone real pendente.
- [x] Sensor ao trocar de app: religa sozinho ao voltar (sem novo toque), mantém zero de inclinação e valor congelado, descarta o zero de rotação; aparelho que já entregou leitura tenta iniciar sem toque ao reabrir e cai no botão de ativar se o navegador recusar. 28 testes e navegador 440×667 com sensores e segundo plano simulados aprovados. Comportamento real do iPhone ao voltar e ao reabrir ainda não exercitado; publicação pendente.
- [x] Congelar: reproduzido bloqueio com oscilação de 3° após tara; captura agora exige leitura recente e tara estável, sem nova trava de estabilidade no toque. Tabela pública guarda as últimas 3 medidas em sessionStorage por aba (fallback em memória explícito), mantém na recarga e permite limpar, sem vínculo com paciente. 19 testes aprovados; navegador 440×667 e 1280×1800: captura com oscilação, valor mantido, continuidade, limite de 3, recarga, outra aba vazia, rotação 30°, analógico e limpeza conferidos, sem erros/overflow. Avaliação manual e prontuário reutilizam o mesmo motor; isolamento/inserção cobertos por regressões, sem novas gravações clínicas. Precisão e gesto em iPhone físico ainda não exercitados; publicação pendente.
- [x] Falha relatada no iPhone: leitura válida era ocultada até a tara. Prévia agora aparece identificada como sem zero; congelar/inserir continuam exigindo calibração estável. Permissão simulada reproduzida em teste; validação física ainda pendente.
- [x] Página pública /inclinometro sem login, atalho próprio sem cache, inclinação por borda longa/curta, rotação horizontal experimental, mostradores digital/analógico, tara e congelamento; CTAs usam o acesso PRO existente.
- [x] Tabela ADM compartilhada (avaliação manual/prontuário) abre janela sem navegar; confirmação para substituir valor, rejeição de campo alterado e proteção de rascunho no refocus. 15 testes aprovados e build OK. Navegador público desktop/440 px/paisagem com sensores simulados e prontuário autenticado: inserção 38° esquerda preserva direita 12 cm e movimento, sem salvar dados de teste. Avaliação manual completa e PDF ainda não exercitados; atalho físico e precisão dependem de aparelho real.
- [ ] Referências clínicas: aguardam material autorizado e validação por protocolo; sem valores inventados.
- [ ] Precisão e permissões em iPhone/Android físicos: dependem de ensaio com aparelho real.

## Permanência dos pacientes simulados
- [x] Servidor e tarefa diária já excluem clínicas de administradores da exclusão automática; permissão do gerador confirma que o proprietário designado é administrador. Paciente simulado segue salvo. Corrigido somente o aviso genérico nas duas situações do teste, com a mesma permissão de importação e sem alterar cobrança, acesso ou limpeza manual. 27 testes aprovados; sessão disponível no navegador pertence a outra clínica, portanto a clínica GV Fisio foi conferida em leitura no servidor, não pela sua sessão na tela.

## Histórico contínuo — Rafael Costa
- [x] Removida somente a restrição de três janelas; mantidos limites de volume, datas futuras, referências, dose, unicidade, pontuação e acesso exclusivo. Memória e contrato atualizados; 33 testes aprovados e build OK.
- [x] Gerador implantado; JSON original importado pelo botão com o administrador designado: um Rafael Costa, 390 filhos, nenhum skipped. Retorno/contagens persistidas, lista após recarga, prontuário, dor, força, ADM, evoluções e ACWR 1.04 conferidos em desktop/440 px, sem erros JS ou overflow. Caso solicitado mantido, sem limpeza ou repetição destrutiva.
- Limitações: o arquivo guarda os cinco IKDC em pending_questionnaires, não em assessments.test_results; por isso a seção de questionários das avaliações permanece vazia. Não alterados JSON/dados de origem. PDFs, todos os painéis e aparelho físico não exercitados; clínica exibiu aviso de exclusão após trial (05/12/2026), sem alterar assinatura ou retenção.

## Importar paciente simulado (JSON)
- [x] Botão em Configurações da Clínica, somente para a conta do administrador designado pela permissão existente; importa o contrato sem reescrita, mostra retorno/contagens reais paginadas/skipped ou erro integral em janela rolável. Gerador e limpeza preservados; ajuda compartilhada PRO/clínica pt/en/es atualizada.
- [x] 33 testes aprovados e build OK; conta designada → upload inválido → erro completo → upload real → contagem de 16 filhos/skipped → paciente na lista → recarga → repetição no celular com mesmo ID → limpeza conferidos. Caso temporário removido. Publicação e aparelho físico não exercitados.

## ACL-RSI — retorno ao esporte após LCA
- [x] Instrumento complementar opcional (12 itens 0–100, total = média), fora da disputa KOOS/IKDC/VISA-P/Kujala; oferecido só em contexto de LCA na avaliação manual (aplicar agora ou enviar no link) e como etapa opcional do link de reavaliação. Clínica vitrine aceita `acl_rsi` com conferência de respostas × total. Ajuda PRO/clínica pt/en/es e tabela de instrumentos atualizadas.
- [x] 77 testes aprovados, build OK, gerador da vitrine publicado. Tela do link do paciente conferida em 440 px e computador com respostas simuladas (sem gravação): 12 escalas, formulário incompleto recusado, envio com total 73/100.
- [ ] Não exercitado no app com dados reais: card na avaliação manual, janela de reavaliação, link de reavaliação completo e exibição no prontuário/PDF (a conta disponível para teste não é a do profissional). Itens em português redigidos a partir do original; conferir com a versão brasileira (Silva et al., 2018). Catálogo complementar só tem pt/en: em espanhol as perguntas aparecem em inglês.

## Base da clínica vitrine
- [x] Mapeamento e contrato em docs/clinic-showcase.md; sem casos comerciais nesta entrega. Diário de dor sem conta fictícia e instrumentos ausentes são pulados; escalas/colunas calculadas respeitam o app.
- [x] Marcador protegido e gerador administrativo idempotente/transacional, com registro técnico de IDs, sem dados pós-operatórios, novas tabelas clínicas ou alteração dos motores. Somente o administrador designado proprietário; seed não notifica equipe.
- [x] Limpeza com prévia, nome da clínica e bloqueio de dependências desconhecidas/especializadas. Criação real de paciente técnico/17 filhos → repetição com mesmo ID → lista/Agenda → cancelar/nome errado → excluir no celular → recarregar passaram; paciente técnico removido e quatro cadastros anteriores com mesma assinatura de conteúdo. 61 testes passaram, build OK. PDFs, todos os Insights, links públicos, idiomas na UI, aparelho físico e publicação não verificados; casos futuros exigem validação individual.

## Página compacta para a bio do Instagram
- [x] Página pública /links, sem menu/rodapé, com PRO e Clínica em destaque, Acadêmico e Paciente secundários, contatos oficiais e mensagem predefinida; links com UTMs e textos pt/en/es, preservando as landings atuais.

## Acesso à agenda por integrante da clínica
- [x] Dono/admin define em Clínica → Equipe o alcance de cada integrante clínico: só a própria, serviços que opera (múltiplos) ou clínica toda; regra aplicada no servidor, aviso na Agenda do integrante, ajuda da clínica atualizada.
- [ ] Pendente de decisão: o mesmo recorte para prontuários/lista de pacientes e para evoluções (hoje a equipe clínica lê as da clínica toda).

## Pesquisa de satisfação — resultados para o gestor
- [x] Resultados movidos para Insights → Equipe & Qualidade com NPS (promotores/neutros/detratores), nota por pergunta nas três dimensões, pontos de atenção, comparação por serviço, evolução mensal e respostas individuais com comentários completos; planilha e relatório com todas as perguntas.
- [x] Seleção de integrante clínico ativo da equipe no link, excluindo secretaria/administração; vínculo validado na clínica sem PRO pessoal, nome do avaliado e filtro em resultados/planilha/relatório. Respostas antigas preservadas sem atribuição inventada.
- [x] 27 testes aprovados, incluindo papéis reais no servidor; fluxo em clínica temporária: selecionar equipe → paciente anônimo responde → confirmação → recarregar resultados → filtrar → CSV/relatório conferidos, desktop e 390×844. Secretaria, administração, outra clínica e link inativo bloqueados; falha mantém formulário. Clínica temporária e resposta apagadas; clínica real conferida somente em leitura. Publicação, aparelho físico e sessão própria de secretária pendentes.

## Admin — ocultar profissionais da vitrine
- [x] Marcador próprio de ocultação (não reaproveita aprovação/assinatura); busca da vitrine ignora ocultos; só admin altera, com trava contra autoedição.
- [x] Aba Profissionais do Admin: atalho ocultar/exibir por linha, situação na vitrine e filtro com contagem.
- [x] 15 regressões aprovadas; fluxo real admin → ocultar → vitrine sem o profissional → recarregar → filtrar ocultos → exibir → vitrine com o profissional novamente validado no computador e em 390×844. Campos de cadastro/acesso preservados; conta não-admin bloqueada (403/42501 e painel sem controles); falha de comunicação mantém o estado original e libera o botão. Perfil usado no teste restaurado como visível; nenhuma conta permanece oculta por este teste. Build OK. Publicação e aparelho físico não executados.

## Landings — promessas sobre PEDro
- [x] Acadêmico, PRO, Clínica, seletor de perfil e versões preservadas revisados: removida promessa universal PEDro ≥ 7 e notas sem fonte nos exemplos; mantida nota quando disponível, limitações metodológicas e leitura crítica. Nenhum filtro, dado, regra de curadoria, preço ou acesso alterado.
- [x] Suporte PRO/Acadêmico e biblioteca no suporte clínico atualizados em pt/en/es; snapshots para buscadores sincronizados e JSON validado.
- [x] 16 regressões passaram, build OK e diff sem erros. Sete páginas públicas nos três idiomas em desktop/390×844, FAQ acadêmica aberta, biblioteca do suporte clínico aberta/traduzida e Acadêmico → planos → entrada da assinatura conferidos, sem erros JS ou overflow. Versões clássicas conferidas em fonte, não ativadas no navegador. Pagamento/cadastro não submetidos; biblioteca real, curadoria, aparelho físico e publicação não exercitados nesta revisão de textos.

## Equipe Enterprise e traduções pontuais
- [x] Removido somente ∞: título passa a (2/Enterprise); contagem, plano, limites e permissões preservados.
- [x] Status completed usa a tradução já existente; surgery/less_1 adicionados em pt/en/es e ao caminho próprio da anamnese, mantendo valores salvos e a distinção entre menos de uma vez e uma vez ou menos por semana.
- [x] 47 regressões aprovadas, build OK e diff sem erros. Conta própria → Equipe conferida; Enterprise validado com limite simulado somente na resposta de leitura em desktop/celular. Demo Helena → anamnese conferida nos três idiomas e dois tamanhos, sem chaves cruas/erros JS. Tradução de completed verificada no motor de idiomas; card clínico sem atribuição não disponível no perfil gestor da sessão, portanto não exercitado pela tela. Nenhuma gravação clínica ou mudança de acesso; microfone/gênero não alterados. Publicação e aparelho físico não executados.

## Lote 1 — cadastro demo, datas reais e linguagem clínica
- [x] Cadastro/edição demo em memória por usuário/escopo, compartilhado entre atalhos e lista, sem avaliações artificiais ou gravações reais. Corrigidos também leitura com UUID fictício, link, arquivar/restaurar/excluir e nota rápida que acionavam caminhos reais. Recarregar remove cadastros fictícios; PRO/clínica continuam no caminho original de gravação. Busca por nome completo corrigida durante o percurso, CPF/telefone preservados.
- [x] Data de última avaliação derivada somente de avaliações reais com data válida; placeholders vazios não contam, registros legados com conteúdo clínico continuam disponíveis. Ordenação e filtros existentes preservados, sem transformar data de cadastro em avaliação.
- [x] Avisos da avaliação manual em pt/en/es e link clínico usam hipótese clínica preliminar; Agente e impressão compartilham regra de certeza após os blocos de referência. Diagnóstico presencial, medidas e cirurgia documentados devem manter origem; não há substituição automática do histórico. Cache da impressão versionado para novas solicitações.
- [x] 72 testes aprovados em 8 arquivos, build OK; demo desktop/celular → adicionar → buscar nome completo → editar → abrir prontuário sem avaliação → recarregar validado sem erros ou chamadas clínicas. Link demo bloqueado e arquivar/restaurar/excluir locais conferidos; avaliação manual até etapa 5 conferida. Clínica real da sessão disponível → lista → formulário (sem salvar) → link verificados desktop/celular, sem gravações. Impressão real com caso fictício retornou hipótese preliminar; Agente real recusou confirmar diagnóstico, respondeu no chat e a conversa temporária foi removida. Ajuda pt/en/es atualizada. Salvamento real PRO/clínica não repetido (coberto por regressões); a sessão disponível tem PRO demo, não PRO autônomo ativo. Aparelho físico e publicação não executados; respostas futuras de IA não têm garantia absoluta por se tratar de modelo probabilístico.

## Primeiros Passos por função + orientação na Agenda
- [x] Quatro marcos clínicos sem carga/Agente no checklist inicial, preservando ferramentas e histórico no prontuário.
- [x] Dono/admin: dados e marca salvos, outro integrante ativo ou convite válido, serviço ativo, link institucional e agendamento não cancelado. Secretaria mantém recepção; terapeuta mantém os quatro marcos clínicos, sem exigir PRO pessoal. Atalhos reutilizam Clínica → Equipe & Config e Insights → Operação, sem novos formulários/permissões.
- [x] Atalho e dica somente na Agenda: período realmente vazio de atendimentos não cancelados, sem confundir filtro/compromisso/erro/carregamento com primeiro uso; novo formulário recebe início do período exibido. Dica descreve os rótulos reais de evolução sem criar avaliação, descartável por usuário/escopo no navegador.
- [x] Ajuda pt/en/es atualizada, tutorial antigo desativado; 91 testes aprovados, build OK. Conta PRO e clínica própria → reabrir guia → quatro/cinco marcos → configuração/equipe/serviços em Operação → novo agendamento → período vazio → formulário com data correta → dispensar dica → recarregar verificados em 1280×1800 e 440×667, sem erros, requisições falhas ou overflow. Nenhum dado clínico, convite, marca, serviço ou agendamento gravado. Terapeuta/secretaria cobertos nas regras/testes, não em sessões próprias; criação/salvamento final, aparelho físico e publicação não executados nesta alteração de atalhos.

## Primeiros Passos — item 3 com duas opções
- [x] Registrar atendimento e Avaliação manual no PRO e clínica, com seleção de paciente e caminhos existentes separados; qualquer registro salvo conclui o mesmo marco, rascunhos não. Avaliação manual mantém a escolha de continuar pré-avaliação existente.
- [x] Ajuda pt/en/es atualizada e tutorial mantido desativado. Quarenta e um testes aprovados; build OK. Conta PRO e clínica próprias → guia → seleção real de paciente → avaliação manual e nota de atendimento verificados em 1280×1800 e 440×667, sem erros ou gravações clínicas. Secretaria coberta por teste, não por sessão própria. Salvamento clínico não repetido nesta alteração de atalhos; aparelho físico e publicação não executados.

## Patient check-in — no_patient response
- [x] Sweep completed: personal tabs, both check-in mounts, HEP, contacts/requests, First Steps, record load/history, public patient/coach actions, print/import callers, agent HEP, PhysioTech and reminder/delivery jobs read. Ten live database definitions reviewed; six empty-patient RPCs returned 200/[]; no additional violation of this rule. Inventory/verification limits in docs/checkin-empty-state-audit.md. Sixty-one regressions passed; health → appointments → messages → notices verified on desktop/mobile; invalid public check-in/HEP display readable errors. No jobs, notifications, AI, permissions, settings or records changed; live linked submission and physical devices still unverified.
- [x] Reproduced `my_link` 404 on the affected signed-in personal account and confirmed zero linked patients. Returns 200 with token null without creating patients/links; real patient/link lookup failures remain 500 and authentication remains required. Existing patient links unchanged.
- [x] Deployed and verified the same account → personal profile → usable dashboard at 1280×1800 and 440×667: 200/null, no failing requests, JS errors or overflow; invalid authentication still returns 401. Nineteen regressions passed including existing solo/clinic links, creation failures and daily readiness; build OK. No clinical writes or AI calls. Live linked-patient submission and physical phone not exercised; existing linked path covered by tests.

## Primeiros Passos — fase 1
- [x] Checklist no PRO e clínica: cinco marcos clínicos, atalhos aos formulários existentes, descarte e progresso isolado por conta/perfil. Secretaria recebe link, cadastro e agenda; dados existentes contam, rascunhos/HEP vazio/compromissos não. Sem créditos de IA para o guia; preferências locais, marcos lidos dos registros.
- [x] Tutorial antigo desativado por flag sem apagar código; gate de biometria não aguarda tutorial desativado. Minha conta reabre Primeiros Passos sem apagar progresso, inclusive com atalhos após conclusão. Ajuda pt/en/es atualizada.
- [x] Conta PRO real e clínica própria: cadastro → seleção de paciente → evolução → HEP → carga → Agente → descarte → recarga → reabertura conferidos em 1280×1800 e 390×844. Progresso real PRO 5/5 e clínica 4/5; sem erros, sem overflow e zero gravações clínicas. Testes de marcos/isolamento/tour e regressões aprovados, build OK. Conta totalmente nova validada nas regras de estado vazio, não criada com assinatura; secretaria validada em testes, não em sessão própria. Salvamentos clínicos, aparelho físico e publicação não executados nesta tarefa.
- [x] Erro de modelos de evolução encontrado no percurso: leitura/gravação usavam professional_id inexistente; agora usam owner_user_id do usuário autenticado, conforme a tabela existente. Erro ausente no reteste PRO/clínica, modelos/permissões preservados.

## Prontuário — seleção, duplicidade e Marina Duarte
- [x] Impressão acompanha a gaveta selecionada, inclusive gravação e contexto histórico; não gera automaticamente nem usa impressão de outra data. Contexto clínico atual continua aceitando novos exames/gravações.
- [x] Rafael confirmado como mesma pessoa: cadastro original preservado com 3 avaliações, plano, 7 sessões planejadas e link; e-mail consolidado e 5 agendamentos vinculados. Duplicata sem dependentes removida atomicamente com proteção de escopo e observação da união; lista/prontuário conferidos na conta real.
- [x] Aviso indevido causado por UPDATE em avaliação já completed: notificações agora exigem transição comprovada, com baseline por profissional e suporte a payload.old vazio. Salvamento real no PRO com resposta de IA controlada confirmou ausência do aviso; geração real de IA não consumida nesta conferência.
- [x] Marina dentista do PRO marcada como fictícia: 3 avaliações históricas + medições na atual, 5 evoluções, 25 sessões planejadas, 20 realizadas (2335 sRPE), 28 check-ins e cinco fases STEPS + Alta terminal. Melhora parcial e recrudescência mantêm lombar 7/ombro 6 atuais; sem FC/teto inventados. Homônima professora da clínica não alterada.
- [x] 29 testes aprovados; build OK. Conta PRO real em 1280×1800 e 390×844: recarga → gaveta atual/histórica → ADM/dinamometria → fases → próxima semana → histórico confirmados. Controle de sessão planejada cabe no celular, sem overflow. Clínica não tinha paciente com múltiplas avaliações para repetir gavetas; componente é compartilhado, mas essa conferência clínica ficou não exercitada. Não publicado; iPhone físico não testado.

## Agenda real — erro ao salvar evolução (PRO e clínica)
- [x] Erro reproduzido autenticado: avaliação auxiliar usava draft, proibido por assessments_status_check; agora usa in_progress (não simula avaliação completa), somente ao salvar explicitamente. PRO/clínica compartilham o mesmo editor; escopos e permissões preservados.
- [x] 33 testes aprovados, incluindo status real e clínica com/sem e-mail; build OK. Conta real PRO e proprietário da clínica → agendamento técnico → evolução salva → recarga/reabertura → Compareceu confirmado; autoria/escopo e espelho session_notes da clínica conferidos. Reabertura também em 390×844; registros técnicos removidos. Não publicado; iPhone físico e conta de terapeuta sem PRO pessoal não exercitados nesta rodada.

## Segurança — exercícios ativos do próprio paciente
- [x] Somente o alerta selecionado: identidade obrigatória, correspondência de nome limitada à clínica/PRO autônomo e avaliação de outra pessoa nunca substituída pelo nome. Execução anônima bloqueada; dados e programas ativos preservados.
- [x] Mudança confirmada no banco e 16 testes de isolamento/permissões aprovados; build OK. Scanner ainda lista a função por executar com privilégios do proprietário; testes validam filtros internos. Demais alertas não alterados; interface do paciente não exercitada nesta tarefa.

## Agenda PRO real — evolução sem e-mail
- [x] Removido bloqueio para pacientes sem e-mail; avaliação por nome exato no mesmo escopo/ligação explícita, compromissos pessoais excluídos. Avaliação auxiliar só criada ao salvar, nunca ao abrir. Ajustes do demo desfeitos.
- [x] Conta PRO real → Agenda → Sonia recreio sem e-mail → formulário/rascunho → fechar/reabrir conferidos em 1280×1800 e 390×844, zero gravações clínicas/erros. 21 testes aprovados incluindo salvamento/comparecimento e criação apenas explícita; build OK. Salvamento real não executado para não inserir evolução fictícia; não publicado.

## Demos — carga, raciocínio e insights
- [x] Semanas com atividades e recuperação; cinco fases clínicas + Alta terminal, manutenção para altas e histórico de 70 dias nos casos adequados. Carlos preserva ausência de histórico após investigação recente. Dois botões de histórico usam as mesmas sessões locais; carga visível também na clínica somente leitura.
- [x] Quatro conversas aprofundadas com decisões, D.I.F.I/STEPS e ressalvas; respostas encadeadas, conversas filtradas aos pacientes do terapeuta. Insights em seis categorias com sinais derivados dos exemplos e valores rastreáveis da agenda fictícia; ajuda pt/en/es atualizada.
- [x] 74 testes aprovados e build OK. PRO/clínica em 1280×1800 e 440×667: macrociclo → próxima semana → dois históricos → período anterior/filtro → seis categorias → resposta aprofundada, sem erros nem consultas de carga/IA. Dose alterada/reaberta em 25 minutos localmente e conversas do terapeuta isoladas, zero gravações reais. Não publicado; iPhone físico não testado. Demo continua roteirizado e não replica todos os cards/RPCs do painel real.

## Landing profissional — velocidade e assinatura
- [x] Remover esperas visuais, placeholders e rolagem presa; celular 440×667 e computador 1280×1800 com zero seções ocultas antes de rolar, sem overflow nem erros de execução.
- [x] Assinatura como botão principal; teste secundário no início, oferta antecipada e preços, com cartão e renovação informados. Plano mensal escolhido preservado nos dois caminhos.
- [x] Texto para buscadores sincronizado, 9 regressões aprovadas; quatro caminhos (oferta/preços × assinatura/teste) chegam ao cadastro com escolha correta. Não realizada cobrança, publicação ou medição em iPhone/rede móvel reais.

## Guia da plataforma para IA de vídeos
- [x] Incorporar missão a partir da direção do fundador: soluções em fisioterapia que resolvam dores diárias do profissional e do paciente; redação identificada como sugerida, não oficial.
- [x] Gerar DOCX detalhado: 23 capítulos, 24 páginas e cerca de 7.400 palavras com conceito, soluções, funcionalidades, públicos, posicionamento e missão.
- [x] Incluir 13 roteiros e orientações separados para profissionais, clínicas, pacientes e acadêmicos, com limites de demonstração e privacidade.
- [x] Validação estrutural e integridade do Word aprovadas; todas as 24 páginas convertidas e inspecionadas, sem cortes ou páginas vazias. Preço anual PRO divergente nas fontes e aprovação final de missão/visão sinalizados no documento. Percursos de gravação são orientações para a outra IA, não novas verificações autenticadas de todos os módulos.

## Tema na Minha conta
- [x] Seletor Tema escuro em Minha conta, preferência neste navegador e claro como padrão; ajuda pt/en/es atualizada. Conta real autenticada: ativar → recarregar → desativar → recarregar conferidos em 1280px e 390px sem overflow; build OK. Studio preservado. Acabamento de todas as telas e iPhone físico não auditados; não publicado.

## Etapa 3 — controle de carga opcional no prontuário
- [x] Ativar/desativar por paciente diretamente no prontuário, com persistência e isolamento clínica/PRO; histórico preservado e 28 pacientes já acompanhados mantidos ativos. Ativar não cria plano STEPS nem link automaticamente.
- [x] Módulo completo só monta quando ativado; ajuda pt/en/es atualizada. Clínica autenticada sem PRO pessoal → paciente técnico novo → ativar → recarregar → desativar → recarregar → reativar conferidos em desktop/celular 390px; paciente técnico removido e ausência confirmada. Testes de SQL/permissões e persistência aprovados; build OK. PRO real e iPhone físico não exercitados, sem publicação. Erros preexistentes de consulta de templates/exclusão com professional_id vazio observados fora do controle de carga, não alterados nesta etapa.
- Etapa 4 — sem alteração: usuário não identifica vazamento do Studio; isolamento adicional sem problema concreto não se justifica.
- [x] Conferência adicional: ativação/desativação e abertura/fechamento do formulário de sessão monitorada nos temas claro/escuro em 1280px e 390px; capturas inspecionadas, sem gravar sessões clínicas. Segundo paciente técnico removido.

## Entrada contínua no trial da clínica
- [x] Validar CNPJ antes do envio e apresentar erros amigáveis em todas as entradas.
- [x] Preservar e-mail, WhatsApp, CNPJ e plano na sessão; login/cadastro seguido de ativação autenticada e painel da clínica, sem nova escolha de perfil.
- [x] Ajuda pt/en/es atualizada; 17 testes aprovados e build OK. Cadastro real no computador e login real no celular abriram a mesma clínica; 20 créditos, plano, início do trial, ausência de duplicação e rejeição de conta divergente conferidos. Contas/clínicas técnicas removidas. Não publicado; aparelho físico e cobrança Stripe não exercitados nesta tarefa.

## Agenda — nome específico do serviço no modal
- [x] Serviço exibe o nome personalizado do catálogo (Recovery), com seleção por ID sincronizada ao valor; tipos salvos, filtros e preços preservados. Categoria genérica apenas como fallback de registro antigo sem serviço resolvido.
- [x] 15 regressões da agenda/ditado/evolução passaram; build OK. Modal autenticado em 855×670 com catálogo isolado: Recovery no campo e na lista, sem Personalizado. Nenhuma gravação real nem publicação; cadastro real Recovery não alterado.

## Agenda — evolução em aberto confirma comparecimento
- [x] Evolução disponível em aberto; salvar texto não vazio confirma Compareceu somente após persistência. Falha de status avisa e mantém evolução sem duplicar; classificação manual existente preservada.
- [x] 15 testes aprovados (salvamento, rascunho, vazio, falhas, classificações existentes e regressões de agenda/ditado), build OK. Clínica autenticada → modal em aberto → salvar → Compareceu conferidos em 855×670 com respostas isoladas para não escrever em prontuários reais. Ajuda pt/en/es atualizada. Gravação real e métricas com atendimento real não exercitadas; sem publicação.

## PhysioTech — ticket inválido no paciente Exemplo
- [x] Reproduzido issue 200 → PhysioTech 401 (Dados do ticket inválidos) com o proprietário e oito cargas reais; e-mail não válido no cadastro bloqueava o schema do destinatário. Normalizar somente o contato enviado para null, preservando cadastro, ID, check-in e cargas.
- [x] Função implantada; 11 testes passaram, build OK. Mesmo proprietário/paciente: ticket com contato null e oito cargas → PhysioTech 200 → página Exemplo carregada em computador e celular 390px; check-in recebido. Cadastro original preservado, sem editar sessão clínica. iPhone físico não testado; apresentação das cargas no gráfico do outro projeto não auditada nesta correção de acesso.

## PhysioTech — sessões sRPE e ACWR
- [x] Cargas opcionais em issue/patient e checkin/raiz, pelo paciente autorizado/pid do token; 35 dias inclusivos, até 200 registros já unificados, sem agrupar frentes diferentes. Consulta limitada a 2s; erros omitem ambos os campos.
- [x] Função implantada; 13 testes passaram (paridade com periodization.ts, data de São Paulo, limites, histórico insuficiente, sessão unificada e falhas). Issue → verify → checkin reais retornaram 200, paciente do token e campos corretos; conta autorizada sem sessões recentes, portanto retorno real não vazio/ACWR numérico e visualização no PhysioTech não exercitados. Sem gravações clínicas; ajuda pt/en/es atualizada, build OK.

## Studio — textos e destaques da hospedagem
- [x] Hospedagem usa destaque do assunto, nunca o verbo/adjetivo mais longo; corrige toleras→toalhas e roupas da cama→roupas de cama. Contato sem rastreamento e cartaz com frase completa. Kit real: acrescentado Roupa de cama e banho aos destaques de Interna da casa; demais campos, temas, fotos e destino preservados. Textos atuais do kit já estavam escritos corretamente.
- [x] Conta proprietária → 50 Tons → Interna da casa → Minimalista + Letras empilhadas → geração real conferida com destaque completo e endereço curto; imagens desktop e celular 390px legíveis. 20 testes aprovados (11 novamente após correção do teste), build OK. Não publicou, não alterou artes salvas nem testou iPhone físico; artes anteriores exigem nova versão ou edição.

## Studio — circulação da biblioteca de ganchos
- [x] Hospedagem preserva biblioteca ativa do tema em vez de substituí-la por poucos fatos; rotação prioriza inéditos com identidade estável e histórico sem decaimento, inclusive em lotes rápidos. Ganchos únicos não são deslocados pelas rotas; prioridade factual de software preservada.
- [x] 42 testes aprovados: circulação de 60 ganchos em dez lotes sem repetição, identidade registrada, determinismo, temas isolados, desativação e histórico antes/depois de salvar. Ajuda pt/en/es atualizada, build OK. Conta autorizada → Aliv.iA → modelo Ganchos → Nova versão conferidos com arte visível; 50 Tons não disponível nesta sessão (só Aliv.iA), portanto seu kit real não foi exercitado. Sem alterações em kits, fotos ou artes salvas; não publicado.

## Studio — película e fundo no PNG
- [x] Safari reproduzido sem Canvas.filter: fotos cruas no foreignObject cobriam o repinte filtrado; superfícies translúcidas também lavavam/tonalizavam o PNG. Fotos de fundo pintadas uma vez, fallback de filtros em pixels, fundo neutro/opaco e todas as cores de superfícies ancestrais recompostas atrás da foto.
- [x] Inserções suprimem decoração reversivelmente e reaplicam o escurecimento escolhido após o render; snapshots guardam os estilos originais. Conta autorizada Aliv.iA → inserir foto → PNG real → remover conferidos; 12 PNGs Chromium/WebKit (0/50/100, gradiente e inserção) comparados por pixels, texto preservado e 35 testes aprovados, build OK. Foto anexada usada apenas na sessão, sem gravar acervo/artes. 50 Tons não disponível na sessão autorizada; mecanismo compartilhado validado, iPhone físico e publicação não executados.

## Studio — foto invisível no modelo de moldura
- [x] Erro reproduzido: modelo cinético usava seção 150vh/sticky da landing, deixando a foto fora do quadro. Agora usa seção própria do Studio; seletor reinicia modo/slot e não trata inserções recriadas como fotos originais.
- [x] Conta real Aliv.iA → foto local → fundo → trocar → primeiro plano → PNG → celular 390×844 conferidos, imagens visíveis; 11 testes passaram, build OK. Acervos/artes salvas preservados. Marca 50 Tons indisponível na sessão autorizada: reproduzido e validado no mesmo modelo compartilhado, não em sua marca. Não publicado nem testado em iPhone físico.

## Studio — 50 Tons de Verde
- [x] Controle 0–100% por lote e arte; zero remove película e filtros da imagem, sem exportador reativar overlay invisível. Preferência por marca e ajuste por arte persistem; galeria lê HTML salvo.
- [x] Hospedagem reconhecida pela oferta/nicho, não pelo aplicativo de reservas. Conteúdo e diretor usam fatos da casa/estadia e ignoram rotas genéricas de resultados; interpretação futura atualizada e implantada.
- [x] Área de lazer e Interna da casa refinadas no kit real: IDs, nomes, outros públicos, identidade e 30 fotos preservados. Capacidade mantém até 12 / até 18 sob consulta; sem promessas de segurança total ou avistamento.
- [x] Conta proprietária → ambos os temas → fotos em destaque → película zero → PNG → salvar → galeria → editar para 100 → reabrir conferidos. Celular 390×844 sem overflow, nenhum erro de execução; 68 testes distintos passaram (33 novamente após ajustes). Ajuda pt/en/es atualizada. Três artes técnicas removidas; original preservada. iPhone físico e publicação não executados. Afinidade depende das legendas declaradas; não foi feita nova interpretação visual das 30 fotos.

## Studio — exclusão de fotos da marca
- [x] Controles separados e lixeira de 40px no celular; confirmação/cancelamento e feedback de falha, retorno do ID excluído verificado. Conta própria → marca Aliv.iA → foto técnica enviada → cancelar → confirmar → recarregar conferidos; foto e arquivo técnicos removidos, acervo original preservado. Dez testes passaram, build OK. PhysioTech não disponível nesta sessão; regra compartilhada em todas as marcas. iPhone físico não testado; limpeza de arquivos enviados por outro membro permanece best-effort com aviso interno, sem ampliar permissões.

## Studio — acervo PhysioTech na geração
- [x] Conta proprietária → PhysioTech: sete prints carregados, mas zero fotos nas artes por falta de tópico/afinidade da copy de produto. Diretor agora envia o fato real à seleção; interfaces gerais declaradas podem ilustrar software, sem inventar tópico clínico nem liberar prints específicos em temas errados. Fotos em destaque: 9–12 imagens renderizadas; PNG real de 4,4 MB baixado e inspecionado com foto/texto/logo. 51 testes passaram, build OK; kit/fotos/artes salvas preservados. Publicação e iPhone físico não executados.

## Studio — falha persistente de PNG PhysioTech
- [x] Falha reproduzida com a URL real da logo PhysioTech: imagem visível, fetch bloqueado por CORS e export-failed. Resolução por URL exata usa cópia oficial idêntica já existente no Aliv.iA; vale para tema e snapshots antigos no exportador. Conta proprietária real → PhysioTech → PNG desktop e celular simulado baixados e inspecionados com texto/logo (2160×2160 e 2160×2703); 22 testes passaram, incluindo isolamento de outras marcas, build OK. Não alterou kit, artes salvas nem projeto PhysioTech. iPhone físico e download real de outra marca não exercitados; avisos de CSS remoto de fontes não impediram o download. Requer publicar Aliv.iA.

## Studio — download e leitura PhysioTech
- [x] PNG real baixado em desktop e celular simulado; captura revelou texto ausente por animações de entrada no clone e foi corrigida, PNG final com texto conferido. Celular prepara primeiro e oferece novo toque para entregar. Erro original do iPhone não reproduzido; aparelho físico e marca PhysioTech não disponíveis na sessão (somente Aliv.iA).
- [x] Enumerações de exames viram fatos individuais, com região preservada no apoio; destaque PhysioTech com seis palavras aprovadas. 60 testes passaram; kit e artes salvas preservados, publicação não feita.
- [x] Manual é interpretado como texto, sem extração automática de imagens; galeria aceita imagens separadas, informado ao usuário.

## Studio — essência e demonstração de produtos
- [x] Política compartilhada reserva pelo menos 90% das unidades editoriais de software para fatos declarados do produto; carrosséis contam uma vez e lotes pequenos arredondam para cima. Inclui Aliv.iA com acervos canônicos por público; sem alterar kits salvos ou cobrança.
- [x] Públicos, segurança clínica, marcas de atendimento e geração local preservados; ajuda pt/en/es e sete testes novos. 117 testes distintos aprovados; build OK. Regra arquitetural registrada no AGENTS do Studio (raiz sem espaço).
- [x] Conta real → Aliv.iA → Profissional → 19 artes → PNG conferidos, sem erros; celular sem transbordamento. Não salvou artes nem publicou. PhysioTech não está acessível na sessão atual (só Aliv.iA): geração real dessa marca não verificada nesta rodada; extrator usa os mesmos campos do manual e foi testado com capacidades declaradas. Acabamento/contraste de formatos antigos não revisados globalmente.

## Studio — relevância comercial PhysioTech
- [x] Kit PhysioTech real conferido na conta proprietária autorizada: oferta, públicos e diferenciais presentes; PDF original não é persistido pelo importador e não foi relido.
- [x] Prioridade compartilhada por oferta/desejo/público, biblioteca dirigida de 56 ganchos e prova ligada ao benefício; Readiness não confunde escore Doppler. Software mantém vocabulário de produto e não recebe léxico clínico genérico. Interpretação futura reforçada e função implantada, sem reinterpretar ou sobrescrever a marca atual; ajuda pt/en/es atualizada.
- [x] Geração autenticada → gestor/esportivo → biblioteca em Mensagem conferidos, sem erros de execução; celular sem transbordamento; 63 testes passaram e build OK. Artes, kit, fotos e identidade não gravados nem publicação realizada. Dois testes adicionais antigos de subnichos esperam “avaliação” onde a regra vigente retorna “autoavaliação”; mantidos sem alterar regra/copy. Heurística editorial não prevê conversão; revisão textual fina de formatos legados e novo upload/interpretação do PDF não realizados.

## Studio — oferta com faixas diagonais
- [x] Modelo Oferta / faixas diagonais registrado no motor compartilhado, com oferta declarada e cores da marca, sem desconto/prazo da referência. Ajuda PRO/clínica pt/en/es atualizada; 54 testes passaram, build OK. Conta real → marca → seleção → geração → PNG baixado e celular sem transbordamento conferidos; quebra da faixa no PNG corrigida. Não salvou artes nem publicou; textos editoriais antigos do kit preservados.

## PhysioTech — laudos permanentes do Lucas
- [x] Cópia permanente por ID inclusive sem e-mail; PDF obrigatório, validação de origem/formato/20MB, falhas não registram sucesso. Abertura assina somente cópia local; exclusão autorizada remove PDF e bloco clínico, preservando original PhysioTech. Ajuda pt/en/es atualizada; funções implantadas, cinco testes e build OK.
- [x] Quatro laudos originais de Lucas recuperados usando sessão própria no PhysioTech; quatro cópias locais de 10–14MB confirmadas. Conta real → Lucas → SSO com paciente correto → reenviar exame real → pdfAttached true → recarga → PDF local 200 → exclusão só da nova duplicata conferidos; quatro originais preservados. Todos os PDFs abertos e download em Documentos verificado; visual desktop/celular conferido. Nova tela ainda precisa publicar; demais usuários antigos não recuperados nesta tarefa, aparelhos físicos e perfis de terceiros não testados.

## Edição de cadastro — Lucas Kegele
- [x] Edição atualiza o ID original e os IDs das avaliações do prontuário, incluindo sem e-mail; nome/chave/seleção atualizados juntos. Busca por ID não cria substituto após erro ou ausência. Onze testes aprovados, build OK.
- [x] Duplicata vazia removida após conferir vínculos; avaliação e três agendamentos corrigidos, cadastro original preservado. Conta do profissional → Lucas → Dados cadastrais → editar/salvar Lucas Kegele → recarregar/reabrir conferidos: avaliação, nascimento, ocupação e frequência mantidos. Não publicada.

## Landings — refinamento editorial e preços da clínica
- [x] Textos intermediários PRO/Paciente revisados em pt/en/es e clínica em português, com cenas reais e respaldo técnico; sem novas seções. Removidas promessas absolutas de diferenciação/tempo e esclarecido saldo de IA no FAQ da clínica.
- [x] Mensal/anual imediatamente acima dos preços, fixo somente durante os três cards; créditos/reembolso depois, teste reduzido a uma linha. Três planos alternados em 440px/1280px, formulário de teste aberto sem enviar; páginas sem erros, sete testes e build OK. Pagamento real não executado; EN/ES não abertos no navegador; versão não publicada.

## Blog — estrutura GEO sem reescrever artigos
- [x] Sete publicados e três rascunhos inventariados; Semrush BR e orientação Google pesquisados, estratégia/limites em docs/blog-geo-strategy.md. Avaliação: 480/mês KD21; renda: 20/mês KD0, SERP desconhecida; referência: dados desconhecidos.
- [x] Sumário derivado, links relacionados e trilha de desejos; schema com corpo/seções/autor institucional/breadcrumbs; sitemap estático ampliado aos sete publicados. Textos, títulos, slugs, resumos e publicação no banco preservados.
- [x] Blog → consulta → seção → artigo relacionado conferidos com artigos reais; desktop/celular sem transbordamento ou erros; seis testes passaram, build OK. Não publicada; indexação/citações em IA não verificadas. HTML inicial para robôs sem JS não resolvido (exige mudança arquitetural separada). Conteúdo promocional antigo/teleatendimento preservado pela restrição editorial do pedido.

## Proteção de caixa — imagens, gratuidade e cobrança
- [x] Gemini 3.8 Flash verificado no catálogo privado, superfície chat sem retenção; leitura de monitor e Studio implantadas. Print fictício: cinco valores exatos; Studio autenticado retornou temas e resumo. Raciocínio clínico, dinamometria, ADM e importação de treino preservados.
- [x] Duas avaliações básicas por e-mail/30 dias, ledger após exclusão, trava transacional e retomada por ID; início anônimo → duas gravações → terceira recusada → edição/leitura real conferidos. Avaliações técnicas removidas. Não percorrida nova anamnese completa até diagnóstico nem concorrência contra PostgreSQL real.
- [x] Fotos novas otimizadas no prontuário (1600px) e Studio (2400px), transparência/original de reserva mantidos; navegador comprovou redução 141386 → 12010 bytes. Arquivos antigos, documentos, assinaturas e medições preservados; upload real de foto em prontuário não executado.
- [ ] Recuperação Stripe: opções de tentativas/avisos são configuradas somente no painel Stripe, não expostas pela API disponível. Aguardam usuário configurar em Revenue recovery: tentativas nos dias 3/5/7 e cancelamento após esgotamento; avisos de pagamento falho com link hospedado podem usar o próprio Stripe. Nenhuma fatura automática aberta hoje; sem cobrar clientes manualmente ou criar rotina concorrente com Stripe.
- [x] Ajuda PRO/clínica/paciente pt/en/es atualizada; testes de quota e fotos aprovados, build OK, suporte aberto. Não publicada nova versão.

## Comunicação de capacidade da IA nas landings
- [x] Parágrafo por público e dois cards com ícones em PRO, Clínica e Acadêmico (ambos os layouts), pt/en/es, sem destacar cotas numéricas; combinações alternativas estimadas, saldo na conta e pacote opcional preservados. Páginas públicas conferidas em 1280px e 440px, sem transbordamento ou erros; 41 testes passaram e build OK. Layouts antigos e idiomas EN/ES não abertos no navegador; publicação não solicitada.

## Visibilidade dos créditos nas landings
- [x] Créditos destacados junto aos preços em PRO, Acadêmico e Clínica, nos dois layouts; mensal/anual mostra 30/33 e 20/22, clínicas 80/150/250. Páginas públicas atuais verificadas em 1280px e 440px, sem transbordamento ou erros; 41 testes passaram e build OK. Layouts preservados não abertos; publicação não solicitada.

## Cotas e pacotes de IA — novembro
- [x] PRO 30/33, Acadêmico 20/22, clínicas Small 80, Medium 120, Large 200 compartilhados; migração 0069 e cotas correntes atualizadas, sem apagar consumo ou saldo comprado. Margens e bloqueios atuais mantidos.
- [x] Pacotes 15/R$39, 30/R$69, 60/R$129 criados no Stripe, catálogo compartilhado e funções implantadas; webhook verifica pares exatos de ID/preço atual ou anterior para preservar sessões pendentes.
- [x] Telas/suporte pt/en/es atualizados; 41 testes passaram, build OK. Conta administradora → clínica → Insights → pacotes → Stripe Mini R$39 verificados sem cobrança. Conta admin continua ilimitada; saldo não-VIP e pools testados em banco isolado, não na tela real de assinante. Compra paga/liberação real continua pendente de compra autorizada; demais bloqueadores antigos abaixo não fazem parte desta revisão.

## Admin — consumo recente e avaliações gratuitas
- [x] Hoje (São Paulo), Últimas 24h, tabela das 100 chamadas recentes e atualização a cada minuto visível/manual; consultas concorrentes protegidas. Conta real: 30d → Hoje → 24h → 7d → atualizar → Leads conferidos, sem erros. Hoje/24h realmente sem chamadas; 7d mostra 43 registros. 401 sem sessão e janela inválida recusados; build OK.
- [x] Diagnóstico/tratamento gravam apenas referência autorizada de avaliação; admin resolve nome/e-mail e distingue link institucional de fluxo básico. Nome salvo também ao iniciar avaliação; Leads mostra nome existente e busca nome/e-mail. 47 testes distintos passaram. Registro anônimo antigo não contém assessment_id: impossível atribuí-lo com certeza, mantido sem vínculo sem inventar. Nova avaliação completa até IA não criada para evitar gravação clínica/custo; identificação de uma nova chamada ainda não exercitada ponta a ponta, aparelho físico não testado.

## Pré-operatório LCA — avaliação testagem externa
- [x] Reconhecimento inclui preventionGoalDetails e data marcada em outro campo, inclusive 12/12/26; trajetória reúne preparação e etapas pós-operatórias consultáveis, mantendo confirmação da cirurgia/data realizada e beta admin.
- [x] Lista genérica sem dor substituída por escolha profissional opcional, sem instrumentos automáticos nem adaptação de KOOS; respostas históricas preservadas e ajuda pt/en/es atualizada.
- [x] 39 testes passaram, build OK. Conta administradora do paciente: ativação e recarga conferidas, 42 dias até 12/12/2026, fase futura aberta; preparação mantida no paciente de teste sem marcar metas. Formulário de cirurgia abriu sem data inventada e foi cancelado, nenhum pós-operatório criado. Etapa de questionários percorrida sem lista genérica; avaliação/hipótese/impressão originais não alteradas. Nova avaliação completa e cirurgia real não gravadas; iPhone físico não testado.

## Pré-operatório de LCA
- [x] Registro explícito de pré-operatório de LCA na avaliação habilita preparação no prontuário, com três etapas, metas e data cirúrgica opcional; mesma autorização beta/paciente. Região ou início isolados não ativam. Dados guardados separadamente sem alterar pós-operatórios.
- [x] 21 testes passaram; quadro real montado no navegador autenticado com anamnese técnica: data 20/11 pré-preenchida, 21 dias até cirurgia, metas gravadas/lidas, avanço e etapas futuras conferidos. Paciente técnico removido. Ajuda pt/en/es e inserção em relatório ajustadas, build OK. Avaliação manual completa até prontuário e download PDF não reexecutados; Valéria não alterada.

## R-LCA — material clínico e organização didática
- [x] Sete prints transcritos em docs/rlca-referencia-clinica.md com origem, métricas, métodos, objetivos e avançar/manter/regredir; cortes não universais separados da evidência identificada.
- [x] Referência curada compartilhada no chat, impressão, hipótese, plano e relatório evolutivo; histórico cirúrgico preservado e cache versionado sem reescrever relatórios salvos. Futura seção ortopédica não criada.
- [x] Cinco funções implantadas; chamadas autenticadas com caso fictício retornaram 200 e chat lido pela tela. Primeiro teste trouxe corte psicológico não sustentado: instruções reforçadas e reteste não o repetiu. Planos condicionaram fases avançadas à avaliação/liberação. Trinta testes passaram, build OK; nenhum prontuário alterado. Não garante todas as respostas futuras nem valida todos os cortes dos prints; emissão de PDF/fluxo completo de avaliação não reexecutados.

## Idioma — equipe e agenda no iPhone privado
- [x] Menu deixa de trocar PT→EN em um toque: escolha explícita PT/EN/ES compartilhada entre menus e painel. Contexto segue o idioma efetivo após carregar traduções, sem efeitos dentro de atualização de estado ou toques concorrentes. Imagens mostram idioma geral em inglês; não foi possível confirmar o toque que originou a mudança no aparelho.
- [x] Conta Sifeg autenticada em WebKit móvel, sessão nova com navegador en-US: identificação na equipe e edição de Diego Ramos no PRO demo abertas em português, sem salvar dados. Menu abriu sem mudar idioma; escolha English e retorno Português conferidos. Dez testes passaram, build OK. iPhone físico não testado.

## Relatórios — identidade e assinatura dos colaboradores
- [x] Resolução compartilhada preserva o emissor e a assinatura mesmo sem conselho; marca da clínica mantida. Causa: Sifeg tinha assinatura salva, mas CREFITO provisório fazia o emissor cair no dono.
- [x] Nome completo e conselho/número em Minha conta e edição por dono/admin na Equipe, separados por clínica; autorização no servidor e ajuda pt/en/es.
- [x] Cadastro de Sifeg salvo sem inventar dados, recarga conferida e encaminhamento real de Aline baixado com marca GV Fisio e assinatura de Sifeg; dez testes aprovados, build OK. Servidor recusou alteração do dono por Sifeg, registro fictício e acesso a outra clínica. Nome completo/número reais de Sifeg não fornecidos; mantido cadastro existente. Edição pelo dono/admin e aparelho físico não exercitados.

## Studio — manual editorial Aliv.iA atualizado
- [x] Interpretar com IA executado na conta de Guilherme; resultado revisado editorialmente antes do salvamento final. Manual atualizado com recursos recentes e limites reais, nove públicos/subnichos com frases completas e 14 diálogos por público. Os 34 públicos/temas originais, logo, cores, fontes e slogan foram preservados; salvamento e recarga conferidos pela tela e leitura autenticada, sem erros. Não realizada nova auditoria de lotes nesta tarefa.

## Studio — sombras no PNG
- [x] Falha de sombras deslocadas reproduzida em WebKit; sombras convertidas em camada estável no exportador compartilhado, texto centralizado preservado. Download PNG real comparado antes/depois e regressões de exportação aprovadas; aparelho físico não testado.

## Studio — linguagem após auditoria de três lotes
- [x] Escrita natural preserva frases completas e fatos; intervalos/negações protegidos, concordância e corte de frases da pinça corrigidos.
- [x] Copiar/baixar/salvar legendas usa texto renderizado; objeções soltas removidas, público oficial ligado ao seu acervo em vez de um sorteio independente.
- [x] Três gerações autenticadas finais: 16, 12 e 13 artes, sem erro de execução; imagens e legendas conferidas. Sem publicar ou salvar na galeria. Ainda há textos promocionais antigos e descrições extensas a revisar editorialmente; não se promete qualidade definitiva de todas as peças.

## Trial restaurado e aviso de reembolso anual
- [x] Renovação automática exclusiva restaurada; GV Fisio renovada até 13/11/2026, confirmada no banco e sete testes de isolamento/15 dias aprovados.
- [x] Aviso anual discreto e suporte pt/en/es para paciente/PRO/Acadêmico/clínica; antigas negativas de reembolso acadêmico corrigidas. Nove testes passaram; seleção anual/mensal no PRO e avisos acadêmico/clínica e suportes conferidos no navegador sem erros. Paciente atualmente oferece mensal/avulso, sem seletor anual; nenhum plano novo criado. Reembolso informado como solicitação ao suporte, sem execução automática de pagamento. Trial restaurado confirmado no banco, não no painel autenticado do proprietário (sessão disponível corresponde a outra conta).

## Assinatura dentro do aviso de trial encerrado
- [x] Planos mensal/anual no aviso e por botão durante trial; proprietário/admin segue direto ao Stripe. Clínica validada no servidor e transmitida ao provisionamento, retorno/cancelamento no painel e recarga do contexto após pagamento.
- [x] Doze testes passaram; aviso expirado conferido na conta real com expiração simulada só na leitura, três planos e checkout real aberto sem pagar. Preços Essencial mensal R$197/anual R$1.344 confirmados no Stripe; IDs dos seis preços conferidos por teste. Ajuda pt/en/es atualizada, funções implantadas e build OK. O Stripe abriu mas o valor não apareceu no navegador automatizado; cobrança final/reativação após pagamento não executadas, pois exigem compra autorizada.

## Trial pessoal do administrador e acesso aos planos
- [x] Trial da GV Fisio renovado até 13/11/2026; renovação de 15 dias ao acessar/após expirar com a tela aberta, exclusiva do proprietário Guilherme com autoridade admin no servidor; criação preservada.
- [x] Botões do trial levam diretamente aos planos (#planos/#pricing compatíveis); 'Ver planos' no início das duas versões da página.
- [x] Sete testes passaram (15 dias, isolamento, autoridade, assinatura paga e acesso anônimo); clínica real autenticada mostra 15 dias, clique do trial e botão inicial posicionam preços abaixo do cabeçalho. Ajuda pt/en/es atualizada e build OK. Nenhuma compra realizada; expiração futura validada em teste isolado.

## Erro ao criar HEP na clínica pagante
- [x] Recusa 403 reproduzida na conta afetada: HEP exigia PRO solo apesar da clínica ativa. Migração 0056 corrige programas e itens pelo escopo clínico, mantém autoria/membros clínicos ativos e pagamento separado do PRO. Edição verifica erros sem trocar clínica. Oito testes de RLS passaram; build OK. Criação real autenticada retornou 201, item e autoria conferidos no banco, link exibiu exercício e marca corretos; registro técnico removido sem alterar pacientes. Envio push e dose no microciclo não executados neste teste para não prescrever/notificar paciente real.

## Lista compacta de solicitações na Agenda
- [x] Painel compartilhado PRO/clínica limitado à altura real dos três primeiros pedidos, com rolagem interna, total e data/hora de criação em ordem de chegada. Ajuda pt/en/es atualizada; sete testes passaram e build OK. Clínica autenticada: seis pedidos simulados apenas nas respostas de leitura, três visíveis, ordem correta, rolagem até o último e aprovação aberta sem gravar. Clínica sem pedidos reais; PRO disponível apenas em demo, portanto não houve aprovação real nem validação visual do PRO real.

## Revisão do suporte do paciente
- [x] Ajuda específica para check-in, HEP, solicitações e avisos; localização de histórico, diário, comparação, indicação e plano pessoal corrigida em pt/en/es. Guia para PRO e clínica e dúvidas sobre vínculo acrescentados. Tópicos do paciente e da clínica abertos no navegador, sem erros; traduções presentes e build OK. Somente orientações alteradas, sem mudanças de acesso ou dados.

## Organização do perfil pessoal do paciente
- [x] Rotina em Hoje, histórico em Minha Evolução, Agenda preservada e Mensagens & Avisos reunidos; vínculo determinado pelas consultas existentes, ofertas fora do topo e indicação recolhida.
- [x] Ajuda pt/en/es atualizada; 12 testes passaram, build OK. Perfil real autenticado: Hoje → Evolução → Agenda → Avisos → abertura do check-in conferidos no celular/computador sem erros ou sobreposição; links antigos health/notices conferidos. Nenhuma resposta clínica alterada. Conta sem HEP ativo, avisos ou agendamentos: execução/gravação desses recursos não repetida; componentes e permissões existentes preservados.

## Organização dos pacientes na clínica
- [x] Totais e relatório movidos para o registro Resumo dos Insights; lista sem métricas/status duplicados. Cálculos e acessos mantidos, ajuda pt/en/es atualizada. Percurso autenticado Pacientes → Insights → Resumo conferido no desktop/celular com dados reais; oito testes passaram e build OK.

## Correção dos controles de parceiros
- [x] Validação de CREFITO corrigida sem registro fictício; desativação do Acadêmico e remoção de Juliana realizadas no Admin autenticado e confirmadas no banco, preservando conta/histórico. Cinco testes passaram; build OK. Toggles recarregam dados e mantêm a pessoa na lista até remoção explícita.

## Preparação dos créditos de IA
- [x] PRO com margem de 10%; parceiros 25/mês e compra permitida; clínica mantém 20%; ilimitado só admin/VIP.
- [x] Avisos 80/100%, recuperação contextual e controles seletivos no Admin; chave geral desligada e categorias vazias.
- [x] 29 testes aprovados para política, compra idempotente, saldo compartilhado, débitos fracionados, expiração e permissões. Admin autenticado, parceiros reais e clínica pagante consultados; pagamento aberto sem cobrança. Aviso de 100% → renovação → pacotes conferido com saldo simulado apenas no navegador; ajuda pt/en/es atualizada.
- [ ] Antes da ativação hard: confirmar um pagamento real de pacote até o saldo aparecer (aguarda compra autorizada) e executar concorrência/escopo clínica-PRO com contas não-VIP representativas (aguarda contas autorizadas). Nenhum bloqueio ativado.

## Categorias de clínicas no Admin
- [x] Separados 1 assinante, 4 parceiros ativos gratuitos e 2 clínicas em teste/inativas; busca e detalhes preservados. Quatro testes passaram, build OK e navegação autenticada desktop/celular conferida com dados reais, sem alterar acessos.

## Blindagem de compromissos pessoais
- [x] Compromissos excluídos nos cards locais e em 10 RPCs, incluindo notas explicitamente vinculadas; Agenda e escopos preservados. Migração 0044 aplicada e definições conferidas no servidor.
- [x] 44 testes passaram: invariância dos cálculos com compromissos em todos os status, notas, tipos nulos, clínica/solo e recusas de acesso. Insights → Operação conferido na clínica autenticada, sem erros; build OK. Clínica acessível sem atendimentos representativos e PRO disponível só demo: confronto visual com compromissos reais não realizado; regressões usam dados isolados, sem escrever em produção.
- [x] Ajuda pt/en/es atualizada; regra registrada no AGENTS dos Insights.

## Serviço na solicitação
- [x] Serviço escolhido visível no pedido e na confirmação, com ID pré-selecionado e nomes do catálogo no mesmo escopo (incluindo inativos). Pedido real consultado: Avaliação. Tela autenticada da clínica sem pedidos reais; visual desktop/celular conferido com resposta simulada somente de leitura, sem aprovar ou gravar. Build OK. Aprovação real no PRO não reexecutada: conta disponível tem PRO demo.

## Correção de localização dos painéis
- [x] Solicitações devolvidas à Agenda no PRO e na clínica, com permissões e atualização existentes preservadas.
- [x] Serviços e valores em Insights → Operação, retirados de Pacientes/Equipe; ajuda pt/en/es atualizada.
- [x] Navegação autenticada da clínica conferida, 9 testes aprovados e build OK; sem alterações nos dados. Conta disponível sem PRO real ou solicitações pendentes: aprovação e navegação PRO não reexecutadas nesta correção de localização.

## Concluído (esta rodada)
- [x] Insights deixam de usar diário de dor e mensagens; sinais agora: check-in de prontidão (dor por região/nota), HEP e comparecimento na agenda (migrações 0032–0034, RPCs validadas).
- [x] Verificada a aba Pacientes vazia na clínica de teste: integração OK, ausência real de dados no escopo; escopo rico produz sinais (~20 silêncios, dor estagnada).
- [x] Previsão de alta multi-sinal: dor, fase STEPS, progresso de carga e prontidão, com % de progresso e chips de fatores.
- [x] Financeiro com catálogo de serviços da clínica (preço por sessão ou mensal diluído), serviço vinculável ao agendamento, LTV/cadeira vazia/receita por hora com preço correto.
- [x] Prontuário em dia não mostra mais 100% falso: horários passados sem classificação viram pendência; sem casos avaliáveis mostra "—".
- [x] Ajuda atualizada (locales pt/en/es + ClinicSupport inline); testes (18) e build OK.

## Rodada 2 (concluída)
- [x] Cancelamento tardio: slot sem hora não finge antecedência; janela segue a data do cancelamento.
- [x] Sem próximo horário: nome da sessão mais recente; sessões só com evolução resolvem nome pelo cadastro.
- [x] Gargalo de capacidade: solo não mostra 100% falso; card ganhou "ocupação da agenda" (horários usados ÷ possíveis).

## Catálogo PRO
- [x] Editor agora em Insights → Operação → Serviços e valores; mecanismo de gravação/leitura/remoção preservado.

## Ajustes solicitados agora
- [x] Agenda corrigida: respostas antigas não substituem o período atual; horários 26/10 12:15 e 13:00 verificados com atraso artificial no celular, sem alterar registros.
- [x] Serviços PRO/clínica agora em Insights → Operação → Serviços e valores (clínica: dono/admin); ajuda pt/en/es e 9 testes aprovados.
- [x] Abandono silencioso: rolagem e descarte persistente pelo mecanismo existente.
- [x] Adesão: causa confirmada (ambos sem e-mail); RPC usa ID do paciente, canais ausentes não diluem e lista completa pesquisável.
- [x] Frequência: comparar somente oportunidades decorridas no mês, considerando início do acompanhamento.
- [x] Financeiro: detalhar pacientes, dias, horários e valores de LTV/cadeira vazia com os mesmos dados dos totais.
- [x] 29 testes passaram, incluindo execução SQL e isolamento; ajuda pt/en/es; UI autenticada da clínica sem erros.
- [ ] Conferir visualmente Francisco/Fábio e detalhes financeiros com dados: conta disponível não possui os perfis PRO desses pacientes e clínica acessível não tem preços/casos representativos. Aguarda acesso ao perfil correspondente.

## PhysioTech — franquia e add-on (beta fechado)
- [x] Regra única de direito (lista manual ilimitada; add-on; anual 3/mês por 6 meses; mensal 1 degustação); envio de laudo bloqueado ao esgotar; aviso com desconto no app.
- [x] Add-ons no Stripe: mensal R$89/139, anual R$590/990; ativação e cancelamento pelo webhook. Conta VIP conferida como ilimitada. Checkout real e franquia não testados (só lista liberada tem acesso).
- [ ] Lançamento geral: remover a trava da lista manual no SSO e no botão — aguarda decisão do Guilherme.
- [x] Diário de dor do paciente visível ao profissional (só entradas ligadas a avaliação acessível) no gráfico de dor do ciclo

## Suporte e FAQ — terminologia clínica
- [x] Substituir diagnóstico atribuído ao sistema por hipótese clínica preliminar nos textos de paciente, PRO, clínica e acadêmico, em pt/en/es; preservar avisos sobre diagnóstico presencial e limites clínicos.
- [x] Suporte PRO/clínica aberto no computador; suporte paciente, FAQ público e suporte acadêmico abertos no celular, com texto atualizado e zero erros de execução. Traduções pt/en/es e build OK conferidos; EN/ES não abertos no navegador. Falta publicar.

## Agenda — repetição com horários simultâneos
- [x] Causa confirmada nos dados: a série pulava toda data em que o profissional já tinha outro paciente no horário, e o aviso era substituído na tela.
- [x] Série agora cria todas as datas; só pula duplicata real (mesmo paciente, profissional e horário). Clique na área livre de um horário ocupado abre novo agendamento.
- [ ] Séries antigas que ficaram incompletas na clínica do cliente não foram refeitas: aguarda decisão do Guilherme (não dá para distinguir datas puladas de datas apagadas de propósito).

## Vínculo paciente ↔ profissional (adiado a pedido do Guilherme)
- [ ] Encerrar/desvincular acompanhamento: hoje `get_my_care_providers()` liga o paciente por e-mail a qualquer registro histórico, então o painel pessoal segue "acompanhado" após a alta. Proposta: estado da relação separado do prontuário (ativo / encerrado pelo profissional / desvinculado pelo paciente), RPC retornando só vínculos ativos, histórico do profissional preservado, confirmação explícita do paciente.
- [ ] Vários fisioterapeutas ao mesmo tempo: a base já retorna mais de um provedor; falta separar exercícios por profissional/queixa, contextualizar o banner e manter o check-in diário único com dor por região.
- [ ] Ordem combinada: primeiro desvinculação, depois experiência multi-profissional. Aguarda o Guilherme retomar; começar pela especificação da desvinculação.

## Cupom gravacao100 — gravação básica → premium
- [x] Habilitar cupom no pagamento do paciente e liberação gratuita apenas para compra avulsa concluída, total zero e desconto integral; 21 testes aprovados, build OK.
- [x] gravacao100 ativo, restrito ao cliente indicado e produto avulso, 3 usos até 02/12/2026 22:16 (Brasília); nenhum uso consumido.
- [x] Checkout real da conta indicada zerado sem concluir. Compra descartável concluída, confirmação e retomada nos questionários com dados básicos restaurados; apenas um registro pago, sem duplicação. Boleto e demais produtos cobertos por regressões; suporte pt/en/es atualizado.
- [ ] Gravação completa e publicação: testes não geraram hipóteses/planos com IA nem completaram avaliações na conta indicada, para preservar a gravação. Publicação depende do Guilherme.

## Pesquisa de satisfação — respostas sob demanda
- [x] Card lista até 5 respostas em uma linha; avaliação completa abre em janela com Anterior/Próxima e lista completa com rolagem interna.

## Notificações de pagamento da Stripe (28/11/2026)
- [x] Chave de verificação corrigida; receptor recusa chave fora do formato Stripe. Entrega real confirmada.
- [x] PhysioTech: ativação acusa erro (Stripe reenvia), avisa o cliente e preserva a data de renovação. Compra de teste 100% + cancelamento conferidos.
- [ ] Pacote de créditos de IA: não testado com compra real (exige valor pago exato); validar na primeira compra de cliente.
- [ ] Liberação de reserva sem notificação para créditos de IA, Chat do Agente e PhysioTech: só se o usuário pedir.

## Segurança — aguardando decisão do Guilherme
- Convites e concessões por e-mail (convites de marca do Studio, Premium concedido por e-mail, profissionais do paciente por e-mail): só ficam seguros com confirmação de e-mail no cadastro, hoje desligada por decisão. Decidir: ligar a confirmação ou aceitar o risco.
- Quatro contas ainda usam a senha antiga compartilhada de parceiro: trocar por senha aleatória e pedir redefinição (bloqueia o login delas até redefinirem).
- Resultado de questionário enviado pelo paciente não é recalculado no servidor; conclusão de módulo acadêmico é autodeclarada. Definir regra antes de mexer.
- Relatório PhysioTech abre por link temporário de 5 minutos; trocar por entrega direta exige publicar o app junto.


## Calibração dos programas de exercícios
- [x] Diretriz compartilhada: indicação respiratória, padrões funcionais pertinentes, dose individual e progressão por resposta; preservar planos salvos e acessos.
- [x] 46 testes aprovados; duas gerações autenticadas com caso sintético de joelho, sem salvar avaliação/prontuário: final sem respiração/saltos, com esforço, descanso e regressão; D.I.F.I distingue déficit não medido. Ajuda pt/en/es e janela de FAQ conferida em desktop/440 px sem overflow/erros. Três funções implantadas.
- Limites: não criado HEP clínico real nem concluída conversa clínica real para teste; a calibração ainda requer revisão profissional dos programas, sem promessa de precisão universal da IA. Planos históricos não foram regenerados.

## Sinal de dor e semáforo do dia
- [x] Histórico pessoal sob demanda: avulso 7 dias/uma escala; assinatura 7/15/30 e comparação, sem mudar preços ou orientação clínica.
- [x] Regra única de dor (chegada + subida, dor 7+ sempre vermelho, dor muscular separada, regra das 24 h) na conduta do dia, no alerta de agudização dos Insights, no aviso ao fisioterapeuta e na orientação ao paciente após o check-in.
- [x] Check-in do dia para quem não tem fisioterapeuta, só Premium (avulso ou mensal), com orientação imediata.
- [ ] Ainda não feito: protocolo de crise (SOS) e convite a procurar fisioterapeuta quando o vermelho persiste; decidir se o diário de dor do Premium mensal continua ao lado do check-in.
- [ ] Indique e Ganhe: acompanhar a primeira indicação real (compra do amigo → 7 dias → prêmio de R$ 30 → uso) — depende de uma compra real.

## Revisão semanal personalizada do paciente
- [x] Persistência e trava: 7 dias, 3 check-ins; assinatura ativa e degustação única avulsa a partir do 14º dia.
- [x] Revisão do plano com D.I.F.I/STEPS, critérios observáveis e dose específica sem alterar o plano salvo; veto diário também para análises antigas.
- [x] Cartão compacto, detalhes sob demanda e suporte pt/en/es.
- [x] Testes, percurso autenticado, implantação e fechamento.

- [ ] Conferir em aparelhos físicos e acompanhar uma renovação/reembolso reais: depende de aparelho e pagamento reais; publicação das telas ainda não solicitada.

## Prontidão acompanhada e progressão gradual
- [x] Exibir prontidão calculada e gráfico somente para acompanhado, mantendo autônomo sem cálculo composto.
- [x] Aplicar séries/carga/isometria em um passo, sem alterar plano e com veto diário.
- [x] Conferir regras, ajuda pt/en/es e percurso no celular/computador: 125 testes passaram, build OK; link de demonstração com resposta salva e recarga conferido em 440/1280px; componentes acompanhado/autônomo, nota 78%, períodos e EN/ES conferidos com dados isolados. Função implantada; sem alterações em respostas ou planos.
- Limites desta entrega: não gerada uma nova revisão real nem alterada uma dose clínica; aprovação clínica das sugestões e publicação do app continuam dependentes do usuário.

## Síntese visual da análise HEP
- [x] Três indicadores em faixa horizontal, prévia de até três regiões e dois aumentos; listas, comparação e fórmulas na janela com rolagem interna. Cálculos e salvamento preservados.
- [x] Ajuda pt/en/es; 19 regressões aprovadas, compilação limpa. Clínica autenticada → programa salvo → resumo → três abas → retorno ao exercício conferidos em 440/1280px; alerta de +16% e +6 séries simulado por edição não salva, recarga confirmou volume original 38. Janela em 440×667 sem rolagem lateral, EN/ES conferidos.
- Limites desta revisão visual: publicação e aparelho físico não executados; programa não salvo, nenhuma nova versão clínica criada; sessão própria PRO ativo não disponível.

## Carga nominal na análise HEP
- [x] Retirar tonelagem da aba Dose e mostrar kg prescritos por exercício, também em isometria; elástico e peso corporal preservados.
- [x] Ajuda compartilhada de PRO/clínica em pt/en/es atualizada; cálculos e dados clínicos intocados.
- [x] 19 regressões aprovadas; fluxo autenticado em 440×667 e 1280×1800 confirmou dose sem kg, 3×6 @4kg, isometria @4kg, elástico, peso corporal e recarga sem gravação; nenhum erro de página.
- Limites: caso reproduzido em edição não salva de programa da clínica, não no programa original da Victoria; sessão PRO própria não disponível; publicação e aparelho físico não exercitados.

## Coerência do resumo HEP e confirmações
- [x] Mesmo rótulo “Esforço alvo” no resumo e na Dose; regiões novas identificadas no resumo e na Dose com o mesmo comparativo, sem mudar cálculos.
- [x] Conferido seletor Leve/Moderado/Intenso em exercício e reflexo na análise; Moderado é padrão quando não escolhido, não inferência por repetições/isometria.
- [x] 29 testes aprovados: identidade por ID/homônimos, versões, checklist após edição/remoção, esforço e dose. Banco real: 44/46 programas vinculados por ID e FK do checklist ON DELETE SET NULL; 2 legados sem vínculo permanecem sem comparação nominal.
- [x] Clínica autenticada, programa real aberto em 440×667 e 1280×1800: esforço escolhido, Quadril/Tornozelo “Nova”, Dose e retorno, recarga sem persistir alterações experimentais; sem overflow/erros e compilação aprovada.
- Limites: preservação do checklist após salvar testada em banco isolado, não com edição clínica real; publicação e aparelho físico não exercitados.

## SEO e medição Google
- [x] Zoom liberado na página inicial; gesto do inclinômetro preservado. Demonstrações fora do sitemap; datas existentes dos artigos preservadas. 11 regressões e navegador 440/1280 px aprovados; sem tag Google ou erros JS.
- [ ] Google Tag Manager GTM-PGC7L5S3: usuário escolheu não instalar medição agora; aguarda nova autorização e ID G- do GA4.
- [ ] Publicação e confirmação pelo Google Search Console: aguardam publicação e conexão de leitura.

## Segurança — oito achados selecionados
- [x] Questionários: pontuação pelo catálogo compartilhado no servidor, respostas completas/válidas e um vencedor por envio. Função implantada; rejeições reais 400/404 e percurso 440/1280 com fixtures; sem gravação clínica.
- [x] Laudos PhysioTech: resposta autenticada com PDF; versões antigas recebem link revogável pelo relay existente (sem URL assinada). Permissão de laudo/documento revalidada a cada requisição. Função implantada, 401 real, revogação e abertura da tela cobertas por testes. PDF real de conta autorizada e iPhone físico não exercitados.
- [ ] Senha literal retirada da migração antiga; achado segue ativo até o titular confirmar rotação. Não alterada a conta nem sessões existentes.
- [ ] Convites Studio e consumo de créditos: aguarda confirmação de aprovação explícita por conta (2 achados).
- [ ] Premium concedido e pedidos de agendamento: aguarda confirmação para substituir autorização por e-mail por conta aprovada (2 achados).
- [ ] Conclusão acadêmica: aguarda confirmação para exigir questionário antes de conceder pontos.

- Verificação deste lote: 53 testes aprovados, compilação limpa; frontend ainda não publicado. Nenhum achado fora dos oito selecionados foi alterado.

## Segurança — código de concessão e quiz acadêmico
- [x] Premium concedido e convite do Studio: benefício preso à conta; e-mail sem conta recebe código gerado na concessão, pedido uma vez após entrar; 5 erros bloqueiam e quem concedeu gera novo código. Concessões e membros atuais mantidos.
- [x] Trilhas acadêmicas: quiz corrigido pelo servidor; módulo só conclui com 70% no quiz daquele módulo; travas de pontos e selos passaram a valer para contas comuns.
- [x] 7 testes das regras; Admin, trilhas e diálogo de ativação (440/1280) conferidos com a sessão do admin e respostas simuladas no diálogo; funções implantadas.
- [ ] Não exercitado: conta nova real digitando o código; quiz real respondido até concluir módulo; telas não publicadas (versão publicada antiga não mostra o diálogo nem o botão do quiz).
- [x] Vínculo do paciente sem código: prova pelo link de exercícios/avaliação (guardada no aparelho e reaplicada ao entrar), confirmação pelo profissional/clínica no prontuário e na lista, convite para criar conta ao final da avaliação por link, aviso no painel do paciente, ajuda pt/en/es. 9 testes; painel real respondendo após a mudança; avisos conferidos em 440/1280 com respostas simuladas.
- [ ] Ligar a exigência do vínculo (`patient_link_enforced`) depois que as telas forem publicadas; antes de ligar, vincular as contas criadas no intervalo. Até lá o achado do pedido de agendamento continua ativo.
- [ ] Não exercitado: conta nova real abrindo link real; confirmação real em prontuário; EN/ES na tela.
- [ ] Plano do Studio concedido por e-mail (`studio_granted_access`): mesmo furo, fora da lista de achados; decisão pendente.
- [ ] Senha da conta eletrocampbell@gmail.com: titular precisa trocar.

## SEO (documento Alivia_Lovable_SEO_v3, 08/12/2026) — não publicar sem conferência do Guilherme
- [x] Parte 1: links reais, conteúdo no HTML entregue, noindex nas rotas internas, canonical, títulos/H1, sitemap com datas, JSON-LD único por página.
- [ ] Parte 2: JSON-LD completo por página (FAQPage clínica/pacientes/inclinômetro, MedicalWebPage, autor), correções de texto das páginas de venda, seção "Como medir" + FAQ do inclinômetro, página de autor e referências do blog, checklist de imagens. Aguarda conferência da Parte 1.
- [ ] Parte 3: medição (GA4 com aceite de cookies, eventos, UTMs, pixel). Aguarda o ID G-… do Guilherme.
- Premium trimestral (R$ 197): decisão do Guilherme em 08/12 — não alterar nada.
- [x] Ajustes da Parte 1 (08/12): textos da página inicial, demos/Studio/cadastro profissional/links fora da busca, Organization em todo JSON-LD, frase de /profissionais sem aspas. Aguarda conferência para publicar.
- Limite conhecido: a hospedagem responde 200 para endereço inexistente e não processa `_headers`/X-Robots-Tag; `404.html` não é documentado. O script do arquivo inicial continua sendo o mecanismo.
- [ ] /studio não abre na prévia de desenvolvimento (peça indefinida ao montar); abre no site gerado. Origem não investigada.


## Volume de exercícios por etapa (11/12/2026)
- [x] Curto 2–3, médio 4–5, longo 5–6 (teto 7), com aquecimento específico, mobilidade no médio prazo e cadeia cinética completa no longo; mesma regra no HEP do Agente por nível (básico até 4, intermediário 4–5, avançado 5–6).
- [ ] Conferir em conta real: gerar um plano Premium novo e um HEP pelo Agente (planos e programas já salvos não mudam).

## Linguagem e cautela ANVISA (11/12/2026)
- [x] Páginas públicas: /, /para-pacientes, /profissionais, /clinica, /academico, llms.txt, llms-full.txt e dados estruturados sem tipos médicos.
- [x] Telas do paciente no app (autoavaliação, resultado, compra, painel): resumo do relato, perguntas de segurança, roteiro de cuidados.
- [x] PDF da autoavaliação, selo do mecanismo de dor, mensagem de WhatsApp do paciente, ajuda do paciente, Termos, Privacidade e 9 frases em 4 artigos do blog (alteração do blog já vale no site publicado).
- [ ] Aguardam parecer jurídico: telas e PDFs do profissional/clínica, ajuda do profissional/clínica/acadêmico, e-mails e instruções da IA (o texto que a IA escreve ao paciente não mudou).
- [ ] Termos e Privacidade mudaram de texto sem nova versão/data: decidir com o jurídico.
- [ ] Blog: versão em inglês de um artigo e artigo não publicado de pós-operatório seguem com os termos antigos.
- [ ] Conferir em conta real: tela de resultado e roteiro do Premium; inglês e espanhol na tela.

## Avaliação sem hipótese (14/12/2026)
- [x] Finalizar a avaliação manual sem hipótese conclui e classifica como "Avaliação funcional sem hipótese preliminar"; vale para as já salvas; aviso "Incompleta" só sem conteúdo clínico.
- [ ] Conferir em conta real: finalizar uma avaliação 60+ nova sem hipótese, abrir o laudo em PDF e a tela da avaliação; clínica; inglês e espanhol.
- [ ] Decidir: avaliação liberada ao paciente mostra a classificação no lugar da hipótese.

## Link sem trava, edição no prontuário e medidas do Carlos (15/12/2026)
- [x] Medidas do 60+ deixavam de aparecer ao abrir "Editar avaliação" e eram apagadas ao salvar: corrigido; TUG, sentar e levantar e equilíbrio (2 posições) do Carlos recuperados.
- [x] "Editar medidas" no painel Funcionalidade e quedas e "Editar"/"Escrever" na Impressão Clínica, direto no prontuário.
- [x] Links do profissional e da clínica: nenhuma pergunta de segurança encerra; câncer e cirurgia mais específicos só nesses links (autoavaliação sem profissional não mudou, por decisão do Guilherme).
- [ ] Guilherme confirmar os valores recuperados do Carlos e informar as outras posições do equilíbrio, se foram medidas.
- [ ] Conferir em conta real: editar medidas e impressão no prontuário do Carlos; link padrão e link da clínica com um "Sim"; inglês e espanhol na tela.

## Assinatura no PDF do profissional
- [x] Download e WhatsApp repassam assinatura e cidade; resolvedor recupera caminho omitido do mesmo emissor, sem ligar aplicação automática.
- [x] 31 testes aprovados; PDF real da Victoria em 1280 e 440 px com a assinatura, e sem ela quando desativada; última página conferida. Nenhuma avaliação alterada. WhatsApp atualizado, envio externo não exercitado.

## Vínculo do paciente pela cadeia (16/12/2026)
- [x] Programa de exercícios e notas de voz ligados por cadastro → avaliação (`patientIdentity.ts`); nome só para registros antigos sem vínculo.
- [x] Prontuário mostra o nome do cadastro; Agente grava o cadastro e a versão inicial do programa; programas do Carlos e do Romulo ligados.
- [x] Seção de programas de exercícios visível mesmo sem programa, com botão de criar.
- [x] Avaliação guarda o cadastro (17/12): base liga, valida o escopo e cria o cadastro ao concluir; 122 avaliações antigas ligadas, lista idêntica à anterior (192 cartões, 17 escopos).
- [x] Link pessoal e avaliação manual do prontuário gravam o cadastro; rascunho passa a ser guardado pelo cadastro sem soltar o que estava em andamento.
- [ ] Por decisão do Guilherme, 14 pacientes com avaliação concluída e sem cadastro ficam como estão (o cadastro nasce quando a avaliação for salva de novo).
- [ ] Limite: resposta pelo link geral com e-mail e nome diferentes dos do cadastro ainda vira outro paciente; solução seria uma ação "Unir cadastros" (não construída).
- [ ] Cadastros duplicados de mesmo nome sem e-mail (11 grupos) seguem reunidos em um cartão; avaliações deles ficam sem cadastro gravado por serem ambíguas.
- [ ] Conferir em conta real: responder um link pessoal e um link da clínica de ponta a ponta; inglês e espanhol na tela.

## Módulo 60+: equilíbrio sem trava e relato em consulta (17/12/2026)
- [x] Posições do equilíbrio independentes (qualquer ordem, 0 s = não conseguiu, em branco = não testou); nada é apagado ao salvar.
- [x] Medida parcial descrita no prontuário (posição que decide, demais posições, "Tandem não testado") e no laudo (só posições testadas + linha do tandem não testado).
- [x] Autonomia, sentidos e alimentação perguntados em consulta quando o link 60+ não foi respondido (primeira etapa da avaliação manual e "Editar medidas"); entram na síntese, no laudo e na impressão clínica.
- [x] Ajuda atualizada em pt/en/es (PRO e clínica); testes das regras.
- [ ] Guilherme: corrigir no prontuário da Mary Motta o valor dos pés juntos (está 10 s, digitado só para liberar o semi-tandem) em "Editar medidas".
- [ ] Conferir em uso real: avaliação manual nova de paciente 60+ sem link, do início ao laudo; clínica; inglês e espanhol.


## Assinatura com carimbo — 22/12
- [x] Recorte de margens e resíduos preservando assinatura e carimbo; apresentação ampliada na conta e nos laudos padrão e privados, sem alterar imagem guardada.
- [x] Testes de recorte e aplicação somente com autorização do emissor.
- [x] Imagem real conferida em Minha Conta (440/1280 px) e em cinco PDFs fictícios: padrão, clínica, livre e privado; páginas finais sem cortes. 25 testes aprovados e build OK.


## Cluster de Laslett — 24/12
- [x] Regra conferida no artigo (Laslett et al., 2005): 2 de 4 (88%/78%) e 3 de 6 com Gaenslen D e E (94%/78%); textos antigos ("5 testes", "3 de 5") retirados da avaliação, do diferencial, da IA e do quiz acadêmico.
- [x] Bloco de registro na avaliação manual (positivo/negativo, sem toque = não feito, Gaenslen opcional), com leitura no prontuário, no laudo, no relatório livre e na IA; ajuda pt/en/es.
- [x] Conferido com o fictício Rafael Costa: bloco em 440/1280 px (2 de 4, 1 de 4, 6 negativos) e laudo profissional.
- [ ] Aviso de centralização/periferalização (McKenzie) ao lado do cluster: adiado pelo Guilherme.
- [ ] Conferir em uso real: avaliação manual completa em conta real (salvar, reabrir, editar), clínica, inglês e espanhol, texto novo da IA.

## Nascimento soberano — 26/12
- [x] Corrigir exibição do cadastro sem deslocamento de fuso; manter idade pelo dia de calendário.
- [x] Priorizar cadastro na avaliação manual e retirar substituição do nascimento nas pré-avaliações PRO/clínica (preenchimento ausente permanece no gatilho existente).
- [x] 8 testes aprovados; cadastro real da Mary conferido em leitura/edição no navegador com America/Sao_Paulo, 1280 e 440 px; nenhum dado real alterado. Compilação OK.
