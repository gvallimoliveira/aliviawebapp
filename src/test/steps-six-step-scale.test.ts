// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const PRO_USER = "00000000-0000-0000-0000-0000000000a0";
const PRO = "00000000-0000-0000-0000-00000000000a";
const OTHER_USER = "00000000-0000-0000-0000-0000000000b0";
const THERAPIST = "00000000-0000-0000-0000-0000000000c0";
const SECRETARY = "00000000-0000-0000-0000-0000000000d0";
const PATIENT_USER = "00000000-0000-0000-0000-0000000000e0";
const CLINIC = "00000000-0000-0000-0000-0000000000cc";
const P = (n: number) => `00000000-0000-0000-0000-0000000001${String(n).padStart(2, "0")}`;

const dir = "drizzle/migrations";
const file = process.env.STEPS_MIGRATION || `${dir}/${readdirSync(dir).find((f) => f.endsWith("steps_six_step_scale.sql"))}`;
const sql = readFileSync(file, "utf8");
const MARK = "-- Previsão de alta";
const head = sql.slice(0, sql.indexOf(MARK));
const tail = sql.slice(sql.indexOf(MARK));

let db: PGlite;
const as = (uid: string) => db.exec(`SET test.uid = '${uid}'`);
const rows = async (q: string) => (await db.query<any>(q)).rows;
const planOf = async (n: number) => (await rows(`SELECT * FROM periodization_plans WHERE patient_id = '${P(n)}'`))[0];

/** Paciente n com plano e, opcionalmente, a fase do macrociclo marcada antes da migração. */
const seed = (n: number, macro: string | null, opts: { clinic?: boolean; status?: string; email?: string } = {}) => `
  INSERT INTO patients(id, full_name, email, professional_id, clinic_id) VALUES ('${P(n)}', 'Paciente ${n}', ${opts.email ? `'${opts.email}'` : "NULL"}, ${opts.clinic ? "NULL" : `'${PRO}'`}, ${opts.clinic ? `'${CLINIC}'` : "NULL"});
  INSERT INTO periodization_plans(id, patient_id, professional_id, clinic_id, status) VALUES ('${P(n)}', '${P(n)}', ${opts.clinic ? "NULL" : `'${PRO}'`}, ${opts.clinic ? `'${CLINIC}'` : "NULL"}, '${opts.status ?? "active"}');
  ${macro ? `INSERT INTO periodization_cycles(plan_id, level, name, sort_order, is_current, marked_current_at) VALUES ('${P(n)}', 'macro', '${macro}', 1, true, now() - interval '5 weeks');` : ""}
`;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text);
    CREATE TABLE professionals(id uuid, user_id uuid);
    CREATE TABLE patients(id uuid PRIMARY KEY, full_name text, email text, professional_id uuid, clinic_id uuid);
    CREATE TABLE periodization_plans(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_id uuid NOT NULL, professional_id uuid, clinic_id uuid, status text NOT NULL DEFAULT 'active', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    CREATE TABLE periodization_cycles(id uuid DEFAULT gen_random_uuid(), plan_id uuid, level text, name text, sort_order int, is_current boolean DEFAULT false, marked_current_at timestamptz);
    CREATE FUNCTION is_clinic_member(_u uuid, _c uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _c = '${CLINIC}'::uuid AND _u IN ('${THERAPIST}'::uuid, '${SECRETARY}'::uuid) $$;
    CREATE FUNCTION is_clinic_clinician(_u uuid, _c uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _c = '${CLINIC}'::uuid AND _u = '${THERAPIST}'::uuid $$;
    CREATE FUNCTION can_access_patient(_p uuid, _u uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM patients pt WHERE pt.id = _p AND (pt.professional_id IN (SELECT id FROM professionals WHERE user_id = _u) OR (pt.clinic_id IS NOT NULL AND is_clinic_member(_u, pt.clinic_id)))) $$;
    CREATE FUNCTION patient_link_email(_u uuid) RETURNS text LANGUAGE sql STABLE AS $$ SELECT email FROM auth.users WHERE id = _u $$;
    CREATE FUNCTION my_effective_care_endings() RETURNS TABLE(kind text, provider_id uuid) LANGUAGE sql STABLE AS $$ SELECT NULL::text, NULL::uuid WHERE false $$;
    CREATE FUNCTION get_steps_phase_overview(uuid, uuid) RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
    INSERT INTO professionals VALUES ('${PRO}', '${PRO_USER}');
    INSERT INTO auth.users VALUES ('${PATIENT_USER}', 'marina@x.com');
    ${seed(1, "Cicatrização tecidual")}
    ${seed(2, "Hipertrofia e força", { email: "marina@x.com" })}
    ${seed(3, "Potência e transição")}
    ${seed(4, "Retorno ao esporte")}
    ${seed(5, "Controle de dor e inflamação")}
    ${seed(6, "Acompanhamento e prevenção")}
    ${seed(7, "Temporada 2026 – 200 m")}
    ${seed(8, null)}
    ${seed(9, "Hipertrofia e força", { status: "completed" })}
    ${seed(10, null, { clinic: true })}
  `);
  await db.exec(head);
}, 30000);

afterAll(async () => { await db.close(); });

describe("migração do macrociclo para o degrau do STEPS", () => {
  it("leva cada fase marcada ao degrau equivalente e pede revisão", async () => {
    const got = Object.fromEntries((await rows(`SELECT patient_id, steps_step, steps_step_review FROM periodization_plans`)).map((r) => [r.patient_id, [r.steps_step, r.steps_step_review]]));
    expect(got[P(1)]).toEqual(["2", true]); // Cicatrização tecidual → degrau 2
    expect(got[P(2)]).toEqual(["4", true]);
    expect(got[P(3)]).toEqual(["5", true]);
    expect(got[P(4)]).toEqual(["6", true]);
    expect(got[P(5)]).toEqual(["1", true]);
    expect(got[P(6)]).toEqual(["maintenance", false]); // já era marcação explícita
  });

  it("fase com nome próprio, plano sem fase e plano com alta ficam sem degrau", async () => {
    for (const n of [7, 8, 9]) expect((await planOf(n)).steps_step).toBeNull();
  });

  it("registra a migração no histórico e preserva há quanto tempo a fase estava marcada", async () => {
    const h = await rows(`SELECT source, step FROM steps_step_history WHERE plan_id = '${P(2)}'`);
    expect(h).toEqual([{ source: "migration", step: "4" }]);
    await as(PRO_USER);
    const o = (await rows(`SELECT * FROM get_steps_step_overview(NULL, '${PRO}')`)).find((r) => r.patient_id === P(2));
    expect(o).toMatchObject({ step: "4", weeks_in_step: 5, needs_review: true });
  });
});

describe("quem muda o degrau", () => {
  it("o profissional que atende avança, volta e pula degraus; cada mudança entra no histórico com autor", async () => {
    await as(PRO_USER);
    for (const step of ["5", "3", "6"]) await db.exec(`UPDATE periodization_plans SET steps_step = '${step}' WHERE id = '${P(3)}'`);
    const plan = await planOf(3);
    expect(plan).toMatchObject({ steps_step: "6", steps_step_review: false, steps_step_by: PRO_USER });
    const h = await rows(`SELECT step, previous_step, source, changed_by FROM steps_step_history WHERE plan_id = '${P(3)}' AND source = 'manual' ORDER BY changed_at, step`);
    expect(h.map((r) => `${r.previous_step}>${r.step}`).sort()).toEqual(["3>6", "5>3"]); // 5→5 não é mudança
    expect(h.every((r) => r.changed_by === PRO_USER)).toBe(true);
  });

  it("confirmar o degrau migrado limpa o aviso sem reiniciar a contagem de semanas", async () => {
    await as(PRO_USER);
    const before = (await planOf(1)).steps_step_at;
    await db.exec(`UPDATE periodization_plans SET steps_step_review = false WHERE id = '${P(1)}'`);
    const after = await planOf(1);
    expect(after.steps_step_review).toBe(false);
    expect(String(after.steps_step_at)).toBe(String(before));
    expect((await rows(`SELECT source FROM steps_step_history WHERE plan_id = '${P(1)}' ORDER BY changed_at DESC LIMIT 1`))[0].source).toBe("confirmed");
  });

  it("outro profissional e a secretária não mudam o degrau; a equipe clínica muda", async () => {
    await as(OTHER_USER);
    await expect(db.exec(`UPDATE periodization_plans SET steps_step = '1' WHERE id = '${P(4)}'`)).rejects.toThrow(/STEPS/);
    await as(SECRETARY);
    await expect(db.exec(`UPDATE periodization_plans SET steps_step = '2' WHERE id = '${P(10)}'`)).rejects.toThrow(/STEPS/);
    await as(THERAPIST);
    await db.exec(`UPDATE periodization_plans SET steps_step = '2' WHERE id = '${P(10)}'`);
    expect((await planOf(10)).steps_step).toBe("2");
  });

  it("data, autor e aviso de revisão não podem ser forjados; valor fora da escala é recusado", async () => {
    await as(PRO_USER);
    await db.exec(`UPDATE periodization_plans SET steps_step = '4', steps_step_at = '2020-01-01', steps_step_by = '${OTHER_USER}', steps_step_review = true WHERE id = '${P(8)}'`);
    const plan = await planOf(8);
    expect(plan.steps_step_by).toBe(PRO_USER);
    expect(plan.steps_step_review).toBe(false);
    expect(new Date(plan.steps_step_at).getFullYear()).toBeGreaterThan(2020);
    await expect(db.exec(`UPDATE periodization_plans SET steps_step = '7' WHERE id = '${P(8)}'`)).rejects.toThrow();
  });

  it("mudar outra coisa no plano não mexe no degrau nem no histórico", async () => {
    await as(SECRETARY);
    const before = (await rows(`SELECT count(*)::int n FROM steps_step_history`))[0].n;
    await db.exec(`UPDATE periodization_plans SET updated_at = now() WHERE id = '${P(10)}'`);
    expect((await rows(`SELECT count(*)::int n FROM steps_step_history`))[0].n).toBe(before);
  });

  it("alta e retomada entram no histórico", async () => {
    await as(PRO_USER);
    await db.exec(`UPDATE periodization_plans SET status = 'completed' WHERE id = '${P(5)}'`);
    await db.exec(`UPDATE periodization_plans SET status = 'active', steps_step = '6' WHERE id = '${P(5)}'`);
    const h = await rows(`SELECT step, previous_step, source FROM steps_step_history WHERE plan_id = '${P(5)}' AND source <> 'migration' ORDER BY changed_at, source`);
    expect(h).toContainEqual({ step: "discharge", previous_step: "1", source: "discharge" });
    expect(h).toContainEqual({ step: "6", previous_step: "discharge", source: "manual" });
  });
});

describe("o que o paciente e os indicadores leem", () => {
  it("o paciente recebe o degrau do STEPS (n/6), nunca a fase do macrociclo", async () => {
    await as(PATIENT_USER);
    const r = await rows(`SELECT * FROM get_my_steps_phases()`);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ kind: "professional", provider_id: PRO, step: "4", phase_name: "Força e controle motor geral", phase_position: 4, total_phases: 6, discharged: false });
    expect(r[0].marked_at).toBeTruthy();
  });

  it("acompanhamento e prevenção vai sem posição; alta aparece como alta; sem degrau não aparece nada", async () => {
    await as(PRO_USER);
    await db.exec(`UPDATE periodization_plans SET steps_step = 'maintenance' WHERE id = '${P(2)}'`);
    await as(PATIENT_USER);
    expect((await rows(`SELECT * FROM get_my_steps_phases()`))[0]).toMatchObject({ step: "maintenance", phase_position: null });
    await db.exec(`SET test.uid = ''`);
    await db.exec(`UPDATE periodization_plans SET status = 'completed' WHERE id = '${P(2)}'`);
    await as(PATIENT_USER);
    expect((await rows(`SELECT * FROM get_my_steps_phases()`))[0]).toMatchObject({ discharged: true, step: null, phase_name: null });
    await db.exec(`SET test.uid = ''`);
    await db.exec(`UPDATE periodization_plans SET status = 'active', steps_step = NULL WHERE id = '${P(2)}'`);
    await as(PATIENT_USER);
    expect(await rows(`SELECT * FROM get_my_steps_phases()`)).toHaveLength(0);
    await db.exec(`SET test.uid = ''`);
    expect(await rows(`SELECT * FROM get_my_steps_phases()`)).toHaveLength(0);
  });

  it("o indicador lista só planos ativos com degrau e recusa quem não é do escopo", async () => {
    await as(PRO_USER);
    const o = await rows(`SELECT * FROM get_steps_step_overview(NULL, '${PRO}')`);
    expect(o.map((r) => r.patient_id)).not.toContain(P(7));
    expect(o.map((r) => r.patient_id)).not.toContain(P(9));
    await as(OTHER_USER);
    await expect(db.query(`SELECT * FROM get_steps_step_overview(NULL, '${PRO}')`)).rejects.toThrow(/Not authorized/);
  });

  it("a previsão de alta pesa o degrau do STEPS e não mais as fases do macrociclo", () => {
    expect(tail).toContain("pl.steps_step ~ '^[1-6]$'");
    expect(tail).not.toContain("periodization_cycles");
  });
});
