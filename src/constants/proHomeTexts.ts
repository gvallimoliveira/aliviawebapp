export type HomeLang = "pt" | "en" | "es";
type Tri = Record<HomeLang, string>;

export const tri = (o: Tri, lang: string): string => o[(lang as HomeLang)] ?? o.pt;

export const PRO_HOME = {
  reviewTitle: { pt: "Para revisar", en: "To review", es: "Para revisar" },
  reviewSeeInList: { pt: "Ver na lista", en: "See in the list", es: "Ver en la lista" },
  reviewTag: { pt: "Revisar", en: "Review", es: "Revisar" },
  pendingFilter: { pt: "Pendentes", en: "Pending", es: "Pendientes" },
  markReviewed: { pt: "Marcar como revisada", en: "Mark as reviewed", es: "Marcar como revisada" },
  reviewedToast: { pt: "Avaliação marcada como revisada", en: "Assessment marked as reviewed", es: "Evaluación marcada como revisada" },
  openAssessment: { pt: "Abrir avaliação", en: "Open assessment", es: "Abrir evaluación" },
  safetyHint: {
    pt: "Há “Sim” em pergunta de segurança. Abra a avaliação antes de marcar como revisada.",
    en: "A safety question was answered “Yes”. Open the assessment before marking it as reviewed.",
    es: "Hay “Sí” en una pregunta de seguridad. Abra la evaluación antes de marcarla como revisada.",
  },
  anonymous: { pt: "Paciente sem nome", en: "Unnamed patient", es: "Paciente sin nombre" },
  assignTitle: { pt: "Sem profissional atribuído", en: "No professional assigned", es: "Sin profesional asignado" },
  assignOne: { pt: "avaliação aguardando", en: "assessment waiting", es: "evaluación en espera" },
  assignMany: { pt: "avaliações aguardando", en: "assessments waiting", es: "evaluaciones en espera" },
  toolsTitle: { pt: "Ferramentas", en: "Tools", es: "Herramientas" },
  inclinometer: { pt: "Inclinômetro", en: "Inclinometer", es: "Inclinómetro" },
  inclinometerDesc: { pt: "Mobilidade medida pelo celular", en: "Mobility measured with the phone", es: "Movilidad medida con el celular" },
  physiotechDesc: { pt: "Ultrassom, ressonância e termografia", en: "Ultrasound, MRI and thermography", es: "Ecografía, resonancia y termografía" },
  readTitle: { pt: "Leitura da semana", en: "Read of the week", es: "Lectura de la semana" },
  readMinutes: { pt: "{m} min de leitura", en: "{m} min read", es: "{m} min de lectura" },
  dismiss: { pt: "Dispensar", en: "Dismiss", es: "Descartar" },
  linkTitle: { pt: "Link de avaliação", en: "Assessment link", es: "Enlace de evaluación" },
  linkTitleClinic: { pt: "Link de avaliação da clínica", en: "Clinic assessment link", es: "Enlace de evaluación de la clínica" },
  linkInfoClinic: {
    pt: "Compartilhe este link com pacientes da clínica. As avaliações ficarão visíveis para toda a equipe.",
    en: "Share this link with the clinic's patients. Assessments will be visible to the whole team.",
    es: "Comparta este enlace con los pacientes de la clínica. Las evaluaciones serán visibles para todo el equipo.",
  },
  linkAbout: { pt: "Sobre o link", en: "About the link", es: "Sobre el enlace" },
  copyError: { pt: "Não foi possível copiar o link", en: "Could not copy the link", es: "No se pudo copiar el enlace" },
  planMenu: { pt: "Plano e atalhos", en: "Plan and shortcuts", es: "Plan y accesos" },
  planClinic: { pt: "Clínica", en: "Clinic", es: "Clínica" },
  planAcademic: { pt: "Acadêmico", en: "Academic", es: "Académico" },
  planAcademicPartner: { pt: "Parceiro acadêmico", en: "Academic partner", es: "Socio académico" },
  planTrial: { pt: "Período de teste", en: "Trial", es: "Período de prueba" },
  planRenews: { pt: "Renova em {date}", en: "Renews on {date}", es: "Renueva el {date}" },
  installApp: { pt: "Instalar o aplicativo", en: "Install the app", es: "Instalar la aplicación" },
  editProfile: { pt: "Editar perfil profissional", en: "Edit professional profile", es: "Editar perfil profesional" },
} as const;
