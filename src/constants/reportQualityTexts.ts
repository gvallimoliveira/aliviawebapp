import type { CoherenceIssue, CoherenceItem } from "@/lib/clinicalCoherence";
import type { ReportTextKey } from "@/lib/reportTextRevision";

type Lang = "pt" | "en" | "es";
type Tri = Record<Lang, string>;
const langOf = (l: string): Lang => (l === "pt" || l === "es" ? l : "en");
export const triText = (t: Tri, lang: string) => t[langOf(lang)];

const ITEM: Record<CoherenceItem, Tri> = {
  feetTogether: { pt: "pés juntos", en: "feet together", es: "pies juntos" },
  semiTandem: { pt: "semi-tandem", en: "semi-tandem", es: "semi-tándem" },
  tandem: { pt: "tandem", en: "tandem", es: "tándem" },
  oneLeg: { pt: "apoio em um pé", en: "single-leg stance", es: "apoyo en un pie" },
  balance: { pt: "equilíbrio", en: "balance", es: "equilibrio" },
  tug: { pt: "TUG", en: "TUG", es: "TUG" },
  sts5: { pt: "sentar e levantar", en: "chair rise", es: "sentarse y levantarse" },
  grip: { pt: "preensão", en: "grip", es: "prensión" },
  trials: { pt: "tentativas", en: "trials", es: "intentos" },
  ortho: { pt: "pressão deitado e em pé", en: "lying and standing blood pressure", es: "presión acostado y de pie" },
  spo2: { pt: "saturação", en: "oxygen saturation", es: "saturación" },
  rr: { pt: "frequência respiratória", en: "respiratory rate", es: "frecuencia respiratoria" },
  restBp: { pt: "pressão arterial", en: "blood pressure", es: "presión arterial" },
  age: { pt: "idade", en: "age", es: "edad" },
};

/** Explicação curta de uma divergência: o que os campos da avaliação registram. */
export function coherenceMessage(issue: CoherenceIssue, language: string): string {
  const lang = langOf(language);
  const item = ITEM[issue.item][lang];
  const r = issue.recorded;
  const blank = { pt: "em branco", en: "blank", es: "en blanco" }[lang];
  const reg = { pt: "Registrado", en: "Recorded", es: "Registrado" }[lang];
  switch (issue.kind) {
    case "balance_time":
    case "value":
      return `${reg}: ${item} ${r}.`;
    case "balance_untested":
      return { pt: `Registrado: ${item} não testado.`, en: `Recorded: ${item} not tested.`, es: `Registrado: ${item} no probado.` }[lang];
    case "balance_reference":
      return {
        pt: `"Dentro da referência" só vale com o tandem sustentado. Registrado: tandem ${r || "não testado"}.`,
        en: `"Within reference" needs a sustained tandem. Recorded: tandem ${r || "not tested"}.`,
        es: `"Dentro de la referencia" exige el tándem sostenido. Registrado: tándem ${r || "no probado"}.`,
      }[lang];
    case "balance_sum":
      return { pt: `As posições não se somam. Registrado: ${r}.`, en: `Positions are not summed. Recorded: ${r}.`, es: `Las posiciones no se suman. Registrado: ${r}.` }[lang];
    case "trials":
      return r
        ? { pt: `Tentativas registradas: ${r}.`, en: `Recorded trials: ${r}.`, es: `Intentos registrados: ${r}.` }[lang]
        : { pt: "O número de tentativas não está registrado.", en: "The number of trials is not recorded.", es: "El número de intentos no está registrado." }[lang];
    case "undocumented":
      return { pt: `O dado existe na avaliação: ${item}${r ? ` ${r}` : ""}.`, en: `The assessment holds this data: ${item}${r ? ` ${r}` : ""}.`, es: `El dato existe en la evaluación: ${item}${r ? ` ${r}` : ""}.` }[lang];
    case "side":
      return { pt: `Valor do outro lado. Registrado: ${r || blank}.`, en: `Value from the other side. Recorded: ${r || blank}.`, es: `Valor del otro lado. Registrado: ${r || blank}.` }[lang];
  }
}

export const COHERENCE_TEXTS = {
  title: (n: number, language: string) => ({
    pt: n === 1 ? "1 trecho não bate com os dados medidos" : `${n} trechos não batem com os dados medidos`,
    en: n === 1 ? "1 passage does not match the measured data" : `${n} passages do not match the measured data`,
    es: n === 1 ? "1 fragmento no coincide con los datos medidos" : `${n} fragmentos no coinciden con los datos medidos`,
  })[langOf(language)],
  show: { pt: "Ver", en: "Show", es: "Ver" } as Tri,
  hide: { pt: "Ocultar", en: "Hide", es: "Ocultar" } as Tri,
  hint: { pt: "Edite o texto ou gere de novo. O aviso não impede salvar nem emitir o relatório.", en: "Edit the text or regenerate it. This notice does not block saving or issuing the report.", es: "Edite el texto o genérelo de nuevo. El aviso no impide guardar ni emitir el informe." } as Tri,
};

export const REPORT_TEXT_FIELD: Record<ReportTextKey, Tri> = {
  customComplaint: { pt: "Queixa (relato)", en: "Complaint (account)", es: "Queja (relato)" },
  history: { pt: "Histórico", en: "History", es: "Historia" },
  previousSurgeries: { pt: "Cirurgias anteriores", en: "Previous surgeries", es: "Cirugías previas" },
  previousTreatments: { pt: "Tratamentos anteriores", en: "Previous treatments", es: "Tratamientos previos" },
  aggravatingFactors: { pt: "Fatores agravantes", en: "Aggravating factors", es: "Factores agravantes" },
  relievingFactors: { pt: "Fatores de alívio", en: "Relieving factors", es: "Factores de alivio" },
  complementaryExams: { pt: "Exames complementares", en: "Complementary exams", es: "Exámenes complementarios" },
  functionalTests: { pt: "Exame físico e testes", en: "Physical exam and tests", es: "Examen físico y pruebas" },
  additionalClinicalNotes: { pt: "Observações do fisioterapeuta", en: "Physiotherapist's observations", es: "Observaciones del fisioterapeuta" },
  preventionGoalDetails: { pt: "Objetivo descrito", en: "Goal details", es: "Objetivo descrito" },
};

export const REPORT_TEXT = {
  asTyped: { pt: "Texto do relatório: como foi digitado.", en: "Report text: as typed.", es: "Texto del informe: como fue escrito." } as Tri,
  revised: (n: number, day: string, language: string) => ({
    pt: `Texto do relatório revisado em ${n} ${n === 1 ? "campo" : "campos"}${day ? ` (${day})` : ""}.`,
    en: `Report text reviewed in ${n} ${n === 1 ? "field" : "fields"}${day ? ` (${day})` : ""}.`,
    es: `Texto del informe revisado en ${n} ${n === 1 ? "campo" : "campos"}${day ? ` (${day})` : ""}.`,
  })[langOf(language)],
  review: { pt: "Revisar texto", en: "Review text", es: "Revisar texto" } as Tri,
  reviewing: { pt: "Revisando...", en: "Reviewing...", es: "Revisando..." } as Tri,
  viewOriginal: { pt: "Ver texto original", en: "View original text", es: "Ver texto original" } as Tri,
  dialogTitle: { pt: "Revisão do texto para o relatório", en: "Report text review", es: "Revisión del texto para el informe" } as Tri,
  dialogHint: {
    pt: "Ortografia e termo técnico, sem mudar números, lados nem o sentido. O texto digitado continua no prontuário; só o relatório usa a versão revisada dos campos marcados.",
    en: "Spelling and technical terms, with numbers, sides and meaning unchanged. The typed text stays in the record; only the report uses the reviewed version of the checked fields.",
    es: "Ortografía y término técnico, sin cambiar números, lados ni el sentido. El texto escrito sigue en la ficha; solo el informe usa la versión revisada de los campos marcados.",
  } as Tri,
  original: { pt: "Digitado", en: "Typed", es: "Escrito" } as Tri,
  proposal: { pt: "No relatório", en: "In the report", es: "En el informe" } as Tri,
  use: { pt: "Usar no relatório", en: "Use in the report", es: "Usar en el informe" } as Tri,
  save: { pt: "Salvar revisão", en: "Save review", es: "Guardar revisión" } as Tri,
  restore: { pt: "Voltar ao texto original", en: "Back to the original text", es: "Volver al texto original" } as Tri,
  again: { pt: "Revisar de novo", en: "Review again", es: "Revisar de nuevo" } as Tri,
  close: { pt: "Fechar", en: "Close", es: "Cerrar" } as Tri,
  nothing: { pt: "Nada a ajustar: o texto já está pronto para o relatório.", en: "Nothing to adjust: the text is ready for the report.", es: "Nada que ajustar: el texto ya está listo para el informe." } as Tri,
  kept: (n: number, language: string) => ({
    pt: `${n} ${n === 1 ? "campo ficou" : "campos ficaram"} como digitado, porque a revisão mudaria número, lado ou negação.`,
    en: `${n} ${n === 1 ? "field was" : "fields were"} kept as typed, because the review would change a number, side or negation.`,
    es: `${n} ${n === 1 ? "campo quedó" : "campos quedaron"} como escrito, porque la revisión cambiaría número, lado o negación.`,
  })[langOf(language)],
  saved: { pt: "Revisão salva. O relatório passa a usar o texto revisado.", en: "Review saved. The report now uses the reviewed text.", es: "Revisión guardada. El informe usa ahora el texto revisado." } as Tri,
  restored: { pt: "O relatório voltou a usar o texto como foi digitado.", en: "The report uses the text as typed again.", es: "El informe vuelve a usar el texto como fue escrito." } as Tri,
  error: { pt: "Não foi possível revisar o texto agora.", en: "The text could not be reviewed now.", es: "No fue posible revisar el texto ahora." } as Tri,
  credits: { pt: "Créditos de IA insuficientes para a revisão.", en: "Not enough AI credits for the review.", es: "Créditos de IA insuficientes para la revisión." } as Tri,
  saveError: { pt: "Não foi possível salvar a revisão.", en: "The review could not be saved.", es: "No fue posible guardar la revisión." } as Tri,
};
