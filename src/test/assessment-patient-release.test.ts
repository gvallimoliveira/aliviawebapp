// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const PRO_USER = "00000000-0000-0000-0000-0000000000a0";
const OTHER_PRO_USER = "00000000-0000-0000-0000-0000000000b0";
const PRO = "00000000-0000-0000-0000-00000000000a";
const OTHER_PRO = "00000000-0000-0000-0000-00000000000b";
const CLINIC = "00000000-0000-0000-0000-0000000000c1";
const THERAPIST = "00000000-0000-0000-0000-0000000000c2";
const SECRETARY = "00000000-0000-0000-0000-0000000000c3";
const PATIENT = "00000000-0000-0000-0000-000000000011";
const SOLO = "00000000-0000-0000-0000-0000000000a1";
const SOLO_OLD = "00000000-0000-0000-0000-0000000000a2";
const CLINIC_A = "00000000-0000-0000-0000-0000000000a3";
const SELF_BY_EMAIL = "00000000-0000-0000-0000-0000000000a4";
const OWN = "00000000-0000-0000-0000-0000000000a5";

let db: PGlite;
const as = (uid: string, role = "authenticated") => db.exec(`SET test.uid = '${uid}'; SET test.role = '${role}'`);
const privileged = () => db.exec(`SET test.uid = ''; SET test.role = ''`);
const ids = async (sql: string) => (await db.query<{ id: string }>(sql)).rows.map((r) => r.id).sort();
const mine = () => ids(`SELECT id FROM public.get_my_assessments()`);
const opens = async (id: string) => (await ids(`SELECT id FROM public.get_my_assessment('${id}')`)).length === 1;
const release = (id: string, on: boolean) => db.query(`SELECT public.set_assessment_patient_release('${id}', ${on})`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.role', true), '') $$;
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.professionals(id uuid PRIMARY KEY, user_id uuid, paid boolean DEFAULT true);
    CREATE TABLE public.clinic_members(user_id uuid, clinic_id uuid, role text);
    CREATE TABLE public.accounts(id uuid PRIMARY KEY, email text);
    CREATE TABLE public.assessments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, patient_email text,
      professional_id uuid, clinic_id uuid, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.patient_link_email(_user_id uuid) RETURNS text LANGUAGE sql STABLE AS $$ SELECT email FROM public.accounts WHERE id = _user_id $$;
    CREATE FUNCTION public.has_active_pro_subscription(_p uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce((SELECT paid FROM public.professionals WHERE id = _p), false) $$;
    CREATE FUNCTION public.is_clinic_clinician(_u uuid, _c uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.clinic_members m WHERE m.user_id = _u AND m.clinic_id = _c AND m.role <> 'secretary') $$;
    INSERT INTO public.professionals(id, user_id) VALUES ('${PRO}','${PRO_USER}'), ('${OTHER_PRO}','${OTHER_PRO_USER}');
    INSERT INTO public.clinic_members VALUES ('${THERAPIST}','${CLINIC}','therapist'), ('${SECRETARY}','${CLINIC}','secretary');
    INSERT INTO public.accounts VALUES ('${PATIENT}','maria@x.com');
    -- Rows that exist before the feature: they must start unreleased.
    INSERT INTO public.assessments(id, patient_email, professional_id) VALUES ('${SOLO_OLD}','maria@x.com','${PRO}');
  `);
  await db.exec(readFileSync("drizzle/migrations/0123_assessment_patient_release.sql", "utf8"));
  await db.exec(`
    INSERT INTO public.assessments(id, patient_email, professional_id) VALUES ('${SOLO}','Maria@x.com ','${PRO}');
    INSERT INTO public.assessments(id, patient_email, clinic_id) VALUES ('${CLINIC_A}','maria@x.com','${CLINIC}');
    INSERT INTO public.assessments(id, patient_email) VALUES ('${SELF_BY_EMAIL}','maria@x.com');
    INSERT INTO public.assessments(id, user_id) VALUES ('${OWN}','${PATIENT}');
  `);
});

describe("liberação da avaliação ao paciente", () => {
  it("avaliações do profissional e da clínica, inclusive as antigas, começam fora do painel do paciente", async () => {
    await as(PATIENT);
    // As autoavaliações do próprio paciente seguem visíveis sem liberação.
    expect(await mine()).toEqual([SELF_BY_EMAIL, OWN].sort());
    expect(await opens(SOLO_OLD)).toBe(false);
    expect(await opens(SOLO)).toBe(false);
    expect(await opens(CLINIC_A)).toBe(false);
  });

  it("o profissional dono libera e o paciente passa a listar e abrir só essa avaliação", async () => {
    await as(PRO_USER);
    await release(SOLO, true);
    await as(PATIENT);
    expect(await mine()).toEqual([SOLO, SELF_BY_EMAIL, OWN].sort());
    expect(await opens(SOLO)).toBe(true);
    expect(await opens(SOLO_OLD)).toBe(false);
  });

  it("recolher a liberação tira a avaliação do painel do paciente", async () => {
    await as(PRO_USER);
    await release(SOLO, false);
    await as(PATIENT);
    expect(await opens(SOLO)).toBe(false);
    expect(await mine()).not.toContain(SOLO);
  });

  it("na clínica, quem atende libera; a secretaria não", async () => {
    await as(SECRETARY);
    await expect(release(CLINIC_A, true)).rejects.toThrow("Sem permissão");
    await as(THERAPIST);
    await release(CLINIC_A, true);
    await as(PATIENT);
    expect(await opens(CLINIC_A)).toBe(true);
  });

  it("outro profissional, o próprio paciente, PRO sem assinatura e visitante não liberam", async () => {
    for (const uid of [OTHER_PRO_USER, PATIENT, THERAPIST]) {
      await as(uid);
      await expect(release(SOLO, true)).rejects.toThrow("Sem permissão");
    }
    await db.exec(`UPDATE public.professionals SET paid = false WHERE id = '${PRO}'`);
    await as(PRO_USER);
    await expect(release(SOLO, true)).rejects.toThrow("Sem permissão");
    await db.exec(`UPDATE public.professionals SET paid = true WHERE id = '${PRO}'`);
    await db.exec(`SET test.uid = ''; SET test.role = 'anon'`);
    await expect(release(SOLO, true)).rejects.toThrow("Sem permissão");
    await as(PATIENT);
    expect(await opens(SOLO)).toBe(false);
  });

  it("gravar direto na avaliação não muda a liberação: nem ao criar, nem ao editar", async () => {
    await as("", "anon");
    await db.exec(`UPDATE public.assessments SET patient_released = true WHERE id = '${SOLO}'`);
    const created = "00000000-0000-0000-0000-0000000000a9";
    await db.exec(`INSERT INTO public.assessments(id, patient_email, professional_id, patient_released) VALUES ('${created}','maria@x.com','${PRO}', true)`);
    await as(PRO_USER);
    await db.exec(`UPDATE public.assessments SET patient_released = true WHERE id = '${SOLO_OLD}'`);
    await privileged();
    const flags = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM public.assessments WHERE patient_released AND id IN ('${SOLO}','${SOLO_OLD}','${created}')`);
    expect(flags.rows[0].n).toBe(0);
  });
});
