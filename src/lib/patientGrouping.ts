import { officialPatientName } from "@/lib/patientIdentity";

/**
 * Lista de pacientes do prontuário: junta avaliações e cadastros em um cartão por paciente.
 *
 * A avaliação que guarda o cadastro (`patient_id`) vai para o cartão desse cadastro, seja qual for
 * o nome ou o e-mail digitado nela. Só a avaliação sem cadastro gravado cai na regra antiga
 * (e-mail, depois nome). A chave do cartão (`groupKey`) continua sendo a do cadastro (e-mail, senão
 * nome), porque arquivamento, notas e preferências de tela já estão gravados com ela.
 */
export interface PatientGroup {
  email: string;
  name: string;
  assessments: any[];
  lastDate: string;
  groupKey: string;
  patientRecord?: any;
  /** Todos os cadastros reunidos neste cartão (duplicados de mesmo nome sem e-mail ficam juntos). */
  registrationIds?: string[];
}

const registrationKey = (pt: any): string => pt.email || pt.full_name || pt.id;

export function groupPatients(assessments: any[], registrationRows: any[], isDemo = false): PatientGroup[] {
  const map = new Map<string, PatientGroup>();
  const registrationById = new Map<string, any>();
  if (!isDemo) registrationRows.forEach((pt: any) => { if (pt?.id) registrationById.set(pt.id, pt); });

  assessments.forEach((a: any) => {
    const registration = a.patient_id ? registrationById.get(a.patient_id) : undefined;
    const email = registration ? registration.email : a.patient_email;
    const name = registration ? registration.full_name : a.patient_name;
    const key = registration ? registrationKey(registration) : a.patient_email || a.patient_name || a.id;
    if (!map.has(key)) {
      map.set(key, {
        email: email || "",
        name: name || email || "Sem nome",
        assessments: [],
        lastDate: a.created_at,
        groupKey: key,
      });
    }
    const group = map.get(key)!;
    group.assessments.push(a);
    if (a.created_at > group.lastDate) {
      group.lastDate = a.created_at;
      group.name = name || group.name;
    }
  });

  const attach = (group: PatientGroup, pt: any) => {
    group.patientRecord = pt;
    if (pt?.id) group.registrationIds = Array.from(new Set([...(group.registrationIds || []), pt.id]));
  };

  registrationRows.forEach((pt: any) => {
    if (isDemo) {
      const sourceKey = pt.sourceKey || `demo:${pt.id}`;
      const existing = map.get(sourceKey);
      if (existing) {
        existing.name = pt.full_name;
        existing.email = pt.email || "";
        existing.patientRecord = pt;
      } else {
        map.set(sourceKey, { email: pt.email || "", name: pt.full_name, assessments: [], lastDate: pt.created_at, groupKey: sourceKey, patientRecord: pt });
      }
      return;
    }
    const key = registrationKey(pt);
    const linked = map.get(key);
    if (linked) {
      // O nome do cadastro é o oficial do prontuário (a avaliação pode ter sido respondida com
      // apelido ou só o primeiro nome).
      attach(linked, pt);
      linked.name = officialPatientName(pt.full_name, linked.name);
    } else {
      const group: PatientGroup = {
        email: pt.email || "",
        name: pt.full_name || "Sem nome",
        assessments: [],
        lastDate: pt.created_at,
        groupKey: key,
      };
      attach(group, pt);
      map.set(key, group);
    }
  });

  // Cadastro sem e-mail: liga pelo nome ao cartão que ainda não tem cadastro.
  registrationRows.forEach((pt: any) => {
    if (pt.email) return;
    const nameKey = pt.full_name;
    if (nameKey && map.has(nameKey) && !map.get(nameKey)!.patientRecord) attach(map.get(nameKey)!, pt);
  });

  map.forEach((g) => g.assessments.sort((a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()));
  return Array.from(map.values()).sort((a, b) => (a.name || "").localeCompare(b.name || "", "pt", { sensitivity: "base" }));
}
