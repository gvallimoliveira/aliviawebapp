import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseHepResponse } from "./parseHep.ts";

const full = JSON.stringify({
  level: "intermediate",
  level_rationale: "Dor controlada.",
  items: [
    { exercise_id: "a", sets: "3", reps: "10", frequency: "3x/semana", observations: 'Usar "faixa" {leve}' },
    { exercise_id: "b", sets: "2", reps: "8", frequency: "3x/semana", observations: "ok" },
    { exercise_id: "c", sets: "2", reps: "8", frequency: "3x/semana", observations: "ok" },
  ],
  notes: "Observe 24h.",
});

Deno.test("complete answer is read as is", () => {
  const r = parseHepResponse(full);
  assertEquals(r.truncated, false);
  assertEquals(r.items.length, 3);
  assertEquals(r.notes, "Observe 24h.");
});

Deno.test("answer cut by the output limit keeps the finished exercises", () => {
  const cut = full.slice(0, full.indexOf('"exercise_id":"c"') + 30);
  const r = parseHepResponse(cut);
  assertEquals(r.truncated, true);
  assertEquals(r.items.map((i: any) => i.exercise_id), ["a", "b"]);
  assertEquals(r.level, "intermediate");
  assertEquals(r.items[0].observations, 'Usar "faixa" {leve}');
});

Deno.test("fenced answer and empty answer", () => {
  assertEquals(parseHepResponse("```json\n" + full + "\n```").items.length, 3);
  assertEquals(parseHepResponse("").items.length, 0);
  assertEquals(parseHepResponse("sem json").items.length, 0);
});
