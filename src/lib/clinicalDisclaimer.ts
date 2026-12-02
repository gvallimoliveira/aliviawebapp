/** Presentation-only terminology correction; never rewrites saved clinical data or warnings. */
export function formatClinicalDisclaimer(text: string): string {
  return text
    .replace(/hipóteses diagnósticas/gi, "hipóteses clínicas preliminares")
    .replace(/hipótese diagnóstica/gi, "hipótese clínica preliminar")
    .replace(/diagnostic hypotheses/gi, "preliminary clinical hypotheses")
    .replace(/diagnostic hypothesis/gi, "preliminary clinical hypothesis")
    .replace(/hipótesis diagnósticas/gi, "hipótesis clínicas preliminares")
    .replace(/hipótesis diagnóstica/gi, "hipótesis clínica preliminar");
}