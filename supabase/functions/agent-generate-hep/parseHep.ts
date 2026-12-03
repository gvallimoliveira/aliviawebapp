// Reads the model's HEP answer. A reply cut by the output limit is not valid
// JSON, so the complete exercises already written are recovered instead of
// discarding the whole programme.

export type ParsedHep = {
  level?: string | null;
  level_rationale?: string | null;
  items: any[];
  notes?: string | null;
  truncated: boolean;
};

function stripFences(raw: string): string {
  return raw.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();
}

/** Complete top-level objects inside the array that starts at `from`. */
function completeObjects(text: string, from: number): any[] {
  const out: any[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; continue; }
    if (c === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0 && start >= 0) {
        try { out.push(JSON.parse(text.slice(start, i + 1))); } catch { /* skip */ }
        start = -1;
      }
    } else if (c === "]" && depth === 0) {
      break;
    }
  }
  return out;
}

function stringField(text: string, key: string): string | null {
  const m = text.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  if (!m) return null;
  try { return JSON.parse(`"${m[1]}"`); } catch { return null; }
}

export function parseHepResponse(raw: unknown): ParsedHep {
  const text = stripFences(typeof raw === "string" ? raw : "");
  if (!text) return { items: [], truncated: false };
  try {
    const full = JSON.parse(text);
    return {
      level: full?.level ?? null,
      level_rationale: full?.level_rationale ?? null,
      items: Array.isArray(full?.items) ? full.items : [],
      notes: full?.notes ?? null,
      truncated: false,
    };
  } catch { /* fall through to recovery */ }

  const itemsAt = text.search(/"items"\s*:\s*\[/);
  const items = itemsAt >= 0 ? completeObjects(text, text.indexOf("[", itemsAt) + 1) : [];
  return {
    level: stringField(text, "level"),
    level_rationale: stringField(text, "level_rationale"),
    items,
    notes: stringField(text, "notes"),
    truncated: true,
  };
}
