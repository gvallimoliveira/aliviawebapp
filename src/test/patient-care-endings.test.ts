// @vitest-environment node
import { it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const ME = "00000000-0000-0000-0000-000000000001";
const PRO_A = "00000000-0000-0000-0000-00000000000a";
const PRO_B = "00000000-0000-0000-0000-00000000000b";

it("ending care hides only that provider, keeps records, and resumes on request or new clinical activity", async () => {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${ME}'::uuid $$;
    CREATE TABLE auth.users(id uuid,email text);
    CREATE TABLE public.clinics(id uuid,name text,logo_url text);
    CREATE TABLE public.professionals(id uuid,full_name text,logo_url text,active boolean);
    CREATE TABLE public.patients(id uuid,email text,full_name text,professional_id uuid,clinic_id uuid);
    CREATE TABLE public.assessments(id uuid,user_id uuid,patient_email text,professional_id uuid,clinic_id uuid,created_at timestamptz);
    CREATE TABLE public.exercise_programs(id uuid,professional_id uuid,clinic_id uuid,assessment_id uuid,patient_name text,notes text,expires_at timestamptz,created_at timestamptz);
    INSERT INTO auth.users VALUES ('${ME}','ana@example.com');
    INSERT INTO public.professionals VALUES ('${PRO_A}','Dr. A',null,true),('${PRO_B}','Dra. B',null,true);
    INSERT INTO public.assessments VALUES
      ('00000000-0000-0000-0000-0000000000a1','${ME}',null,'${PRO_A}',null,now()-interval '30 days'),
      ('00000000-0000-0000-0000-0000000000b1','${ME}',null,'${PRO_B}',null,now()-interval '30 days');
    INSERT INTO public.exercise_programs VALUES
      ('00000000-0000-0000-0000-0000000000a2','${PRO_A}',null,'00000000-0000-0000-0000-0000000000a1','Ana',null,now()+interval '30 days',now()-interval '20 days');
  `);
  await db.exec(readFileSync("drizzle/migrations/0102_patient_care_endings.sql", "utf8"));
  const names = async () => (await db.query<{ name: string }>("SELECT name FROM public.get_my_care_providers() ORDER BY name")).rows.map((r) => r.name);
  const heps = async () => (await db.query("SELECT 1 FROM public.get_my_active_exercise_programs()")).rows.length;
  const ended = async () => (await db.query<{ name: string }>("SELECT name FROM public.get_my_ended_care_providers()")).rows.map((r) => r.name);

  expect(await names()).toEqual(["Dr. A", "Dra. B"]);
  expect(await heps()).toBe(1);

  await db.query("SELECT public.end_my_care_provider('professional',$1)", [PRO_A]);
  expect(await names()).toEqual(["Dra. B"]);
  expect(await heps()).toBe(0);
  expect(await ended()).toEqual(["Dr. A"]);
  // The provider's records are untouched.
  expect((await db.query("SELECT 1 FROM public.assessments")).rows.length).toBe(2);
  expect((await db.query("SELECT 1 FROM public.exercise_programs")).rows.length).toBe(1);
  // A provider that is not (or no longer) linked cannot be ended.
  await expect(db.query("SELECT public.end_my_care_provider('professional',$1)", [PRO_A])).rejects.toThrow();

  await db.query("SELECT public.resume_my_care_provider('professional',$1)", [PRO_A]);
  expect(await names()).toEqual(["Dr. A", "Dra. B"]);
  expect(await heps()).toBe(1);

  // New clinical activity after the ending brings the link back on its own.
  await db.query("SELECT public.end_my_care_provider('professional',$1)", [PRO_A]);
  expect(await names()).toEqual(["Dra. B"]);
  await db.exec(`INSERT INTO public.assessments VALUES ('00000000-0000-0000-0000-0000000000a3','${ME}',null,'${PRO_A}',null,now()+interval '1 minute')`);
  expect(await names()).toEqual(["Dr. A", "Dra. B"]);
  expect(await ended()).toEqual([]);
});
