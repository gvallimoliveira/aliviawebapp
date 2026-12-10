export type SocialPreviewKind = "hep" | "pre-assessment" | "reassessment" | "checkin";

const SITE = "https://aliviawebapp.com.br";

const PREVIEWS: Record<SocialPreviewKind, { title: string; description: string; image: string; page: string; alt: string }> = {
  hep: {
    title: "Programa de exercícios | Aliv.iA",
    description: "Seu programa de exercícios domiciliares preparado pelo seu fisioterapeuta.",
    image: `${SITE}/social/programa-exercicios.jpg`,
    page: `${SITE}/social/programa-exercicios.html`,
    alt: "Aliv.iA — Programa de exercícios",
  },
  "pre-assessment": {
    title: "Pré-avaliação | Aliv.iA",
    description: "Responda sua pré-avaliação online antes da consulta de fisioterapia.",
    image: `${SITE}/social/pre-avaliacao.jpg`,
    page: `${SITE}/social/pre-avaliacao.html`,
    alt: "Aliv.iA — Pré-avaliação",
  },
  reassessment: {
    title: "Reavaliação | Aliv.iA",
    description: "Responda sua reavaliação online para acompanhar sua evolução na fisioterapia.",
    image: `${SITE}/social/reavaliacao.jpg`,
    page: `${SITE}/social/reavaliacao.html`,
    alt: "Aliv.iA — Reavaliação",
  },
  checkin: {
    title: "Check-in | Aliv.iA",
    description: "Registre como você está hoje para apoiar seu acompanhamento entre as consultas.",
    image: `${SITE}/social/checkin.jpg`,
    page: `${SITE}/social/checkin.html`,
    alt: "Aliv.iA — Check-in",
  },
};

/** Generic public metadata only: no patient, professional or clinical data. */
export function socialPreviewForTarget(rawTarget: string) {
  let target: URL;
  try { target = new URL(rawTarget); } catch { return null; }
  if (target.protocol !== "https:" || !["aliviawebapp.com.br", "www.aliviawebapp.com.br", "aliviawebapp.lovable.app"].includes(target.hostname)) return null;
  const path = target.pathname.replace(/\/+$/, "");
  let kind: SocialPreviewKind | null = null;
  if (/^\/hep\/[^/]+$/.test(path)) kind = "hep";
  else if (/^\/carga\/[^/]+$/.test(path)) kind = "checkin";
  else if (/^\/assessment\/(professional|clinic)\/[^/]+$/.test(path)) {
    kind = target.searchParams.has("reassessment") ? "reassessment" : "pre-assessment";
  }
  if (!kind) return null;
  return { ...PREVIEWS[kind], kind, target: target.href };
}

/** WhatsApp can use Facebook's crawler as well as its own user agent. */
export function isSocialPreviewCrawler(userAgent: string | null): boolean {
  return /facebookexternalhit|facebot|whatsapp|twitterbot|linkedinbot|telegrambot|slackbot|discordbot/i.test(userAgent || "");
}

/**
 * Social crawlers follow this redirect to a real static HTML page on the app
 * host. People still receive the original target's direct 302 in `s`.
 */
export function socialPreviewLocation(rawTarget: string): string | null {
  const preview = socialPreviewForTarget(rawTarget);
  return preview ? `${preview.page}?to=${encodeURIComponent(preview.target)}` : null;
}
