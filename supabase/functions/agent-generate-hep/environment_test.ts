import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  allowedInEnvironment, effectiveEnvironment, environmentInstruction,
  gymAccessFromAnamnesis, isGymOnlyExercise, requestedEnvironment,
} from "./environment.ts";

const catalog = [
  { name_pt: "Leg Press 45°" }, { name_pt: "Agachamento no Smith" }, { name_pt: "Cadeira Extensora" },
  { name_pt: "Stiff com Barra" }, { name_pt: "Remada Baixa no Cabo" }, { name_pt: "Tríceps na Polia" },
  { name_pt: "Hiperextensão Lombar (Banco Romano)" }, { name_pt: "Levantamento Terra (Deadlift)" },
  { name_pt: "Puxada na Barra Fixa" }, { name_pt: "Supino Reto com Barra" },
  { name_pt: "Afundo (Lunge) com Halteres" }, { name_pt: "Ponte de Glúteo" },
  { name_pt: "Rotação Externa com Faixa" }, { name_pt: "Cadeira do Faraó (McKenzie Press-up)" },
  { name_pt: "Deslizamento do Braço na Mesa" }, { name_pt: "Levantamento terra romeno com halteres" },
];
const homeNames = ["Afundo (Lunge) com Halteres", "Ponte de Glúteo", "Rotação Externa com Faixa",
  "Cadeira do Faraó (McKenzie Press-up)", "Deslizamento do Braço na Mesa", "Levantamento terra romeno com halteres"];

Deno.test("unknown or missing choice means the system decides", () => {
  assertEquals(requestedEnvironment(undefined), "auto");
  assertEquals(requestedEnvironment("garage"), "auto");
  assertEquals(requestedEnvironment("gym"), "gym");
});

Deno.test("gym access is read from the self-assessment answer", () => {
  assertEquals(gymAccessFromAnamnesis({ hasGymAccess: "anamnesis.gym.yes" }), "gym");
  assertEquals(gymAccessFromAnamnesis({ hasGymAccess: "anamnesis.gym.no" }), "home");
  assertEquals(gymAccessFromAnamnesis({ hasGymAccess: ["yes"] }), "gym");
  assertEquals(gymAccessFromAnamnesis({}), null);
  assertEquals(gymAccessFromAnamnesis(null), null);
});

Deno.test("home and hybrid never keep machine, barbell or cable exercises", () => {
  assertEquals(allowedInEnvironment(catalog, "home").map((e) => e.name_pt), homeNames);
  assertEquals(allowedInEnvironment(catalog, "hybrid").map((e) => e.name_pt), homeNames);
  assertEquals(isGymOnlyExercise({ name_pt: "Ponte de Glúteo" }), false);
});

Deno.test("gym and undecided keep the whole catalog", () => {
  assertEquals(allowedInEnvironment(catalog, "gym").length, catalog.length);
  assertEquals(allowedInEnvironment(catalog, "auto").length, catalog.length);
});

Deno.test("the professional's choice wins over the model and the patient's answer", () => {
  assertEquals(effectiveEnvironment("home", "gym", { hasGymAccess: "anamnesis.gym.yes" }), "home");
  assertEquals(effectiveEnvironment("gym", "home", { hasGymAccess: "anamnesis.gym.no" }), "gym");
});

Deno.test("undecided: model reading, then the patient's answer, then home", () => {
  assertEquals(effectiveEnvironment("auto", "hybrid", { hasGymAccess: "anamnesis.gym.no" }), "hybrid");
  assertEquals(effectiveEnvironment("auto", "nonsense", { hasGymAccess: "anamnesis.gym.yes" }), "gym");
  assertEquals(effectiveEnvironment("auto", undefined, {}), "home");
});

Deno.test("the prompt states a fixed choice and the patient's declared access", () => {
  assertEquals(environmentInstruction("gym", {}).includes('O PROFISSIONAL FIXOU O AMBIENTE: "gym"'), true);
  assertEquals(environmentInstruction("auto", { hasGymAccess: "anamnesis.gym.yes" }).includes("declarou TER acesso"), true);
  assertEquals(environmentInstruction("auto", {}).includes("não registra acesso"), true);
});
