import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Building2, HelpCircle, Camera, Link2, Smile, Palette, Users, Calendar,
  ClipboardList, AlertTriangle, FileText, Image as ImageIcon, Brain,
  MessageCircle, Bell, BookOpen, TrendingUp, Shield, CreditCard,
  UserCog, Stethoscope, FileCheck, Sparkles, Heart, Layers, Mic, Archive,
  Lightbulb, GraduationCap, Activity, Filter, PieChart,
} from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SupportContactForm from "@/components/support/SupportContactForm";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { setSeo } from "@/lib/seo";
import InstallAppCard from "@/components/InstallAppCard";

type ToolItem = {
  key: string;
  icon: React.ElementType;
  title: string;
  desc: string;
};

type ToolCategory = {
  title: string;
  icon: React.ElementType;
  items: ToolItem[];
};

const categories: ToolCategory[] = [
  { title: "Controle de carga", icon: Activity, items: [{ key: "load_monitoring_opt_in", icon: Activity,
    title: "Ativar controle de carga por paciente",
    desc: "No prontuário, em Carga e periodização, toque em Ativar para este paciente. Não é preciso refazer a avaliação. Novos pacientes começam com o módulo recolhido; quem já tem registros de acompanhamento permanece ativado. A equipe clínica de clínica ativa ou em teste pode ativar ou desativar, sem PRO pessoal; secretaria apenas consulta. Desativar recolhe o módulo e preserva planos, sessões, check-ins, testes e links existentes. Reativar recupera o histórico. Isso não registra alta nem interrompe os links do paciente ou preparador: gerencie os links na seção própria quando necessário.",
  }] },
  { title: "Perfil pessoal do paciente", icon: Heart, items: [{ key: "patient_daily_care", icon: Activity,
    title: "Rotina diária e evolução em abas",
    desc: "O paciente vinculado abre em Hoje, com check-in de carga e prontidão e os exercícios prescritos. Minha Evolução reúne acompanhamentos, avaliações e histórico. Quando a avaliação é de prevenção sem dor, o título destaca acompanhamento e prevenção (60+: funcionalidade e prevenção de quedas); a síntese funcional é a mesma do laudo. Regiões marcadas aparecem como áreas de atenção, nunca como queixa principal. Avaliações com dor mantêm regiões e intensidade. Agendamentos mantém os pedidos de horário e Mensagens & Avisos reúne conversas e comunicados. As ofertas de plano pessoal deixam de ocupar o topo. Os registros e as permissões existentes são preservados. Cupons de avaliação pessoal não são necessários no link institucional: avaliações da clínica continuam incluídas no plano da clínica. Ao concluir uma nova avaliação ou reavaliação, a equipe pode liberar o resumo ao paciente na confirmação exibida após salvar; “Agora não” mantém a avaliação privada, e somente aquela avaliação é liberada.",
  }] },
  { title: "Resumo da clínica", icon: PieChart, items: [{ key: "clinic_overview", icon: TrendingUp,
    title: "Totais e relatório em Insights → Resumo",
    desc: "A aba Pacientes fica focada na lista e nos prontuários. Os totais de profissionais, avaliações e pacientes e o Relatório do Período (30, 60 ou 90 dias) estão em Insights → Resumo. A distribuição por status permanece nos gráficos dos Insights, sem repetição na lista de pacientes.",
  }] },
  { title: "Repasses da equipe", icon: TrendingUp, items: [{ key: "team_payouts", icon: ClipboardList,
    title: "Faturamento e repasses em Insights → Financeiro",
    desc: "Dono e administrador definem, para cada profissional, repasse por atendimento (% ou valor fixo) e/ou valor fixo mensal (salário, bolsa de estágio). Em cada serviço é possível descontar impostos/taxas da base e definir uma regra própria. No mês, lance descontos ou adicionais (vale, bônus). O card mostra bruto, descontos, repasse de cada um e o líquido da clínica, e gera o PDF do demonstrativo com cada atendimento realizado.",
  }] },
  {
    title: "Serviços e solicitações de horário",
    icon: Calendar,
    items: [{
      key: "care_services", icon: ClipboardList,
      title: "Serviços disponíveis para agendamento",
      desc: "Na clínica (dono/admin) e no PRO autônomo, abra Insights → Operação → Serviços e valores. Analise as solicitações de agendamento na aba Agenda: a lista exibe até três pedidos por vez, com rolagem interna e total de pendentes. Os pedidos aparecem do mais antigo ao mais recente, com dia e hora da solicitação separados do horário desejado. Somente os serviços ativos do perfil escolhido ficam disponíveis ao paciente vinculado. Ele solicita data, hora e serviço; a equipe define a duração ao confirmar. A solicitação pode ser confirmada ou reagendada e só entra na agenda após aprovação. Serviços do tipo \"Personalizado\" (ex.: Recovery) viram filtro próprio na Agenda e aparecem no agendamento. Horários com 3 ou mais atendimentos crescem e mostram 2 cards por linha. O ditado também funciona na evolução aberta pelo agendamento. A evolução está disponível mesmo em aberto: salvar uma evolução preenchida marca Compareceu automaticamente. Rascunhos e texto vazio não alteram a classificação.",
    }],
  },
  {
    title: "Captação e onboarding",
    icon: Link2,
    items: [
      {
        key: "pre_assessment",
        icon: Link2,
        title: "Link de pré-avaliação personalizado",
        desc: "No prontuário, abra ⋮ (Outras ações) → Link de pré-avaliação → Copiar link padrão ou Copiar link 60+ Mobilidade. O mesmo link está no ícone de corrente da lista de pacientes. Ele já traz nome e e-mail do cadastro e vincula a resposta ao prontuário, mesmo com nome abreviado ou outro e-mail. CPF e data de nascimento não são pré-preenchidos por esse link. Envie somente ao paciente ou à pessoa autorizada a responder por ele.",
      },
      {
        key: "manual_assessment",
        icon: ClipboardList,
        title: "Avaliação manual no consultório",
        desc: "A avaliação pode continuar a pré-avaliação ou começar do zero. Em pacientes sem dor, selecione prevenção ou acompanhamento: regiões históricas são opcionais, etapas de dor ficam ocultas e, nas regiões de atenção marcadas, só as perguntas de atividades do dia a dia dos questionários (ex.: SPADI de ombro sem os itens de dor) são aplicadas (na coluna, a escala PSFS de atividades escolhidas pelo paciente); segurança, saúde e questionários escolhidos pelo profissional continuam. Para o paciente que chega sem ter preenchido o link, você cria a avaliação direto no painel — não precisa de e-mail nem cadastro do paciente. Útil também para idosos e pacientes presenciais.",
      },
      {
        key: "red_flags",
        icon: AlertTriangle,
        title: "Triagem automática de Red Flags",
        desc: "O sistema cruza sintomas e responde com alertas de sinais de alarme (neurológicos, viscerais, oncológicos). Em links de clínica e na avaliação manual, a avaliação NÃO é interrompida: o sinal de alarme fica registrado no prontuário/PDF e a hipótese clínica preliminar vem destacada como 'sob ressalva — requer aval médico'. Qualquer terapeuta da clínica pode dispensar a red flag (ex.: paciente com acompanhamento médico ativo) registrando justificativa; o histórico fica visível como 'Dispensada em DD/MM por Dr(a). X'. Em avaliações feitas pelo próprio paciente final (sem profissional), o fluxo continua interrompendo por segurança.",
      },
      {
        key: "agenda_import",
        icon: Camera,
        title: "Importar agenda por foto (IA)",
        desc: "Tire uma foto ou screenshot da sua agenda atual (papel, Trello, planilha, outra plataforma) e a IA OCR cria todos os agendamentos automaticamente. Horário de início e fim são lidos e editáveis antes de importar — compromissos longos (ex.: curso de 8h às 17h) ocupam o período inteiro na agenda.",
      },
    ],
  },
  {
    title: "Prontuário e documentos",
    icon: FileText,
    items: [
      { key: "physiotech_files", icon: FileText, title: "Laudos PhysioTech salvos no prontuário", desc: "Nos acessos liberados ao PhysioTech, o envio do laudo guarda uma cópia permanente do PDF no Aliv.iA, inclusive sem e-mail do paciente. Abra o PDF em Exames complementares ou baixe em Documentos. Cada abertura em Exames complementares verifica novamente sua permissão; uma cópia já baixada não pode ser revogada. A exclusão autorizada em qualquer dessas seções remove o PDF e o bloco clínico do Aliv.iA, sem alterar o exame original no PhysioTech. Ao abrir um paciente ou atualizar seu check-in no PhysioTech, são compartilhadas até 200 sessões de carga dos últimos 35 dias e o ACWR, quando há histórico suficiente. Falhas nesse compartilhamento não impedem o acesso nem o check-in." },
      {
        key: "photo_optimization", icon: ImageIcon,
        title: "Fotos mais leves no prontuário e Studio",
        desc: "Fotos novas são otimizadas antes do envio; PNGs mantêm transparência, documentos originais, assinaturas e importações clínicas não são alterados.",
      },
      {
        key: "compact_record",
        icon: Layers,
        title: "Prontuário compacto e dor por região",
        desc: "Anamnese e saúde geral ficam na mesma faixa; documentos e fotos também. No celular, as faixas deslizam lateralmente, mantendo os atalhos para cada seção. Os mapas de avaliações aparecem lado a lado. A evolução da dor reúne as medidas por região, a legenda e a comparação inicial → atual em um único bloco. Pontuações gerais compartilhadas por várias regiões permanecem identificadas como dor geral, sem inventar medidas regionais. O botão Resumo também mostra alertas clínicos e ressalvas de saúde, com condições, controle e medicação registrados, data e origem. Sinais de alarme anteriores não somem por falta de registro novo; dispensas mantêm a justificativa, sem ações de edição no resumo.",
      },
      {
        key: "patients_home_layout",
        icon: Layers,
        title: "Tela de Pacientes reorganizada",
        desc: "A lista de pacientes ocupa o centro. O link de pré-avaliação da clínica é uma barra em uma linha junto ao título Pacientes, com o endereço parcialmente visível (Padrão ou 60+, copiar e WhatsApp). No computador, a coluna lateral reúne as avaliações sem profissional atribuído, as Ferramentas e a Leitura da semana; no celular, as ferramentas ficam no menu ☰ e a leitura ao fim da lista. Para o fisioterapeuta da equipe, as avaliações a revisar aparecem no filtro Pendentes e na etiqueta Revisar; com Sim em pergunta de segurança, só podem ser marcadas como revisadas depois de abertas. A situação do plano e Instalar o aplicativo ficam no menu superior ☰, sem um segundo selo ao lado do nome.",
      },
      {
        key: "functional_only_assessment",
        icon: Layers,
        title: "Avaliação concluída sem hipótese",
        desc: "A hipótese é opcional. Ao finalizar a avaliação manual sem gerar nem escrever hipótese, ela fica concluída e classificada como \"Avaliação funcional sem hipótese preliminar\", sem aviso de incompleta, com laudo e prontuário liberados; vale também para as já salvas assim. A hipótese pode ser gerada depois pelo prontuário ou escrita ao editar a avaliação. Só continua incompleta a avaliação sem conteúdo clínico (por exemplo, apenas dinamometria importada).",
      },
      {
        key: "patient_files",
        icon: ImageIcon,
        title: "Upload de laudos, exames e fotos",
        desc: "Anexe ressonância, raio-x, exames laboratoriais e fotos de evolução postural diretamente ao prontuário do paciente. Limite de 20MB por arquivo, sem custo adicional de armazenamento.",
      },
      {
        key: "spine_maigne", icon: Activity,
        title: "Estrela de Maigne no prontuário e PDF",
        desc: "Quando registrada na avaliação manual, a Estrela de Maigne aparece junto da ADM, com data, região, nível e observações. Registros anteriores continuam disponíveis. O PDF da avaliação inclui seu exame; o relatório de evolução inclui os exames do período selecionado. A hipótese biomecânica é revisável, sem substituir a triagem de segurança ou o exame neurológico.",
      },
      {
        key: "session_notes",
        icon: FileCheck,
        title: "Notas de sessão",
        desc: "Registre evolução, intervenções e observações clínicas a cada atendimento — com acesso rápido pelo botão \"Registrar evolução\" no topo do prontuário (no celular, botão flutuante). Tudo cronologicamente vinculado ao paciente e visível em PDF se você quiser compartilhar.",
      },
      {
        key: "dated_measurements",
        icon: FileText,
        title: "Novas medidas sem nova avaliação",
        desc: "Nos cards de Mobilidade e de Dinamometria do prontuário, toque em \"Nova aferição\", confira a data e preencha: os testes da última medida já vêm listados. A medida da avaliação e as aferições anteriores continuam guardadas, e \"Evolução por movimento\" mostra o gráfico e a variação da primeira para a última. O PDF da avaliação lista as reaferições abaixo da medida do dia da avaliação, o relatório de evolução inclui essas datas nos gráficos e a impressão clínica, ao ser regenerada, interpreta a evolução das medidas.",
      },
      {
        key: "white_label_pdf",
        icon: Palette,
        title: "PDFs com a marca da clínica",
        desc: "Logo, cor e identidade da clínica aplicados em todos os relatórios gerados. Na seção Dinamometria ou Questionários do prontuário, use Gerar relatório PDF e escolha a data e o instrumento para um relatório separado, incluindo SRS-22r. Exporta somente dados salvos, sem créditos de IA; salve alterações da dinamometria antes de gerar. Na seção Mobilidade articular e flexibilidade, importe fichas de goniometria ou testes de flexibilidade por imagem/PDF (usa créditos de IA). Suas observações clínicas, achados dos testes e questionários complementares (ex.: SRS-22r) guiam a impressão clínica e a hipótese e aparecem no relatório; notas de sessão não entram na impressão clínica.",
      },
      {
        key: "hep_templates",
        icon: FileText,
        title: "Templates reutilizáveis no HEP",
        desc: "Salve programas de exercício como templates personalizados e reutilize em novos pacientes. Inclui templates pré-construídos (ex: progressão de ombro) e templates próprios que você cria e edita. Em clínica, os templates são compartilhados entre toda a equipe. Após aplicar um template, você pode remover exercícios individualmente se houver contraindicação para aquele paciente.",
      },
      {
        key: "studio_carousel",
        icon: Palette,
        title: "Studio: carrosséis e fios de posts",
        desc: "O Studio também pode apresentar um carrossel como uma sequência de posts curtos da marca, com começo, desenvolvimento e conclusão. Cada slide continua com controles próprios para baixar, salvar, editar texto e inverter cores.",
      },
      {
        key: "studio_creative_network",
        icon: Brain,
        title: "Studio: rede criativa da marca",
        // Localized guidance also covers hospitality fit and background-photo shading.
        desc: "O Studio conecta público, cena, problema, explicação, prova e próximo passo antes de escrever. Benefícios e diferenciais ligados à oferta central e aos desejos de cada público têm prioridade sobre funções acessórias. A biblioteca aproveita os públicos e argumentos do kit, mantendo o convite e as provas do mesmo público. Ganchos ativos do tema escolhido circulam com prioridade para os ainda não usados; na hospedagem, a biblioteca não é substituída por poucas frases sobre a casa. Ganchos desativados continuam fora da geração. Para softwares, incluindo Aliv.iA, 90% das peças do lote priorizam o que o produto é e faz, diferenciais e uso prático ligados aos benefícios. Carrosséis contam como uma peça; lotes pequenos arredondam para cima. São usados apenas recursos declarados e do público escolhido, sem inventar capacidades ou autonomia da IA; kits sem fatos suficientes não recebem conteúdo fictício. Nos Diferenciais Aliv.iA, cada arte permanece em uma única funcionalidade e reaproveita argumentos das páginas da marca. Em Criar, as legendas copiadas, baixadas e salvas usam o texto da própria arte, incluindo ajustes manuais, sem acrescentar objeções soltas ou argumentos de outro tema. A escrita natural preserva frases completas; números, intervalos e informações clínicas não passam pela reescrita retórica. Em marcas veterinárias, o texto fala com o tutor e mantém o pet como centro do cuidado. A geração é local, sem créditos extras de IA. Listas e comparações mantêm ideias complementares, sem inventar itens para preencher espaço.",
      },
      {
        key: "studio_offer_ribbon",
        icon: Palette,
        title: "Studio: oferta com faixas diagonais",
        desc: "Em Criar, selecione Oferta / faixas diagonais: faixas cruzadas, título grande e condição comercial em destaque com as cores da marca. O texto utiliza ofertas já declaradas no kit, sem copiar descontos ou datas do modelo de referência. A arte mantém os ajustes de texto, salvamento e download em PNG.",
      },
      {
        key: "studio_ecosystem",
        icon: Layers,
        title: "Studio: Ecossistema de soluções",
        desc: "Na marca Aliv.iA, selecione o modelo Ecossistema de soluções para conectar de três a cinco funcionalidades em uma única jornada. Escolha entre dez cadeias prontas, incluindo monitorização → avaliação funcional → relatório cardiorrespiratório, ou ajuste etapas e ordem. O Studio entrega seis argumentos visuais e um carrossel completo com o mesmo público, promessa e conclusão.",
      },
      {
        key: "studio_cardiorespiratory",
        icon: Activity,
        title: "Studio: jornada cardiorrespiratória",
        desc: "A marca Aliv.iA tem três diferenciais: monitorização com aparelhos, avaliação funcional e análise/relatório. O ecossistema conecta os três com protocolos e referências explícitos. Os textos distinguem envio de prints de conexão automática, reservam a decisão clínica ao fisioterapeuta e explicam que o teste não duplica a carga semanal. Use o novo recorte nos Diferenciais ou escolha a jornada no modelo Ecossistema de soluções.",
      },
      {
        key: "voice_notes",
        icon: Mic,
        title: "Notas de voz na avaliação manual (IA)",
        desc: "Durante uma avaliação manual no consultório, um botão flutuante de microfone permite gravar sua narrativa enquanto examina o paciente — sem interromper o atendimento para digitar. O áudio é processado pela IA (Gemini), transcrito e resumido automaticamente em texto clínico estruturado, salvo na avaliação. O áudio bruto é descartado por privacidade — só o texto permanece. Ganhe tempo real de consulta e tenha um prontuário rico mesmo no atendimento mais corrido.",
      },
      {
        key: "session_dictation",
        icon: Mic,
        title: "Ditar a evolução do paciente por voz",
        desc: "No prontuário, o campo de evolução tem uma barra de gravação anexa: toque em 'Ditar' e fale suas condutas — o texto aparece no campo a cada pausa da fala, exatamente como foi dito. Você escolhe se o ditado entra na evolução ou na observação, pode pausar, continuar e descartar. A mesma barra está disponível ao editar qualquer registro dentro do 'Histórico de evolução'. O áudio nunca é guardado: cada trecho é convertido em texto e descartado, e nada é salvo até você clicar em salvar.",
      },
      {
        key: "comparison",
        icon: TrendingUp,
        title: "Comparativo Antes vs. Depois",
        desc: "Quando há duas ou mais avaliações, o sistema gera um comparativo objetivo de dor, mobilidade e função. Excelente para alta, prestação de contas a convênios e marketing de resultado.",
      },
    ],
  },
  {
    title: "Inteligência clínica (IA)",
    icon: Brain,
    items: [
      {
        key: "ai_diagnosis",
        icon: Sparkles,
        title: "Hipótese clínica preliminar assistida por IA",
        desc: "A IA aplica os frameworks STEPS e D.I.F.I sobre os dados da avaliação e sugere uma hipótese clínica com nível de confiança. Você revisa, ajusta e valida — o raciocínio final é sempre seu.",
      },
      {
        key: "final_hypothesis",
        icon: FileCheck,
        title: "Hipótese clínica preliminar (sobrescrever IA)",
        desc: "Você (owner ou terapeuta da clínica) pode concordar com a hipótese da IA ou sobrescrevê-la com sua própria hipótese clínica preliminar direto no prontuário do paciente ou na visualização da avaliação. A hipótese final aparece em destaque internamente, substitui totalmente a sugestão da IA no PDF entregue ao paciente e no compartilhamento por WhatsApp — a sugestão original da IA fica visível apenas para a equipe, em uma linha discreta. Secretárias não têm permissão para editar (decisão clínica). Editável a qualquer momento, com sincronização imediata em todos os pontos do sistema.",
      },
      {
        key: "treatment_plan",
        icon: Stethoscope,
        title: "Plano de tratamento sugerido",
        desc: "Com base na hipótese clínica preliminar, a IA propõe condutas em fases (educação, controle de dor, ativação, fortalecimento, retorno funcional). Inclui exercícios e progressões.",
      },
      {
        key: "ai_test_suggestions",
        icon: Lightbulb,
        title: "Sugestões de testes na avaliação manual (IA)",
        desc: "Durante a avaliação manual, a IA analisa a anamnese, regiões de dor e questionários preenchidos nas etapas anteriores e sugere 2 a 6 testes clínicos adicionais (ortopédicos, de mobilidade, neurodinâmicos ou funcionais). Clicando em uma sugestão, o teste é inserido automaticamente no campo de testes funcionais como inspiração para o profissional. Com queixa no ombro, o cluster de Michener (Hawkins-Kennedy, Neer, arco doloroso, Jobe e rotação lateral resistida) e o procedimento de modificação de sintomas (SSMP) aparecem sem gerar pela IA; os testes para suspeita de lesão labral (compressão passiva, distração passiva, uppercut e Yergason) entram quando a história traz estalido, tração, arremesso ou instabilidade, ou por um toque. Com dor na região sacroilíaca, glútea ou lombar baixa, abre o cluster de Laslett: quatro testes (distração, thigh thrust, compressão e sacral thrust) marcados como positivo ou negativo, com Gaenslen direito e esquerdo opcional; a leitura segue Laslett et al., 2005 (2 ou mais de 4 testes; 3 ou mais de 6 com Gaenslen), teste não feito não conta como negativo, e o resultado vai para o prontuário e o laudo. São apoio ao raciocínio: o resultado segue como hipótese clínica preliminar.",
      },
      {
        key: "clinical_impression",
        icon: Brain,
        title: "Impressão clínica evolutiva",
        desc: "A impressão clínica gerada ou escrita na avaliação manual aparece no prontuário assim que a avaliação é salva, incluindo os objetivos terapêuticos e as edições do profissional, sem outra geração ou consumo de créditos. Novos dados não substituem a impressão salva automaticamente: use Regenerar quando quiser atualizar a análise. Útil em reuniões de equipe, troca de turno entre fisioterapeutas e laudos para convênio.",
      },
      {
        key: "differential_diagnosis",
        icon: Brain,
        title: "Hipóteses clínicas preliminares concorrentes",
        desc: "Quando a confiança da hipótese da IA é baixa ou moderada, o card da hipótese clínica preliminar (e a etapa de hipótese clínica preliminar da avaliação manual) oferece um botão discreto para gerar 2 a 4 hipóteses concorrentes. Cada uma vem com plausibilidade, por que compete, o que fala contra e discriminadores práticos (testes/perguntas). O profissional pode adotar uma delas como hipótese final, enviar os discriminadores para as observações da sessão e decidir se o bloco entra no PDF. Não aparece em hipóteses de alta confiança.",
      },
      {
        key: "evolution_report",
        icon: TrendingUp,
        title: "Relatório de evolução para alta",
        desc: "Gera um documento comparativo final com ganhos objetivos e narrativa clínica. Antes de gerar, você escolhe o escopo: últimos 30/60/90 dias ou seleção manual das avaliações — quadros antigos não se misturam ao quadro atual. Ideal para alta, prestação de contas e fechamento de pacote.",
      },
      {
        key: "academic_mentor",
        icon: GraduationCap,
        title: "Modo acadêmico e trilhas do Mentor",
        desc: "Estudantes com PRO ativo, parceiros acadêmicos habilitados pelo admin e profissionais PRO podem estudar pelo Agente com /professor, /quiz, /caso, /traduzir e /trilha [tema] [1-5]. As trilhas entregam aulas didáticas por módulo — conceitos, avaliação, hipótese clínica preliminar, tratamento e caso aplicado — com XP por conclusão.",
      },
      {
        key: "evidence_library",
        icon: BookOpen,
        title: "Biblioteca de Evidências por Nicho",
        desc: "Consulte artigos selecionados por nicho dentro do Agente Clínico, com referências bibliográficas, filtros de ano e favoritos. Identificador confirmado não substitui leitura crítica. Disponível para Acadêmico assinante/parceiro acadêmico, PRO e Clínica.",
      },
      {
        key: "ai_credits_control",
        icon: Sparkles,
        title: "Controle de créditos de IA (widget 'Seu uso de IA')",
        desc: "Créditos inclusos por mês: PRO 30 no mensal e 33 no anual; Acadêmico 20 no mensal e 22 no anual (bônus anual de 10%). Clínica: Small 80, Medium 150 e Large 250 no total, compartilhados pela equipe, sem multiplicar por colaborador. Créditos inclusos renovam mensalmente no calendário de Brasília. Parceiros: 25 créditos gratuitos/mês e compra de pacotes permitida. Apenas admin e VIP têm uso ilimitado. Avisos aos 80% e 100% aparecem durante o uso e em Insights. Pacotes: 15/R$39, 30/R$69, 60/R$129, válidos por 12 meses; usados quando os créditos do mês acabam, sem cobrança automática. Na clínica, apenas dono/admin compra; toda equipe usa o saldo. Bloqueios permanecem desligados; quando ativados por categoria no Admin, a falta de saldo abre o aviso com renovação e compra, sem impedir acesso aos registros.",
      },
    ],
  },
  {
    title: "Agenda e equipe",
    icon: Calendar,
    items: [
      {
        key: "shared_agenda",
        icon: Calendar,
        title: "Agenda compartilhada multi-profissional",
        desc: "Proprietário, administrador e secretária veem a agenda completa. Para os demais integrantes, o proprietário, o administrador ou a secretária define em Clínica → Equipe, no selo \"Agenda\" de cada pessoa: só a própria agenda, a agenda dos serviços que opera (um ou mais, ex.: Pilates e Fisioterapia) ou a clínica toda. Cada um sempre vê os próprios atendimentos. Integrantes já cadastrados permanecem com a clínica toda até a mudança. A regra vale para a Agenda e não altera o acesso a prontuários.",
      },
      {
        key: "drag_drop",
        icon: Calendar,
        title: "Drag-and-drop entre dias e horários",
        desc: "Remaneje atendimentos arrastando o card para outro dia ou horário. Funciona com mouse no desktop e com toque no celular (segure o card; para mudar o dia, solte sobre outro dia da faixa da semana).",
      },
      {
        key: "agenda_mobile",
        icon: Calendar,
        title: "Agenda no celular: um dia por tela",
        desc: "No celular a Agenda mostra um dia por vez, com faixa da semana, filtros em gaveta e alternância entre grade e lista.",
      },
      {
        key: "team_roles",
        icon: Users,
        title: "Equipe com permissões (RBAC)",
        desc: "Convide fisioterapeutas e secretárias por e-mail e envie o link direto de cadastro (Copiar link ou WhatsApp, válido por 7 dias) em Convites pendentes. Cada papel vê apenas o que precisa: secretária gerencia agenda; terapeuta vê seus pacientes; dono vê tudo. A secretária pode adicionar, ajustar e remover integrantes da equipe, mas apenas proprietário e administrador concedem, alteram ou removem os papéis de proprietário e administrador.",
      },
      {
        key: "service_types",
        icon: Layers,
        title: "Múltiplos tipos de serviço",
        desc: "Configure Fisioterapia, Pilates, RPG, Avaliação, Acupuntura — cada um com sua duração e cor. A agenda fica organizada visualmente.",
      },
    ],
  },
  {
    title: "Comunicação com o paciente",
    icon: MessageCircle,
    items: [
      {
        key: "chat",
        icon: MessageCircle,
        title: "Chat interno com pacientes",
        desc: "Mensagens diretas dentro do app, sem expor seu WhatsApp pessoal. Histórico fica vinculado ao prontuário.",
      },
      {
        key: "nps_survey",
        icon: Smile,
        title: "Pesquisa de satisfação (NPS) por link",
        desc: "Envie um link público de pesquisa de satisfação para o paciente após o atendimento. As respostas aparecem em Insights → Equipe & Qualidade: NPS, notas de cada pergunta (tratamento, profissional e clínica), pontos de atenção e lista curta de respostas — toque em uma avaliação para abrir as notas e comentários completos dela —, com filtro por período e serviço.",
      },
    ],
  },
  {
    title: "Insights inteligentes (preditivos)",
    icon: Sparkles,
    items: [
      {
        key: "insights_churn",
        icon: AlertTriangle,
        title: "Abandono silencioso (risco de evasão)",
        desc: "Cruza faltas recentes, ausência de próximo agendamento, dor estagnada nos check-ins de prontidão e inatividade — dias sem sessão registrada (agenda concluída ou evolução no prontuário) e sem check-in. A inatividade total pesa mais no score porque costuma preceder o abandono. Diário de dor e mensagens internas não entram: poucos pacientes usam esses canais. Cada paciente mostra os motivos e os dias sem atividade. Lista com rolagem interna, descarte por paciente e restauração; dono/admin pode descartar para a equipe.",
      },
      {
        key: "insights_flareup",
        icon: Activity,
        title: "Flare-up e sobrecarga",
        desc: "Cruza a dor informada nos check-ins de prontidão com a carga de treino. Agudização (flare-up) considera o último check-in (em até 3 dias): dor 7 ou mais é sempre sinalizada como risco alto; subida de 2 pontos ou mais sobre a média dos 7 dias anteriores só conta quando a dor chega a 5 ou mais (2 → 4 é oscilação esperada); dor que subiu ontem e não cedeu hoje também entra. O card também mostra ACWR (carga aguda ÷ crônica, ideal 0,8-1,3) e quedas de prontidão. Agudização combinada com ACWR acima de 1,3 eleva o caso a risco alto. A mesma regra orienta a conduta do dia no prontuário e a orientação que o paciente recebe ao responder o check-in.",
      },
      {
        key: "insights_reassessment",
        icon: FileCheck,
        title: "Reavaliação programada",
        desc: "Lista pacientes há 28+ dias sem avaliação concluída ou com 8+ evoluções desde a última — reavaliar documenta progresso e atualiza o plano.",
      },
      {
        key: "insights_steps",
        icon: TrendingUp,
        title: "Degrau do STEPS",
        desc: "Mostra o degrau do STEPS de cada paciente em tratamento e há quantas semanas ele está nesse degrau. O STEPS tem 6 degraus (controle de dor e inflamação; reparo e cicatrização tecidual; mobilidade e flexibilidade; força e controle motor geral; força e controle específico; retorno à atividade e alta) e a fase opcional \"Acompanhamento e prevenção\", que não conta como degrau parado. Quem passa de 4 semanas no mesmo degrau aparece destacado. A equipe clínica escolhe o degrau pelo selo STEPS ao lado do nome do paciente, no topo do prontuário, ou tocando no paciente neste insight, sempre com confirmação e sem ativar o controle de carga; pode avançar, voltar ou pular degraus, e nada muda sozinho. A secretária vê o degrau, mas não o altera. O paciente vinculado vê o degrau em Minha Evolução com nome simples (por exemplo, \"Ganho de força · 4/6\"), sem prazo. As fases do macrociclo ficam internas e apenas sugerem o degrau equivalente. Degraus com o aviso \"revisar\" foram migrados automaticamente do macrociclo e aguardam confirmação. O histórico de mudanças fica no seletor, visível só à equipe. A Alta encerra o plano e também aparece no Resumo do prontuário.",
      },
      {
        key: "insights_reactivation",
        icon: Heart,
        title: "Reativação de inativos",
        desc: "Ex-pacientes com 2+ atendimentos registrados (agenda concluída ou evolução no prontuário), último entre 30 e 180 dias atrás e sem retorno agendado — contatos já inativos que valem uma abordagem de reconquista, com atalhos para agendar ou mandar mensagem.",
      },
      {
        key: "insights_team",
        icon: Users,
        title: "Retenção por profissional",
        desc: "Para cada profissional ativo da equipe: pacientes únicos atendidos, atendimentos concluídos e taxa de faltas nos últimos 30 dias — mostra quem segura a carteira e quem precisa de apoio.",
      },
      {
        key: "insights_management",
        icon: Filter,
        title: "Insights por categoria e métricas de gestão",
        desc: "Compromissos pessoais cinza permanecem na Agenda, mas não contam em nenhuma métrica dos Insights, incluindo ocupação, faltas, receita, metas e equipe.",
      },
      {
        key: "insights_funnel",
        icon: Filter,
        title: "Conversão avaliação → agenda",
        desc: "Novos pacientes avaliados nos últimos 90 dias, com e sem atendimento confirmado na agenda desde a avaliação, e quantos já compareceram. Reavaliações, faltas, cancelamentos, compromissos e agendamentos de avaliação não contam como conversão. Disponível na clínica e no PRO, com dados separados e sem créditos de IA.",
      },
      {
        key: "insights_concentration",
        icon: PieChart,
        title: "Concentração da carteira",
        desc: "Participação dos 5 pacientes mais frequentes no total de atendimentos (90 dias). Acima de 60% indica dependência alta de poucos pacientes — diversificar reduz o risco de receita.",
      },
      {
        key: "insights_discharge",
        icon: FileCheck,
        title: "Predição de alta",
        desc: "Estimativa de sessões restantes até a alta combinando dor nos check-ins (peso 40), fase do plano STEPS (30), progresso de carga (15) e prontidão atual (15), com os fatores visíveis por paciente. Ajuda a planejar pacotes, organizar agenda e antecipar conversas com o paciente.",
      },
      {
        key: "insights_adherence",
        icon: Heart,
        title: "Score de adesão (0-100) por paciente",
        desc: "Combina exercícios concluídos, consistência dos check-ins de prontidão e comparecimento em um único score. Mensagens não entram — poucos pacientes usam esse canal. Inclui pacientes sem e-mail pelos check-ins ligados ao ID, com busca de todos os pacientes. Check-ins dos últimos 60 dias mantêm o paciente na lista e o score usa os últimos 14 dias; canais sem dados não reduzem o score.",
      },
      {
        key: "insights_benchmark",
        icon: TrendingUp,
        title: "Benchmarking anônimo entre clínicas",
        desc: "Compara seus indicadores (no-show, ocupação, avaliações/mês, tempo até alta) com a média de clínicas de porte semelhante. Os dados de outras clínicas são sempre anônimos.",
      },
      {
        key: "insights_revenue",
        icon: CreditCard,
        title: "Meta de receita + simulador 'what-if'",
        desc: "Defina sua meta mensal e o valor médio da sessão. O simulador mostra quanto a clínica ganharia ao reduzir no-show ou aumentar a ocupação em X pontos percentuais.",
      },
    ],
  },
  {
    title: "Engajamento e retenção",
    icon: Heart,
    items: [
      {
        key: "notification_center",
        icon: Bell,
        title: "Central de notificações por perfil",
        desc: "Em Minha conta → Notificações cada pessoa escolhe o que recebe no celular. Quem atende (dono, terapeuta, secretaria) tem a lista clínica completa: novas avaliações e reavaliações pelos links da clínica, mensagens e ligações, red flags, questionários e exercícios concluídos, assinatura e cobrança. Quem usa o Aliv.iA apenas como paciente vê uma lista própria — tratamento e exercícios, minha avaliação, mensagens do fisioterapeuta e pagamentos. Profissionais que também se acompanham como pacientes têm os dois blocos separados, então desligar um não desliga o outro.",
      },
      {
        key: "pain_diary",
        icon: BookOpen,
        title: "Check-in diário, protocolo de crise e aviso de dor que não cede",
        desc: "O paciente vinculado responde o check-in de prontidão (a dor na região tratada precisa ser arrastada; escala parada não vale como nota) e passa a ver os gráficos das próprias notas (7, 15 ou 30 dias). A orientação do dia não é exibida ao paciente acompanhado: a conduta é do fisioterapeuta. Dor 7 ou mais é sempre sinal vermelho e chega à conduta do dia e ao alerta de agudização; sono abaixo de 6 e dor muscular de 6 ou mais no check-in de hoje também entram na Conduta do dia. No vermelho, e na aba Hoje, ele encontra o botão “Estou em crise de dor”, com um roteiro fixo de alívio para 24 a 48 horas. Se a dor ficar em 7 ou mais em 4 dias da semana sem começar a cair, o paciente é orientado a avisar o fisioterapeuta antes da próxima sessão. O antigo Diário de dor foi retirado; os registros antigos seguem no histórico de evolução.",
      },
      {
        key: "exercise_program",
        icon: Sparkles,
        title: "Programa de exercícios em casa (HEP)",
        desc: "Monte ou revise o HEP proposto pelo Agente com vídeos, séries, repetições e frequência. O resumo estima intensidade e séries semanais efetivas por região: força ×1, estabilização/propriocepção ×0,5; mobilidade/flexibilidade não entram nessa conta. Em cada exercício, escolha o esforço Leve, Moderado ou Intenso (padrão Moderado): é essa escolha que define a intensidade, não as repetições nem o tempo de isometria. Cada salvamento guarda uma versão: ao criar, o resumo compara com o programa anterior do mesmo cadastro; ao editar, com a versão salva anterior (região, minutos, esforço alvo e exercícios que entraram ou saíram). O aviso por região só aparece acima de 10% e de pelo menos 3 séries semanais efetivas. Editar não apaga o checklist já marcado pelo paciente. Escolha fisioterapia, academia ou outro esporte. Ao salvar, a dose planejada atualiza as sessões futuras do microciclo vinculado; sessões passadas são preservadas. O esforço alvo é estimado, entre 5 e 9: a resposta real vem do paciente pelo check-in. A decisão de ajustar continua com o fisioterapeuta. Os botões de copiar e enviar usam cartões próprios para Programa de exercícios, Pré-avaliação, Reavaliação e Check-in. Ao criar o HEP, o link com imagem fica pronto antes da tela de compartilhamento. No WhatsApp, mantenha a criação de prévias ativada e espere o cartão aparecer antes de enviar; links diretos antigos podem exibir a imagem geral do site.",
      },
      {
        key: "white_label_brand",
        icon: Palette,
        title: "White-label completo",
        desc: "Nome, logo e cor da clínica no painel, nos relatórios de avaliação/evolução, cardiovascular e microciclo, e nos links de pré-avaliação, reavaliação, check-in, questionários e HEP. A identidade institucional tem prioridade sobre a marca pessoal; o profissional responsável permanece identificado. O paciente vê a sua marca em todos os pontos de contato.",
      },
      {
        key: "data_export",
        icon: Archive,
        title: "Exportar todos os dados (.zip) — backup & LGPD",
        desc: "No painel do proprietário, um clique gera um arquivo .zip completo com pacientes, avaliações, agendamentos, notas profissionais, notas de voz e índice de documentos/fotos (links seguros válidos por 1 hora). Você escolhe exatamente quais categorias incluir para reduzir o tamanho do arquivo. Garante portabilidade total dos dados da clínica (LGPD/CFF), backup secundário independente da plataforma e tranquilidade jurídica: os prontuários são SEUS, sempre exportáveis.",
      },
      {
        key: "data_import",
        icon: Archive,
        title: "Importar dados externos com revisão",
        desc: "Em Minha Conta ou Gestão da clínica, importe CSV/TSV, TXT tabular, JSON, XML ou ZIP Aliv.iA. Categorias combinadas separa cadastro, avaliações e evoluções por blocos de colunas ou por categoria da linha, com mapeamento revisável. Confira quantidades, datas, vínculos e todas as pendências; campos desconhecidos exigem decisão explícita. Evoluções ainda precisam de e-mail real do paciente; códigos externos não substituem esse vínculo. Até 20MB por arquivo, 50 tabelas, 50.000 linhas por tabela e 100 lotes menores por operação, também limitados pelo tamanho do conteúdo. Cadastros vêm antes do histórico. Conflitos de identificação bloqueiam os registros envolvidos. Importação parcial exige confirmação; lotes com erros interrompem os seguintes. Reenvios idênticos recuperam lotes concluídos sem duplicá-los. Desfazer em 24h restaura mesclagens e remove os criados; alterações posteriores bloqueiam a operação inteira. ZIP não restaura anexos, tratamentos, mensagens ou permissões. Não há compatibilidade universal ou integração FisioSoft validada.",
      },
      {
        key: "all_inclusive",
        icon: Shield,
        title: "Tudo incluso, sem custo por atendimento",
        desc: "Tratamentos, IA, armazenamento e funcionalidades não geram custo adicional. Você paga uma única assinatura mensal/anual por porte de clínica.",
      },
    ],
  },
];

const faqKeys = [
  {
    q: "O que o paciente (ou a família) vê quando a equipe libera uma avaliação 60+?",
    a: "No painel dele, em Minha Evolução, a avaliação liberada abre organizada como o prontuário e o laudo: quedas no ano, TUG, sentar e levantar, preensão e SARC-F com a referência; as medidas da consulta (equilíbrio por posição e pressão deitado e em pé); a síntese por domínio, sem os domínios que não têm dado; a dinamometria; e a avaliação clínica escrita pela equipe, recolhida, com o aviso de que é um texto técnico. O mesmo bloco aparece para a equipe na aba Resumo da avaliação. Na aba Hoje do paciente, a última avaliação liberada aparece em resumo (fase do tratamento, síntese funcional e indicadores da primeira página do laudo), mesmo sem controle de carga ativo; avaliação não liberada nunca aparece. O PDF baixado pelo paciente em avaliações da clínica ainda sai no formato anterior, sem o emissor; envie o relatório emitido pela equipe quando precisar do documento completo.",
  },
  {
    q: "A equipe da clínica precisa de PRO ou CREFITO cadastrado para usar a clínica?",
    a: "Não. A trava de cadastro profissional pendente vale só para quem assina o PRO autônomo antes de informar CREFITO ou modo Acadêmico. Na clínica, a equipe usa avaliações, links institucionais e prescrição de exercícios normalmente, conforme a função de cada um.",
  },
  {
    q: "Os pacientes da clínica aparecem no PRO autônomo?",
    a: "Não. Pacientes, agenda, evoluções, programas de exercícios e conversas do agente ficam separados pelo perfil selecionado. Atribuir um paciente da clínica a um fisioterapeuta não o transforma em paciente particular. Consulte os registros no perfil da clínica; o histórico é preservado.",
  },
  {
    q: "Posso editar a dose planejada sem apagar a sessão realizada?",
    a: "Sim. No Microciclo da semana, toque no lápis da sessão para ajustar a duração e o sRPE alvo. Salvar atualiza o microciclo e a comparação planejado × percebido, mantendo a carga percebida e os dados da sessão realizada. A data e a frente da sessão permanecem iguais.",
  },
  {
    q: "Posso criar atendimentos que se repetem?",
    a: "Sim. Ao criar um atendimento, use o campo \"Não se repete\" para escolher toda semana, dias escolhidos, a cada 2 semanas ou todo mês, e quando termina (após N sessões ou em uma data; máximo de 60 sessões ou 6 meses). Horários simultâneos são permitidos: a série é criada mesmo que outro paciente já esteja no mesmo horário (o aviso informa quantas datas dividem o horário). Só é pulada a data em que o mesmo paciente já estava agendado nesse horário com o mesmo profissional. Na importação por print, o seletor \"Repetir os selecionados\" aplica a repetição a todos os marcados. Ao excluir, escolha \"Só este\" ou \"Este e os seguintes\"; sessões realizadas são mantidas. Se você trocar o serviço de um agendamento (por exemplo, de Fisioterapia para Pilates) e o paciente tiver outros em aberto, a Agenda pergunta se a troca vale só para aquele, para todos os próximos em aberto ou para as datas que você escolher; sessões realizadas, faltas e cancelamentos não são alterados.",
  },
  {
    q: "A prontidão é respondida a cada atividade?",
    a: "Não. Há uma resposta de prontidão/PSR por paciente por dia. Ao reabrir o check-in, as notas salvas ficam bloqueadas; Ajustar respostas de hoje edita a mesma resposta. Cada sessão tem sua própria carga percebida. Se uma sessão não tem duração planejada, o microciclo mostra a carga percebida sem inventar dose alvo nem classificar subdose ou superdose. Uma sessão já respondida fica marcada como registrada no check-in.",
  },
  {
    q: "Como cruzar a recuperação (PSR) com a carga realizada?",
    a: "Em Carga e prontidão, o gráfico reúne barras da carga diária (soma de duração × PSE em todas as frentes) e uma linha da Percepção de recuperação (PSR), nota de 1 a 10 do primeiro item do check-in. PSR não é o índice composto de prontidão. Exibe 7 dias e compara a carga aguda com os 7 dias anteriores e com a média semanal de 28 dias, quando há histórico suficiente. A leitura destaca PSR pelo menos 2 pontos abaixo/acima da média pessoal de ao menos 3 respostas anteriores, coincidindo com aumento/redução de carga. São critérios descritivos, não cortes diagnósticos nem correlação estatística: recuperação pode ser relatada antes do treino, e registros ausentes não significam descanso. Considere sono, sintomas, plano e avaliação profissional; não há ajuste automático nem custo de IA. As notas anteriores à mudança do rótulo foram respostas de prontidão para treinar e devem ser interpretadas nesse contexto.",
  },
  {
    q: "Como ler os totais da semana e a dose com sessões ainda pendentes?",
    a: "O total planejado inclui toda a semana; o total real soma o sRPE registrado até hoje, incluindo treinos extras. A classificação e o gráfico comparam apenas sessões já realizadas e respondidas. Por frente, o selo informa quantas sessões sustentam a leitura: Dose certa (1/2 sessões semanais) significa uma resposta de duas sessões planejadas, não que a semana inteira já foi cumprida. Subdosado (1/2 sessões semanais) permite revisar as próximas sessões da mesma frente, conforme tolerância e prontidão, sem compensação automática. Sessões futuras ou sem resposta não viram subdose; o paciente pode responder até 7 dias depois. Essa comparação não gera notificação no celular.",
  },
  {
    q: "Como funciona o controle de carga (sRPE) e a comparação entre dose planejada e percebida?",
    a: "Na seção \"Periodização e carga\" do prontuário, duração da sessão × RPE de 0 a 10 gera a carga da sessão, que alimenta carga aguda (7 dias), crônica (média de 28 dias) e ACWR. O paciente responde pelo check-in; o profissional também pode registrar a sessão monitorada. O preparador planeja duração e esforço alvo por frente. A comparação usa somente sessões já realizadas e respondidas: 320 planejado e 280 percebido dão razão 0,88 (subdosado); entre 0,90 e 1,10 é dose certa; acima de 1,10, superdosado. Os totais da semana ficam separados dessa comparação parcial, que traz a quantidade respondida/planejada. Os desvios aparecem no prontuário, sem notificação no celular. O cálculo é local e determinístico, sem créditos de IA; a decisão de ajustar é sempre do terapeuta responsável.",
  },
  {
    q: "Qual a diferença entre a dose do HEP e o link do preparador? Como as duas se relacionam?",
    a: "As duas alimentam o mesmo microciclo, por caminhos diferentes. O HEP calcula a dose de baixo para cima: cada exercício soma por região (séries × repetições ou tempo isométrico × carga), com força contando integral, estabilização/propriocepção pela metade e mobilidade/flexibilidade fora da conta — ao salvar ou editar o programa, a dose recalcula e atualiza as sessões futuras do microciclo com duração, esforço alvo e domínio (fisioterapia, academia ou outro esporte). O link do preparador planeja de cima para baixo: sessão por sessão, com frente, duração e esforço alvo, sem acesso ao prontuário clínico. O paciente relata o esforço real pelo check-in; o sistema cruza os dois na régua de dose (0,90–1,10 = dose certa) e alimenta a carga aguda/crônica e o ACWR. Em resumo: o HEP deriva a dose dos exercícios; o preparador prescreve a dose total da sessão — ambos convergem no mesmo calendário. Na frente do prontuário, as listas mostram só os últimos 3 dias (agrupadas por dia) e os gráficos os últimos 7 dias corridos; o histórico completo, sem nada apagado, fica em \"Ver histórico\" (abre nos últimos 45 dias).",
  },
  {
    q: "Posso lançar eu mesmo os dados do monitor cardíaco do paciente?",
    a: "Sim. No prontuário, em Carga e prontidão, use \"Lançar sessão monitorada\". Envie um print do app do monitor (cinta, relógio ou oxímetro) para a IA ler, ou digite duração, PSE, FC média e máxima, minutos por zona e SpO₂. O sistema mostra duas cargas: sRPE (duração × PSE) e TRIMP (minutos em cada zona de FC × peso 1 a 5). Se o paciente também fizer check-in da mesma data e frente, tudo vira uma sessão só, sem contar duas vezes no ACWR: vale a sua PSE, e a dele fica registrada como percepção do paciente.",
  },
  {
    q: "Como registro os testes funcionais cardiorrespiratórios (TSL, TC6M, degrau)?",
    a: "No prontuário, abra o card recolhido \"Avaliação cardiorrespiratória (testes funcionais)\", abaixo de \"Sessão monitorada\". Escolha TSL 1 min, caminhada de 6 min ou degrau de 6 min e preencha repouso, pico e recuperação, com Borg de falta de ar e de cansaço nas pernas. O laudo mostra o % do previsto (TC6M pela equação brasileira; TSL e degrau pelo valor da tabela que você informar), alertas de SpO₂ e de recuperação da FC e o padrão limitante sugerido, sempre como sugestão. Se já lançou o teste como sessão monitorada (print ou digitação), escolha essa sessão no formulário e a FC máxima, a SpO₂ mínima e a FC após 1 min entram sozinhas, sem redigitar. O teste não soma na carga semanal. Os botões \"Ficha\" copiam um link com instruções e critérios de parada. Os testes do período aparecem nos relatórios cardiovasculares técnico e do paciente.",
  },
  {
    q: "Como os relatórios cardiovasculares se adaptam a atletas e ativos?",
    a: "Para atletas e saudáveis/ativos, os PDFs priorizam resposta ao esforço, recuperação e pontos a revisar. Exibem cobertura de FC/zonas e comparações descritivas; a OMS permanece como contexto secundário de saúde geral. Recuperação exige protocolos comparáveis; ritmo/FC e potência/FC não comprovam condicionamento, e o modelo 80/20 não é obrigatório. Alertas e testes funcionais são preservados. No prontuário, abra \"Análise cardiovascular e relatório\" e escolha 4, 8 ou 12 semanas. Você vê os minutos aeróbios por semana comparados à meta da OMS (150 min moderados; 1 min vigoroso vale 2), o tempo em cada zona de FC, as sessões acima do teto do perfil, a recuperação da FC no 1º minuto (queda de até 12 bpm é sinal de atenção, Cole 1999), a coerência entre esforço percebido e resposta cardíaca, a eficiência (metros por batimento ou watts por bpm) e a FC ao acordar. Para atleta e saudável/ativo, mostra a distribuição de intensidade frente ao modelo 80/20; para hipertenso, cardiopata e sedentário, o % de sessões dentro da zona prescrita (SBC 2020, ACSM). Para enriquecer, informe na sessão monitorada a FC 1 min após o esforço, a distância ou a potência; no card do teto, marque \"Usa betabloqueador\" para guiar pela PSE. Os botões geram o relatório técnico em PDF (com tabela de sessões, ressalvas e referências) e a versão do paciente em linguagem simples, que pode ser enviada pelo celular. A interpretação é feita por regras fixas, sem créditos de IA, e é sempre sugestão, não diagnóstico. A análise abre em uma janela separada, sem expandir gráficos no prontuário. Os relatórios equilibram conquistas e pontos a acompanhar, reconhecendo sessões e minutos realizados mesmo abaixo da referência da OMS. A versão do paciente começa valorizando o esforço e propõe próximos passos graduais com o fisioterapeuta, sem ocultar alertas nem presumir inatividade em semanas sem registro. Abra o ícone i no cabeçalho da análise para consultar públicos, FC máxima, teto versus zona-alvo, PSE/RPE e escalas Borg, metas e adaptações (VO₂máx e mitocôndrias). Referências iniciais do app: atleta 90%, saudável/ativo 85%, sedentário 75%, hipertenso controlado 70%, cardiopata 65% e pneumopata/DPOC 70% da FC máxima estimada. Não são limites universais de segurança nem metas a alcançar; tetos manuais são preservados. Em isquemia documentada no teste, considerar pelo menos 10 bpm abaixo do limiar, respeitando o laudo. Em pneumopatas, dispneia e alvo individual de SpO₂ são essenciais: FC e PSE global não confirmam sozinhas a prescrição respiratória. Os relatórios incluem essas ressalvas e orientações por perfil; não medem VO₂máx ou mitocôndrias. O teto de frequência cardíaca consulta a data de nascimento do cadastro e as condições e medicações do registro de saúde mais recente (avaliação ou Saúde geral). As ressalvas aparecem mesmo sem nascimento. Sem idade, não se inventa teto em bpm; o teto manual e o perfil escolhido pelo profissional são preservados. Hipertensão declarada não comprova controle.",
  },
  {
    q: "Um paciente lembrou de informações depois da avaliação. Como adiciono sem refazer tudo?",
    a: "No prontuário, no bloco \"Informações adicionais\" (abaixo da impressão clínica), qualquer terapeuta da clínica pode escrever o adendo ou gerar um link exclusivo daquela avaliação para o próprio paciente complementar (cirurgias, exames, medicação, o que piora/alivia). O adendo chega marcado como \"não interpretado\" e notifica a equipe. Se mudar o raciocínio, clique em \"Reinterpretar avaliação\": a IA reprocessa a avaliação original somada às novas informações e atualiza hipótese e impressão clínica, guardando a versão anterior. Se for irrelevante, não clique — nada é consumido e o texto fica registrado no prontuário e no PDF.",
  },
  {
    q: "Qual questionário de joelho o sistema aplica: KOOS, IKDC, VISA-P ou Kujala?",
    a: "Apenas um por avaliação, para não repetir perguntas sobre a mesma região. IKDC quando há torção, lesão de ligamento ou menisco, instabilidade ou pós-operatório dessas lesões. VISA-P quando o relato cita o tendão patelar, ou quando a dor é só na frente do joelho, sem torção nem inchaço, em atleta com menos de 55 anos. Kujala quando o relato cita dor femoropatelar, condromalácia ou instabilidade da patela, e nas demais dores só na frente do joelho, sem torção, em pessoa com menos de 55 anos. KOOS nos demais casos e na artrose. Na reavaliação o instrumento anterior é repetido para comparar a evolução. Na avaliação manual o sistema sugere e você pode trocar na etapa de questionários; no link enviado ao paciente segue o instrumento que você escolheu.",
  },
  {
    q: "Como aplico o ACL-RSI na reabilitação do LCA?",
    a: "O ACL-RSI mede a prontidão psicológica para voltar ao esporte (12 perguntas de 0 a 100) e é opcional. Ele se soma ao questionário de função do joelho, sem substituí-lo. Na avaliação manual, quando o relato cita o LCA, ele aparece em Questionários complementares; se só o joelho estiver marcado, toque em \"Reabilitação de LCA? Incluir ACL-RSI\". Use \"Aplicar agora\" para responder com o paciente ou \"Aplicar depois\" para incluir no link dos questionários. Na reavaliação por link, marque \"Retorno ao esporte após LCA (ACL-RSI)\" ao configurar as etapas. O resultado vai de 0 a 100 (quanto maior, maior a prontidão), aparece no prontuário em Questionários complementares e não libera o retorno ao esporte sozinho: é um critério entre os demais.",
  },
  {
    q: "Como aplico o SRS-22r (escoliose / coluna torácica)?",
    a: "O SRS-22r é um questionário complementar validado no Brasil sobre o impacto da condição da coluna nas atividades diárias (22 itens, 1–5, maior = melhor). Fica nos \"Questionários complementares\": a IA o sugere quando a anamnese cita escoliose, cifose, coluna torácica, colete ou artrodese, e você pode aplicá-lo manualmente ou enviar por link. O resultado mostra média geral e domínios Função, Dor, Autoimagem, Saúde mental e Satisfação; domínios com média abaixo de 3 são destacados. Não há ponto de corte universal: use como linha de base e reaplique para acompanhar.",
  },
  {
    q: "Como aplico o FABQ-Brasil (medo-evitação / catastrofização) na clínica?",
    a: "O FABQ-Brasil é um questionário complementar do domínio Psicossocial (yellow flags): não depende de região corporal, e sim do perfil do paciente. Fica no painel de \"Questionários complementares\" da avaliação manual e da avaliação pelo link institucional. A IA o sugere em dor persistente (> 3 meses), mecanismo nociplástico/sensibilização central, dor de alta intensidade ou relatos de medo de mover, recidiva e afastamento do trabalho — e qualquer terapeuta da equipe também pode aplicá-lo manualmente, na versão completa (16 itens). Em uma nova avaliação, o profissional pode reaplicar o questionário para comparar as subescalas Atividade Física (0–24, corte ≥ 15) e Trabalho (0–42, corte ≥ 34); os resultados ficam no prontuário, saem no PDF e orientam a IA a priorizar educação em dor e exposição gradual em vez de carga agressiva.",
  },
  {
    q: "Onde ficam as comorbidades (hipertensão, diabetes, cardiopatia) e a medicação contínua do paciente?",
    a: "São perguntas obrigatórias da anamnese em todos os fluxos — avaliação manual, autoavaliação básica/premium e avaliação pelo link institucional da clínica. Ficam no prontuário do paciente, saem em todos os relatórios em PDF e são enviadas ao raciocínio clínico da IA, que adapta a dosagem dos exercícios e sinaliza precauções (evitar Valsalva e isometrias intensas na hipertensão/cardiopatia, cuidados com pé diabético, liberação médica antes de alta intensidade).",
  },
  {
    q: "Preciso confirmar meu email para começar a usar?",
    a: "Não. Ao se cadastrar, você entra direto no painel — sem esperar email de confirmação. Isso evita atrasos em provedores que costumam filtrar nossos emails. Você ainda pode usar normalmente recuperação de senha e receber notificações no email cadastrado.",
  },
  {
    q: "Como emito um relatório fisioterapêutico livre (convênio, médico, encaminhamento)?",
    a: "No prontuário do paciente, toque em 'Mais' (3 pontinhos) → 'Relatório fisioterapêutico'. Escolha um modelo, edite o texto e gere o PDF com a marca da clínica. Em Minha conta → Identificação nos relatórios da clínica, informe nome completo e conselho/número quando houver. Dono/admin também podem editar esses dados na Equipe pelo lápis. A assinatura é cadastrada pelo próprio colaborador em Minha conta → Assinatura digital. Aceita assinatura e carimbo juntos em PNG ou JPG, com recorte das margens vazias e proporção preservada no PDF. O emissor não é substituído pelo dono por faltar conselho.",
  },
  {
    q: "Como cancelo, retomo ou mudo minha assinatura da clínica para anual?",
    a: "Direto no app: Minha Conta → seção 'Assinatura e cobrança' → card 'Minha assinatura'. Ali aparecem plano, valor, status e data da próxima cobrança, e você pode cancelar (o acesso continua até o fim do período já pago), desfazer um cancelamento agendado, mudar de mensal para anual (com crédito proporcional) ou abrir o portal do Stripe para trocar cartão e baixar recibos. Não precisa acionar o suporte — toda alteração é registrada e a equipe Aliv.iA é avisada na hora.",
  },

  {
    q: "Como funciona o trial de 15 dias?",
    a: "Informe e-mail, WhatsApp e CNPJ válido (MEI também é aceito). Os dados e o plano ficam guardados temporariamente nesta aba: se já tem conta, entre com o e-mail preenchido; se não tem, cadastre nome e senha, confirmando o e-mail. Após entrar, o teste é ativado automaticamente e abre o painel da clínica, sem redigitar os dados ou esperar um e-mail. São 15 dias sem cartão e 20 créditos de IA compartilhados pela equipe. Ao terminar, o aviso no painel apresenta os planos mensal e anual; dono/admin escolhe o plano e segue diretamente ao pagamento seguro do Stripe, sem passar pela página de apresentação. A clínica, a equipe e os prontuários ficam guardados por mais 7 dias após o fim do teste; sem assinatura nesse prazo, os dados da clínica são excluídos definitivamente. O lembrete aparece ao ativar o teste, no 14º dia e ao encerrar. Durante o teste, o botão de assinatura também permite consultar os planos no painel. Na página da clínica, 'Ver planos' leva aos valores.",
  },
  {
    q: "Como faço para migrar minha agenda atual para o Aliv.iA Clinic?",
    a: "Use a importação por foto (IA OCR): tire uma foto ou screenshot da sua agenda atual — papel, Trello, planilha, Google Agenda ou qualquer outra plataforma — e a IA cria todos os agendamentos automaticamente. Em menos de 1 minuto sua agenda está pronta.",
  },
  {
    q: "Quem da minha equipe consegue ver o quê?",
    a: "Você define papéis: Dono(a) vê tudo (financeiro, equipe, todos os pacientes); Secretária gerencia agenda e cadastros, mas não vê prontuário clínico; Fisioterapeuta vê apenas seus próprios pacientes e a agenda da clínica.",
  },
  {
    q: "Posso adicionar estudantes de fisioterapia como estagiários na minha clínica?",
    a: "Sim. Estudantes ativam o modo 'Acesso Estudante — Aliv.iA Acadêmico' em Minha Conta (informam nome, instituição e período) e ficam isentos do CREFITO. Ao adicioná-los à equipe, escolha o papel 'Estagiário (Acadêmico)' no seletor — ele tem as mesmas permissões do Fisioterapeuta (acesso a pacientes, prontuários, agenda e documentos), mas deixa claro para a equipe que aquela pessoa é um aluno em formação. Todos os PDFs gerados por esse estagiário saem com o selo 'Aliv.iA Acadêmico · Instituição · Período' no lugar do CREFITO. O estagiário não aparece na busca pública do marketplace e segue usando o link institucional da clínica como qualquer outro membro.",
  },
  {
    q: "Preciso enviar o link de pré-avaliação institucional ou posso usar meu link pessoal?",
    a: "Em modo Clínica, a equipe deve usar sempre o link institucional da clínica. Isso garante que o paciente seja vinculado ao prontuário compartilhado da clínica e não ao perfil pessoal do profissional. Evita também uso indevido dos recursos da clínica para pacientes particulares.",
  },
  {
    q: "O que vale para todos os laudos (plano, mobilidade em graus e termo)?",
    a: "Em qualquer avaliação manual, a última etapa tem Plano · opcional: fase, até cinco metas com o teste que mede cada uma, encaminhamentos e data de reavaliação. Quando a avaliação tem achados que podem virar meta (teste 60+ fora da referência, queda no ano, barreiras em casa, dor, questionário, diferença de mobilidade ou de força), o Plano mostra os objetivos sugeridos com o valor medido: nenhum vem marcado, só os que você marcar entram no plano e no relatório, e o texto pode ser editado. O valor ao lado do teste é lido da avaliação na hora de emitir. Com metas preenchidas no Plano, os objetivos genéricos da impressão clínica ficam ocultos no laudo e no resumo, sem apagar o histórico; sem metas preenchidas, continuam disponíveis. Na aba Hoje do paciente, as metas escolhidas aparecem em \"O que estamos trabalhando\", sem números. A impressão clínica gerada passa a abrir com o perfil do cadastro (idade exata, ocupação, escolaridade, estado civil, com quem mora e naturalidade), usando só o que estiver preenchido, e lê estado geral, ausculta, cômodos, Katz, Lawton e MEEM quando registrados. O campo do teste sugere o que foi medido nesta avaliação (questionários, mobilidade e força com valor registrado) e aceita texto livre; a fase anotada não altera o degrau STEPS do paciente. Nos laudos e na impressão clínica, a diferença entre os lados na mobilidade aparece na unidade da medida (graus), sem percentual; o percentual continua na força. A força é lida da tabela de dinamometria: com tentativas registradas saem média, melhor valor e quantidade; com um valor só, o texto não supõe o número de tentativas. O laudo e o relatório de evolução emitidos por profissional fecham com o termo \"Texto organizado com apoio da Aliv.iA e revisado pelo fisioterapeuta responsável. A decisão clínica é do profissional.\" Textos já gerados não mudam sozinhos; as telas e o inclinômetro seguem como estavam.",
  },
  {
    q: "Como funciona o laudo 60+ e onde anoto o plano?",
    a: "Para avaliações com dados 60+, a primeira página prioriza a síntese funcional, quedas no ano, TUG, sentar e levantar, preensão e SARC-F. No equilíbrio, registre só as posições que testar, em qualquer ordem (não conseguiu manter: 0 s; não testou: em branco); o laudo e o prontuário mostram cada posição registrada e, sem tandem, informam que ele não foi testado, sem concluir normalidade. Quando o paciente não respondeu o link 60+, a primeira etapa da avaliação manual traz as perguntas de autonomia, sentidos e alimentação; o que ficar em branco não entra no laudo. Domínios sem dados ficam ocultos no laudo; o prontuário continua identificando o que não foi preenchido. A preensão vem da dinamometria: registre cada tentativa na mão correspondente para imprimir média, melhor valor e quantidade, sem duplicar números no texto livre. A PA deitado e em pé aparece quando medida, ou como não realizada quando o relato de quedas/tontura indicava a medida. A idade usa a data de nascimento no dia da avaliação. Na última etapa da avaliação manual, abra Plano · opcional e anote fase, até cinco metas com seu teste, encaminhamentos e data de reavaliação. Essa fase documenta o plano da avaliação e não altera o degrau STEPS do paciente. A impressão clínica nova considera o módulo 60+; textos antigos só mudam se você editar ou pedir nova geração, com o consumo habitual de créditos. Confira nomes e doses dos medicamentos antes de emitir o laudo.",
  },
  {
    q: "O que mais posso registrar na avaliação 60+ (estado geral, cômodos, Katz, Lawton e MEEM)?",
    a: "Tudo é opcional e o que ficar em branco não aparece no relatório. No início da avaliação manual, junto da pressão, há frequência respiratória e saturação e o bloco Estado geral: toque nos cards (lúcido e orientado, eupneico, ventilando em ar ambiente e os demais; cada um tem um (i) explicando o termo) e o relatório monta a frase com a concordância pelo sexo do cadastro. A pressão dentro da faixa configurada sai como “PA dentro da faixa de referência no momento da aferição”; fora dela, sai só o valor medido, sem rótulo. Na etapa de testes, em Barreiras em casa, “Descrever por cômodo” abre textos curtos para quarto, banheiro, sala e cozinha, escadas e áreas externas e outros. Em Opcionais ficam o Índice de Katz (6 itens, soma de 0 a 6), a Escala de Lawton (7 itens, 7 a 21 pontos) e o MEEM por domínio: você aplica com a sua folha e anota só os pontos de cada domínio, o app soma de 0 a 30 e lê o resultado pela escolaridade (Brucki et al., 2003); as perguntas do MEEM não entram no app. As faixas de pressão e os cortes do MEEM ficam em Referências do 60+. O paciente e a família veem os sinais vitais e a descrição da casa; estado geral, ausculta, Katz, Lawton, MEEM e o domínio de humor e cognição ficam só com a equipe clínica e no laudo. O cadastro do paciente também ganhou escolaridade, estado civil, naturalidade e com quem mora, todos opcionais.",
  },
  {
    q: "O que são os trechos em vermelho na impressão clínica e a revisão de texto do relatório?",
    a: "A impressão clínica é conferida com os campos medidos da avaliação, sem IA: tempo de cada posição do equilíbrio, TUG, sentar e levantar, valores e lado da preensão, número de tentativas e frases como \"não documentado\" quando o dado existe. O trecho que não bate aparece em vermelho, com o valor registrado ao abrir \"Ver\"; ao gerar, o texto que divergir é refeito uma vez a partir dos campos. O aviso vale também para o texto escrito à mão e nunca impede salvar ou emitir o relatório. Abaixo da impressão clínica, \"Revisar texto\" corrige ortografia e troca expressão leiga pelo termo técnico (por exemplo, retirada de útero vira histerectomia) nos textos livres do relatório; medicamentos ficam fora e uma proposta que mude número, lado ou negação é descartada. Você aprova campo a campo, o texto digitado continua no prontuário e \"Ver texto original\" mostra os dois e permite voltar atrás. A revisão usa créditos de IA e só acontece quando você pede.",
  },
  {
    q: "Como envio a pré-avaliação para um paciente de 60 anos ou mais?",
    a: "No card do link de pré-avaliação da clínica, escolha “60+ Mobilidade” antes de copiar ou enviar. O link passa a fazer perguntas sobre quedas, equilíbrio, força, remédios e dia a dia (cerca de 3 minutos), além das perguntas de segurança, e pode ser respondido pela própria pessoa ou por um familiar ou cuidador, que confirma estar autorizado. Quem responde vê só o resumo do que relatou, nunca pontuação. O seletor volta para “Padrão” toda vez que o painel é aberto. Os valores de referência do módulo (TUG, SARC-F, preensão, panturrilha e outros) valem para toda a equipe da clínica: a equipe clínica altera, a secretaria só consulta. A resposta chega ao prontuário como “pré-avaliação 60+ pendente” e só vira a avaliação atual depois de complementada em consulta: ao abrir “Nova avaliação” ou “Continuar em consulta”, o resumo do relato fica fixo no topo a primeira etapa (Anamnese) traz os sinais vitais em repouso e a PA deitado e em pé, para medir antes de movimentar o paciente, e a etapa de testes funcionais traz o restante da avaliação presencial 60+ (TUG, sentar e levantar 5 vezes, equilíbrio, panturrilha, barreiras em casa e vulnerabilidades), sem campo obrigatório. No prontuário, quem tem dados do módulo ganha a etiqueta “60+” e o painel “Funcionalidade e quedas”, acima dos blocos de dor: TUG, sentar e levantar, equilíbrio, preensão e SARC-F com o valor anterior e a variação, e a síntese por domínio (domínio sem dado aparece como “não avaliado”; na reavaliação, o que só o link pergunta mostra o último relato com a data). Na reavaliação, cada teste mostra o valor anterior e o SARC-F pode ser perguntado em consulta. O laudo ganha a seção “Mobilidade e prevenção de quedas” e o relatório de evolução, o antes e depois. Na lista de pacientes, o botão do link personalizado oferece “link padrão” ou “link 60+ Mobilidade”. No link padrão, quem tem 60 anos ou mais recebe ao final um convite opcional para responder às perguntas do 60+, sem mudar a avaliação já enviada. Nenhuma pergunta de segurança encerra o link enviado pela clínica (padrão ou 60+): um “Sim” fica registrado, a equipe é avisada e a pessoa segue até o fim; nas perguntas de urgência do 60+ ela vê antes a orientação de procurar atendimento. Nesses links, câncer e cirurgia são perguntados de forma específica (câncer em tratamento, nos últimos 5 anos ou sem acompanhamento; cirurgia no último ano ou implante com dor ou complicação recente). No prontuário, o painel “Funcionalidade e quedas” tem “Editar medidas” e a Impressão Clínica tem “Editar” e “Escrever”, para ajustar à mão sem gastar créditos.",
  },
  {
    q: "Os tratamentos têm custo extra por paciente?",
    a: "Não. Em modo Clínica, todos os tratamentos, programas de exercício, IA, armazenamento e funcionalidades estão inclusos na assinatura. Você paga apenas o plano mensal/anual conforme o porte da clínica.",
  },
  {
    q: "Como personalizo a marca da clínica nos PDFs e no painel?",
    a: "No painel do dono(a), em Configurações da Clínica, você sobe o logo e escolhe a cor principal. Essa identidade aparece automaticamente nos relatórios PDF, no link de avaliação dos pacientes e na pesquisa de satisfação.",
  },
  {
    q: "O paciente precisa instalar algum app?",
    a: "Não. O paciente acessa tudo pelo navegador (link de avaliação, programa de exercícios, pesquisa de satisfação). O Aliv.iA também pode ser instalado como PWA, sem passar por loja de app.",
  },
  {
    q: "Como funciona a pesquisa de satisfação (NPS)?",
    a: "Você gera um link público de pesquisa e envia ao paciente após o atendimento (por chat, e-mail ou WhatsApp). A pesquisa é anônima. Em Insights → Equipe & Qualidade você vê o NPS, a nota de cada pergunta sobre tratamento, profissional e clínica, os pontos de atenção e os comentários completos de cada resposta, com filtro por período e serviço e exportação em planilha ou relatório.",
  },
  {
    q: "A IA substitui o raciocínio do fisioterapeuta?",
    a: "Não. A IA é uma camada de apoio: organiza os dados, sugere hipóteses e fluxos baseados em evidência (STEPS, D.I.F.I, McKenzie, HIMA, HSR). A decisão clínica final é sempre do profissional.",
  },
  {
    q: "Como faço upload de exames e laudos do paciente?",
    a: "Dentro do prontuário do paciente há a aba de arquivos: faça upload de PDF, imagem ou foto (até 20MB por arquivo). Tudo fica vinculado ao paciente e acessível à equipe conforme as permissões.",
  },
  {
    q: "Os dados da clínica e dos pacientes são seguros?",
    a: "Sim. Os dados são criptografados em trânsito e em repouso, com regras de acesso por papel (RLS). A plataforma segue boas práticas de LGPD e pacientes podem solicitar exclusão dos dados a qualquer momento.",
  },
  {
    q: "Posso cancelar a qualquer momento?",
    a: "Sim. Não há fidelidade. Você pode cancelar pelo painel quando quiser e seus dados continuam disponíveis para exportação por um período após o cancelamento.",
  },
];

const ClinicSupport = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [openCategory, setOpenCategory] = useState<string | null>(categories[0].title);

  useEffect(() => {
    setSeo({
      title: "Suporte Aliv.iA Clinic — Tire suas dúvidas",
      description: "Guia completo das funcionalidades do Aliv.iA Clinic: agenda IA, pré-avaliação, prontuário, NPS, white-label e muito mais.",
      url: "https://aliviawebapp.com.br/clinica/suporte",
      type: "website",
    });
  }, []);

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <Header />
      <main className="container py-12 md:py-20">
        {user && (
          <Button variant="ghost" size="sm" className="gap-2 mb-4" to="/dashboard">
            <Building2 className="h-4 w-4" />
            Voltar ao Painel
          </Button>
        )}

        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12 max-w-3xl mx-auto"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary mb-4">
            <Building2 className="h-4 w-4" />
            Suporte Aliv.iA Clinic
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            Tudo o que sua clínica precisa, explicado com calma
          </h1>
          <p className="text-muted-foreground text-base md:text-lg">
            Guia das funcionalidades do modo Clínica — da migração da agenda à pesquisa de satisfação. Se ainda restar dúvida, fale com a gente.
          </p>
        </motion.div>

        <div className="max-w-2xl mx-auto mb-10">
          <InstallAppCard defaultOpen={false} hideIfStandalone={false} />
        </div>



        {/* Quick links to landing & demo */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
          <Button variant="outline" className="gap-2 rounded-xl" to="/clinica">
            <Sparkles className="h-4 w-4" />
            Ver página da Clínica
          </Button>
          <Button variant="outline" className="gap-2 rounded-xl" to="/clinica/demo">
            <UserCog className="h-4 w-4" />
            Experimentar demo
          </Button>
        </div>

        {/* Role-specific activation guides keep clinical and operational milestones separate. */}
        <section className="max-w-4xl mx-auto mb-10 space-y-2">
          <h2 className="text-lg font-semibold text-foreground">{t("support.pro.tool.first_steps.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("clinic.support.tool.first_steps.desc")}</p>
        </section>
        <section className="max-w-4xl mx-auto mb-10 space-y-2">
          <h2 className="text-lg font-semibold text-foreground">{t("support.pro.tool.agenda_start.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("clinic.support.tool.agenda_start.desc")}</p>
        </section>
        <section className="max-w-4xl mx-auto mb-10 space-y-2">
          <h2 className="text-lg font-semibold text-foreground">{t("support.pro.tool.theme.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("support.pro.tool.theme.desc")}</p>
        </section>
        <section className="max-w-4xl mx-auto mb-10 space-y-2">
          <h2 className="text-lg font-semibold text-foreground">{t("support.pro.tool.clinic_demo.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("support.pro.tool.clinic_demo.desc")}</p>
          <p className="text-sm text-muted-foreground">{t("support.pro.tool.clinic_demo.clinical_alignment")}</p>
          <p className="text-sm text-muted-foreground">{t("support.pro.tool.clinic_demo.updated_scenarios")}</p>
          <p className="text-sm text-muted-foreground">{t("support.pro.tool.demo_registration.desc")}</p>
          <p className="text-sm text-muted-foreground">{t("support.pro.tool.patient_assessment_dates.desc")}</p>
        </section>
        <div className="max-w-4xl mx-auto mb-16">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-primary" />
            Funcionalidades por categoria
          </h2>

          <div className="space-y-4">
            {categories.map((cat) => {
              const CatIcon = cat.icon;
              const isOpen = openCategory === cat.title;
              return (
                <Card key={cat.title} className="overflow-hidden border-2 border-transparent hover:border-primary/20 transition-colors">
                  <button
                    onClick={() => setOpenCategory(isOpen ? null : cat.title)}
                    className="w-full flex items-center gap-4 p-5 text-left"
                  >
                    <div className="rounded-xl bg-primary/10 p-3 shrink-0">
                      <CatIcon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-foreground">{cat.items[0]?.key === "patient_daily_care" ? t("clinic.support.patient_profile_category") : cat.title}</h3>
                      <p className="text-sm text-muted-foreground">{cat.items.length} funcionalidades</p>
                    </div>
                    <span className="text-primary text-sm font-medium">{isOpen ? "Fechar" : "Abrir"}</span>
                  </button>

                  {isOpen && (
                    <CardContent className="pt-0 pb-5">
                      <Accordion type="single" collapsible className="w-full">
                        {cat.items.map((item) => {
                          const ItemIcon = item.icon;
                          return (
                            <AccordionItem key={item.key} value={item.key}>
                              <AccordionTrigger className="text-left text-base font-medium text-foreground gap-3">
                                <span className="flex items-center gap-3">
                                  <ItemIcon className="h-4 w-4 text-primary shrink-0" />
                                  {item.key === "patient_daily_care" || item.key === "evidence_library" || item.key === "nps_survey" ? t(`clinic.support.tool.${item.key}.title`) : item.key === "spine_maigne" || item.key === "agenda_mobile" || item.key === "insights_funnel" || item.key === "insights_management" || item.key === "studio_cardiorespiratory" || item.key === "studio_ecosystem" ? t(`support.pro.tool.${item.key}.title`) : item.title}
                                </span>
                              </AccordionTrigger>
                              <AccordionContent className="text-muted-foreground leading-relaxed pl-7">
                                {item.key === "patient_daily_care" || item.key === "evidence_library" || item.key === "nps_survey" ? t(`clinic.support.tool.${item.key}.desc`) : item.key === "spine_maigne" || item.key === "agenda_mobile" || item.key === "insights_funnel" || item.key === "insights_management" || item.key === "studio_cardiorespiratory" || item.key === "studio_ecosystem" ? t(`support.pro.tool.${item.key}.desc`) : item.desc}
                              </AccordionContent>
                            </AccordionItem>
                          );
                        })}
                      </Accordion>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        </div>

        {/* FAQ */}
        <div className="max-w-3xl mx-auto mb-16">
          <h2 className="text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-primary" />
            Perguntas frequentes
          </h2>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="personal-weekly-progression">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.weekly_progression.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.weekly_progression.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="personal-followup-emails">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.followup_emails.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.followup_emails.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="personal-steps-phase">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.steps_phase.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.steps_phase.a")}</AccordionContent>
            </AccordionItem>
            {/* Shared personal-history help; clinic-linked care is unchanged. */}
            <AccordionItem value="personal-checkin-history">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.checkin_history.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.checkin_history.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="linked-readiness">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.linked_readiness.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.linked_readiness.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="personal-self-checkin">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.self_checkin.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.self_checkin.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="hep-patient-access">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.hep_patient_access.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.hep_patient_access.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="hep-panel-link">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.patient.faq.hep_panel_link.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.patient.faq.hep_panel_link.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="hep-load-summary">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.hep_load_summary.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.hep_load_summary.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="hep-dosage">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.hep_dosage.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.hep_dosage.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="exercise-prescription">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.exercise_prescription.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.exercise_prescription.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="shoulder_trom">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.shoulder_trom.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed whitespace-pre-line">{t("support.pro.faq.shoulder_trom.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="inclinometer">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.inclinometer.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed whitespace-pre-line">{t("support.pro.faq.inclinometer.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="weekly-guide">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.weekly_guide.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.weekly_guide.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="clinic-showcase">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.clinic_showcase.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.clinic_showcase.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="marketplace-visibility">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.marketplace_visibility.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.marketplace_visibility.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="patient-ended-care">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.patient_ended_care.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.patient_ended_care.a")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="annual-refund">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("billing.annual_refund.question")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("billing.annual_refund.answer")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="acl-preoperative">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.tool.acl_preoperative.title")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.tool.acl_preoperative.desc")}</AccordionContent>
            </AccordionItem>
            <AccordionItem value="faq-patient-account-link">
              <AccordionTrigger className="text-left text-base font-medium text-foreground">{t("support.pro.faq.patient_account_link.q")}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{t("support.pro.faq.patient_account_link.a")}</AccordionContent>
            </AccordionItem>
            {faqKeys.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`}>
                <AccordionTrigger className="text-left text-base font-medium text-foreground">
                  {i === 0 ? t("support.pro.faq.profile_isolation.q") : faq.q === "Como emito um relatório fisioterapêutico livre (convênio, médico, encaminhamento)?" ? t("support.pro.tool.free_report.title") : faq.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">
                  {i === 0 ? t("support.pro.faq.profile_isolation.a") : faq.q === "Como funciona a pesquisa de satisfação (NPS)?" ? t("clinic.support.tool.nps_survey.desc") : faq.q === "Como emito um relatório fisioterapêutico livre (convênio, médico, encaminhamento)?" ? <>{t("support.pro.tool.free_report.desc")}<p className="mt-3">{t("support.pro.tool.report_identity.desc")}</p></> : faq.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        {/* Pricing reminder */}
        <Card className="max-w-3xl mx-auto mb-16 border-primary/30 bg-primary/5">
          <CardContent className="p-6 md:p-8 text-center">
            <CreditCard className="h-8 w-8 text-primary mx-auto mb-3" />
            <h3 className="text-xl font-bold text-foreground mb-2">Tudo incluso. Sem custo por atendimento.</h3>
            <p className="text-muted-foreground mb-4">
              IA, tratamentos, armazenamento, pesquisa de satisfação e white-label estão inclusos no plano da clínica.
            </p>
            <Button to="/clinica#pricing" className="gap-2 rounded-xl">
              Ver planos e preços
            </Button>
          </CardContent>
        </Card>

        {/* Contato */}
        {user ? (
          <SupportContactForm />
        ) : (
          <div className="text-center">
            <p className="text-muted-foreground mb-4">Faça login para abrir um chamado de suporte com nossa equipe.</p>
            <Button to="/auth" className="gap-2 rounded-xl">
              Entrar
            </Button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ClinicSupport;
