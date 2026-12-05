// YouTube helpers shared by the patient panel preview; the public exercise link keeps its own resolver.
export const youtubeVideoId = (url: string | null | undefined): string | null => {
  if (!url) return null;
  const m = url.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
};

export const youtubeEmbedUrl = (videoId: string): string =>
  `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`;

export type HepPatientContext = { email: string | null; hasAccount: boolean; checkinToken: string | null };

/** Reads the server answer defensively: anything unexpected means "no context", never a guessed e-mail. */
export const readHepPatientContext = (raw: unknown): HepPatientContext | null => {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const email = typeof r.email === "string" && r.email.includes("@") ? r.email : null;
  const checkinToken = typeof r.checkin_token === "string" && r.checkin_token.length >= 8 ? r.checkin_token : null;
  return { email, hasAccount: email !== null && r.has_account === true, checkinToken };
};

/** First screen of the optional sign-in: a known account signs in, a known e-mail without one creates the access. */
export const hepAccessMode = (ctx: HepPatientContext | null): "login" | "signup" =>
  ctx?.email && !ctx.hasAccount ? "signup" : "login";
