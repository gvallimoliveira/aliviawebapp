// Dados fictícios (Marina Duarte / Paula Mendes) para as três prévias do laudo profissional.
window.buildScenarios = (signature) => {
  const paula = { name: "Paula Mendes", crefito: "00000-F", city: "Rio de Janeiro", signatureImageDataUrl: signature };
  const quickdash = [{ questionnaireId: "quickdash", questionnaireName: "QuickDASH", percentageScore: 59, severity: "moderate", interpretation_pt: "Incapacidade moderada", interpretation_en: "Moderate disability", subscaleScores: { symptoms: 42, social_impact: 50, daily_activities: 71 } }];
  const wristBase = [
    { joint: "Flexão de punho", leftValue: "112.5", rightValue: "68.3" },
    { joint: "Extensão de punho", leftValue: "77.3", rightValue: "50.2" },
  ];
  const wristAnamnesis = {
    source: "manual",
    chiefComplaint: "Dificuldade para estender punho e dedos",
    onset: "trauma",
    painDuration: "25 dias",
    painTypes: ["Local, face lateral do antebraço direito"],
    healthConditions: ["none"],
    painScore: 5,
    painRegions: ["right_forearm"],
    customComplaint: "Fraturei rádio e ulna numa queda de moto e operei no dia seguinte. Desde então não consigo levantar o punho direito.",
    history: "Fratura de rádio distal direito com fixação cirúrgica há 25 dias. Imobilização retirada há 10 dias. Sem intercorrências no pós-operatório imediato.",
    functionalTests: "Termografia: terço distal do antebraço e mão direitos mais frios que o lado esquerdo.\n\nSensibilidade: formigamento restrito à região próxima da cicatriz do rádio.",
    romTable: wristBase,
  };
  const wristDiagnosis = (withEvolution) => ({
    hypothesis: "Rigidez pós-operatória do punho direito",
    confidence: "high",
    summary: "Rigidez e déficit de controle motor do punho direito após fratura de rádio distal com fixação cirúrgica. Dor moderada na face lateral do antebraço direito e dificuldade para estender punho e dedos, cerca de 25 dias após a cirurgia." + (withEvolution ? " A extensão do punho melhorou entre a avaliação e a medida de 16/11, mas ainda há diferença importante em relação ao lado esquerdo." : " A amplitude do punho direito está reduzida em relação ao lado esquerdo.") + " O QuickDASH mostra maior impacto nas atividades diárias.",
    disclaimer: "",
    clinicalImpression: {
      overview: "",
      therapeuticObjectives: ["Mobilidade", "Controle motor"],
      sections: [
        { titulo: "Quadro", texto: "Paciente atendida 25 dias após fratura de rádio distal direito com fixação cirúrgica, com dor moderada na face lateral do antebraço (EVA 5/10), piora no fim do dia e à palpação, e dificuldade importante para estender punho e dedos. O QuickDASH aponta incapacidade moderada, com maior impacto nas atividades diárias, como manusear objetos, carregar peso e dormir." },
        { titulo: "Exame", texto: "A menor temperatura no terço distal do antebraço e na mão direitos, junto com o formigamento perto da cicatriz, é compatível com alteração neural local e inibição motora. A força não foi medida nesta avaliação." },
        { titulo: "Medidas e evolução", texto: withEvolution
          ? "Na reaferição de 16/11, a extensão do punho direito ganhou 11° e a assimetria caiu de 35% para 20%. A flexão ganhou 5°. Os déficits que persistem são compatíveis com a fase de consolidação óssea e recuperação neuromuscular."
          : "A flexão do punho direito mede 68° contra 113° à esquerda e a extensão, 50° contra 77°. Os déficits são compatíveis com a fase de consolidação óssea e recuperação neuromuscular." },
      ],
    },
  });
  const common = { language: "pt", userName: "Marina Duarte", assessmentDate: "2026-10-19T15:00:00-03:00" };

  const a = { ...common, diagnosis: wristDiagnosis(false), finalHypothesis: "Rigidez e déficit de controle motor do punho direito após fratura de rádio distal com fixação cirúrgica", anamnesisData: wristAnamnesis, painRegions: ["right_forearm"], testResults: quickdash, responsibleProfessional: paula };

  const b = { ...a, diagnosis: wristDiagnosis(true), anamnesisData: { ...wristAnamnesis, romEntries: [{ id: "m1", date: "2026-11-16", rows: [
    { joint: "Flexão de punho", leftValue: "112", rightValue: "73" },
    { joint: "Extensão de punho", leftValue: "77", rightValue: "61" },
  ] }] } };

  const c = {
    ...common,
    clinicName: "Clínica Movimento (fictícia)",
    responsibleProfessional: { name: "Paula Mendes", councilType: "CREFITO", councilNumber: "00000-F", signatureImageDataUrl: signature },
    finalHypothesis: "Dor lombar mecânica à esquerda com sobrecarga compensatória do joelho direito",
    diagnosis: {
      hypothesis: "Dor lombar mecânica",
      confidence: "medium",
      summary: "Dor lombar à esquerda que piora ao permanecer sentada e dor anterior no joelho direito ao descer escadas, há cerca de 3 meses. O déficit de extensão do joelho e a menor força de extensores à direita ajudam a explicar a sobrecarga relatada.",
      reasoning: "A dor lombar tem comportamento mecânico: piora com a postura sustentada e alivia com o movimento, sem sinais neurológicos. No joelho direito, a dor anterior em escadas, o déficit de extensão medido pela KEPT e a assimetria de força de extensores são compatíveis com sobrecarga femoropatelar.",
      disclaimer: "",
      clinicalImpression: {
        overview: "Paciente com dor lombar mecânica à esquerda e dor anterior no joelho direito há cerca de 3 meses.\n\nO exame mostra menor dorsiflexão em carga à direita, déficit de extensão do joelho de 5° e força de extensores 18% menor à direita.\n\nOs achados são compatíveis com sobrecarga do joelho direito associada à menor tolerância lombar à postura sentada.",
        therapeuticObjectives: ["Exposição gradativa à carga", "Fortalecimento"],
      },
    },
    anamnesisData: {
      source: "manual",
      chiefComplaint: "Dor lombar e dor no joelho direito",
      onset: "gradual",
      painDuration: "3 meses",
      healthConditions: ["hypertension"],
      painScore: 5,
      painScoreMode: "per_region",
      painScoresPerRegion: { lower_back_left: 6, right_knee: 4 },
      painRegions: ["lower_back_left", "right_knee"],
      aggravatingFactors: "Ficar sentada por mais de 40 minutos; descer escadas",
      relievingFactors: "Caminhar; calor local",
      history: "Trabalha sentada 8 horas por dia. Voltou a correr há 4 meses, sem progressão planejada.",
      additionalClinicalNotes: "Marcha sem claudicação. Agachamento com desvio de tronco para a esquerda a partir de 60° de flexão dos joelhos.",
      romTable: [
        { joint: "Dorsiflexão em carga (Lunge)", leftValue: "42", rightValue: "35" },
        { joint: "Rotação interna de quadril", leftValue: "38", rightValue: "30" },
        { joint: "Déficit de extensão de joelho (KEPT)", leftValue: "", rightValue: "", singleValue: "5" },
      ],
      strengthTable: [
        { movement: "Extensão de joelho", leftValue: "", rightValue: "", unit: "kgf", leftTrials: [{ value: "34.2" }, { value: "35.1" }, { value: "33.8" }], rightTrials: [{ value: "28.4" }, { value: "27.9" }, { value: "28.6" }] },
        { movement: "Abdução de quadril", leftValue: "", rightValue: "", unit: "kgf", leftTrials: [{ value: "18.2" }, { value: "18.9" }], rightTrials: [{ value: "17.1" }, { value: "17.6" }] },
      ],
    },
    painRegions: ["lower_back_left", "right_knee"],
    testResults: [{ questionnaireId: "koos", questionnaireName: "KOOS", percentageScore: 64, severity: "moderate", interpretation_pt: "Limitação moderada", interpretation_en: "Moderate limitation" }],
  };
  return { a, b, c };
};
