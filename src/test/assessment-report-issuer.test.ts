// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const PRO_USER = "00000000-0000-0000-0000-0000000000a0";
const PRO = "00000000-0000-0000-0000-00000000000a";
const CLINIC = "00000000-0000-0000-0000-0000000000c1";
const PATIENT = "00000000-0000-0000-0000-000000000011";
const OTHER_PATIENT = "00000000-0000-0000-0000-000000000012";
const SOLO = "00000000-0000-0000-0000-0000000000a1";
const SOLO_PRIVATE = "00000000-0000-0000-0000-0000000000a2";
const CLINIC_A = "00000000-0000-0000-0000-0000000000a3";

let db: PGlite;
const as = (uid: string) => db.exec(`SET test.uid = '${uid}'; SET test.role = 'authenticated'`);
const issuer = async (id: string) => (await db.query<Record<string, unknown>>(`SELECT * FROM public.get_assessment_report_issuer('${id}')`)).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.role', true), '') $$;
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.professionals(id uuid PRIMARY KEY, user_id uuid, paid boolean DEFAULT true, full_name text, crefito text, city text,
      logo_url text, is_student boolean, active_profile_mode text, student_institution text, student_period text, signature_image_url text);
    CREATE TABLE public.clinic_members(user_id uuid, clinic_id uuid, role text);
    CREATE TABLE public.accounts(id uuid PRIMARY KEY, email text);
    CREATE TABLE public.assessments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, patient_email text,
      professional_id uuid, clinic_id uuid, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.patient_link_email(_user_id uuid) RETURNS text LANGUAGE sql STABLE AS $$ SELECT email FROM public.accounts WHERE id = _user_id $$;
    CREATE FUNCTION public.has_active_pro_subscription(_p uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
    CREATE FUNCTION public.is_clinic_clinician(_u uuid, _c uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
    INSERT INTO public.professionals(id, user_id, full_name, crefito, city, signature_image_url)
      VALUES ('${PRO}','${PRO_USER}','Fisio Exemplo','000000-F','Cidade','${PRO_USER}/assinatura.png');
    INSERT INTO public.accounts VALUES ('${PATIENT}','maria@x.com'), ('${OTHER_PATIENT}','outra@x.com');
  `);
  await db.exec(readFileSync("drizzle/migrations/0123_assessment_patient_release.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0130_assessment_report_issuer_for_patient.sql", "utf8"));
  await db.exec(`
    INSERT INTO public.assessments(id, patient_email, professional_id, patient_released) VALUES ('${SOLO}','maria@x.com','${PRO}', true);
    INSERT INTO public.assessments(id, patient_email, professional_id, patient_released) VALUES ('${SOLO_PRIVATE}','maria@x.com','${PRO}', false);
    INSERT INTO public.assessments(id, patient_email, professional_id, clinic_id, patient_released) VALUES ('${CLINIC_A}','maria@x.com','${PRO}','${CLINIC}', true);
  `);
});

describe("emissor do relatório lido pelo paciente", () => {
  it("avaliação liberada do profissional autônomo devolve nome, conselho e cidade, nunca a assinatura", async () => {
    await as(PATIENT);
    const rows = await issuer(SOLO);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ full_name: "Fisio Exemplo", crefito: "000000-F", city: "Cidade" });
    expect(Object.keys(rows[0])).not.toContain("signature_image_url");
  });
  it("avaliação não liberada, de outro paciente ou de clínica não devolve emissor", async () => {
    await as(PATIENT);
    expect(await issuer(SOLO_PRIVATE)).toEqual([]);
    expect(await issuer(CLINIC_A)).toEqual([]);
    await as(OTHER_PATIENT);
    expect(await issuer(SOLO)).toEqual([]);
  });
});
