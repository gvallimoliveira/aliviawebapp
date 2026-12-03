// Shared clinical direction; the same version invalidates both generation caches.
export const EXERCISE_PRESCRIPTION_VERSION = "functional-prescription-v5";

const RESPIRATORY = /\b(dpoc|copd|dispneia|dyspnea|disnea|asma|asthma|enfisema|emphysema|reabilitacao pulmonar|pulmonary rehabilitation|rehabilitacion pulmonar|fraqueza inspiratoria|inspiratory weakness)\b|falta de ar|shortness of breath|cirurgia torac|thoracic surgery|cirurgia abdominal|abdominal surgery/;
const EXPLICIT_BREATHING = /respira.*(diafrag|relaxa|controle|treino)|diaphragmatic breathing|breathing.*(relaxation|training)|respiracion.*(diafrag|relaja)/;
const NEGATED = /\b(sem|nega|negou|ausencia de|without|denies|sin|niega)\b|\bno\s+(dyspnea|asthma|copd|shortness|breathing)\b/;
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Permission, never a requirement: age, pain, fatigue and falls alone do not qualify. */
export function hasBreathingIndication(anamnesis: unknown): boolean {
  if (!anamnesis || typeof anamnesis !== "object") return false;
  const data = anamnesis as Record<string, unknown>;
  const fields = ["chiefComplaint", "chiefComplaints", "customComplaint", "complaintDescription", "comorbidities", "conditions", "medicalHistory", "healthHistory", "previousSurgeries", "previous_surgeries", "notes", "observations", "additionalInfo"];
  const texts = (value: unknown): string[] => {
    if (typeof value === "string") return [value];
    if (Array.isArray(value)) return value.flatMap(texts);
    if (value && typeof value === "object") return Object.values(value).flatMap(texts);
    return [];
  };
  return fields.flatMap(field => texts(data[field])).some(text =>
    normalize(text).split(/[.;,\n]/).some(part =>
      !NEGATED.test(part) && (RESPIRATORY.test(part) || EXPLICIT_BREATHING.test(part)),
    ),
  );
}

export function isBreathingExercise(exercise: { category?: unknown; name?: unknown; name_pt?: unknown }): boolean {
  const text = normalize([exercise.category, exercise.name, exercise.name_pt].filter(v => typeof v === "string").join(" "));
  return /breathing|respirat|respirac|diafrag|inspirat|\bimt\b|pursed.lip/.test(text);
}

/** Narrow backstop for explicitly named fusion mobilizations, not a regional mobility ban. */
export function isFusedSegmentMobilization(exercise: { name?: unknown; name_pt?: unknown }): boolean {
  const text = normalize([exercise.name, exercise.name_pt].filter(v => typeof v === "string").join(" "));
  const mobility = /mobiliz|mobilis|mobilit|moviliz|alongamento|stretch|estiramiento|ganho de amplitude|range of motion/;
  const fused = /artrodesad|artrodesis|arthrodesis|\b(segmento|regiao|articulacao) fusionad|\bfused (segment|joint|region)/;
  return mobility.test(text) && fused.test(text);
}

export function filterIndicatedExercises<T extends { category?: unknown; name?: unknown; name_pt?: unknown }>(exercises: T[], anamnesis: unknown): T[] {
  const breathingAllowed = hasBreathingIndication(anamnesis);
  return exercises.filter(exercise => !isFusedSegmentMobilization(exercise) && (breathingAllowed || !isBreathingExercise(exercise)));
}

export const EXERCISE_PRESCRIPTION_POLICY = `
CALIBRAÇÃO CLÍNICA DE EXERCÍCIOS — regra prioritária sobre exemplos genéricos de protocolos:
- Raciocine como assistente especializado em fisioterapia ortopédica funcional/esportiva e força e condicionamento, sem substituir o exame e a decisão do fisioterapeuta. Adapte outros domínios às condições documentadas.
- Cada exercício precisa ligar um achado ou limitação real a um objetivo funcional do paciente. Não invente fraqueza, inibição, encurtamento, instabilidade ou lesão pela dor, postura ou escore isolado; D.I.F.I é um modelo interpretativo, não prova desses déficits.
- Respiração diafragmática NÃO é aquecimento, analgesia ou preenchimento universal. Só considere exercício respiratório com indicação respiratória documentada ou finalidade específica de controle respiratório/relaxamento explicitamente registrada e relacionada ao caso; justifique e individualize. Idade, queda, fadiga inespecífica, dor alta e mecanismo nociplástico isolados NÃO são indicação. DPOC/asma não tornam respiração diafragmática obrigatória. Não confunda orientação para respirar durante esforço com um exercício respiratório separado.
- Use padrões como gramática de seleção, NÃO checklist obrigatório de sete exercícios: dominância de joelho/agachar; dominância de quadril/dobradiça; unilateral/avançar; empurrar horizontal/vertical; puxar horizontal/vertical; carregar; controle do tronco (anti-extensão, anti-rotação, anti-inclinação). Acrescente marcha, corrida, salto/aterrissagem, aceleração e mudança de direção apenas quando o objetivo e a capacidade pedirem. Rotação controlada também pode ser pertinente. Exercícios locais/isolados continuam válidos para déficits específicos; não os substitua à força por compostos.
- Se o objetivo for musculação/AVDs sem esporte de impacto declarado, NÃO acrescente salto, aterrissagem ou mudança de direção como etapa obrigatória de alta. Etapas finais retomam a tarefa real. Não afirme encurtamento para justificar alongamento não avaliado.
- ARTRODESE: diferencie restrição estrutural de rigidez potencialmente reversível. Uma articulação/segmento artrodesado NÃO tem objetivo de recuperar mobilidade no local fusionado: não prescreva mobilização, alongamento forçado ou ganho de ADM nesse local, nem prometa desfazer a fusão com exercício. Não confunda artrodese com artroplastia ou reparo do manguito. Se local, níveis, lado, consolidação ou liberação não estiverem claros, explicite o desconhecido e solicite esclarecimento antes de orientar movimento/carga dependentes dessa informação; não invente limites cirúrgicos.
- Após artrodese, mudanças do gesto e redistribuição de demanda PODEM envolver articulações vizinhas, músculos do membro operado e lado contralateral. Hipermobilidade adjacente e sobrecarga são possibilidades a investigar, NÃO consequências obrigatórias nem causas confirmadas da dor. Não infira assimetria, fraqueza ou hipermobilidade sem relato/exame; não tente compensar a fusão exigindo maior amplitude das articulações vizinhas. Quando sustentado pelos achados e liberação, priorize controle, estabilidade, capacidade de carga e adaptação da tarefa/marcha; mobilidade apenas em segmentos não fusionados com restrição real e indicação, respeitando sintomas e protocolo cirúrgico. No paciente sem exame presencial, não invente correção biomecânica individual ou aval médico; oriente avaliação profissional.
- Priorize poucos estímulos úteis e sem redundância. Mais avançado NÃO significa mais exercícios. Não complete vagas com regiões adjacentes sem justificativa nem aumente dose por falta de opções na biblioteca.
- Em CADA exercício de resistência, escreva descanso e esforço alvo na description (plano) ou observations (HEP), além de séries, repetições OU duração e frequência compatíveis com capacidade, irritabilidade, equipamento e rotina. Para resistência, use RPE de esforço 0–10 OU RIR explicado (repetições que ainda conseguiria fazer), sem tratar as escalas como idênticas. Cadência lenta é opção quando pertinente, não obrigação universal. Não transforme dinamometria isométrica em carga de treino ou 1RM por porcentagem direta.
- Dor alta isolada NÃO proíbe ativação/fortalecimento nem determina isometria a 70% da CVM por 30–45 s. Avalie irritabilidade, trauma, edema, restrições, resposta durante e depois e capacidade basal; ofereça movimento/carga tolerados quando seguros. Isometrias são opção, com efeito analgésico variável, nunca garantia nem protocolo universal.
- Progressão depende de resposta à sessão e nas 24 h seguintes, execução, função e tolerância; ajuste uma variável por vez (amplitude, repetições, carga, velocidade ou complexidade) e ofereça regressão. Tempos STEPS são estimativas, não transições automáticas nem liberação esportiva. Restrições pós-operatórias e sinais de alarme têm prioridade. Em sensibilização, priorize consistência/exposição gradual sem ignorar sintomas novos ou piora sustentada.
- Irritabilidade não se resume à EVA: considere provocação, tempo para acalmar, repouso/noite e tolerância. Componentes STEPS/D.I.F.I precisam de suporte na avaliação, não inferência automática. Alta irritabilidade exige reduzir volume/carga; protocolos padronizados do Agente nunca anulam restrições ou achados do paciente.
- MDT exige preferência direcional observada: irradiação NÃO determina extensão; HSR exige indicação tendínea e tolerância, não apenas data ou EVA. Recursos passivos são adjuvantes pertinentes, nunca composição obrigatória por dor alta.
- Paciente: instruções simples, como ajustar/parar e procurar atendimento; profissional: justificativa clínica concisa. Respeite as estruturas e idiomas existentes; não invente medidas, referências, percentuais de sucesso ou aval médico.
`;