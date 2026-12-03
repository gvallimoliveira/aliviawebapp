// @vitest-environment node
import { it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const ME = "00000000-0000-0000-0000-000000000001";
const PRO_A = "00000000-0000-0000-0000-00000000000a";
const PRO_C = "00000000-0000-0000-0000-00000000000c";
const CLINIC = "00000000-0000-0000-0000-0000000000cc";

it("names the prescriber of each active program: the clinic for clinic programs, else the solo professional", async () => {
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
    INSERT INTO public.clinics VALUES ('${CLINIC}','Clínica C',null);
    INSERT INTO public.professionals VALUES ('${PRO_A}','Dr. A',null,true),('${PRO_C}','Dra. C',null,true);
    INSERT INTO public.assessments VALUES
      ('00000000-0000-0000-0000-0000000000a1','${ME}',null,'${PRO_A}',null,now()-interval '30 days'),
      ('00000000-0000-0000-0000-0000000000c1','${ME}',null,'${PRO_C}','${CLINIC}',now()-interval '30 days');
    INSERT INTO public.exercise_programs VALUES
      ('00000000-0000-0000-0000-0000000000a2','${PRO_A}',null,'00000000-0000-0000-0000-0000000000a1','Ana',null,now()+interval '30 days',now()),
      ('00000000-0000-0000-0000-0000000000c2','${PRO_C}','${CLINIC}','00000000-0000-0000-0000-0000000000c1','Ana',null,now()+interval '30 days',now());
  `);
  await db.exec(readFileSync("drizzle/migrations/0102_patient_care_endings.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0103_exercise_program_providers.sql", "utf8"));
  const rows = async () => (await db.query<{ kind: string; provider_name: string }>(
    "SELECT kind, provider_name FROM public.get_my_exercise_program_providers() ORDER BY provider_name")).rows;

  expect(await rows()).toEqual([{ kind: "clinic", provider_name: "Clínica C" }, { kind: "professional", provider_name: "Dr. A" }]);

  // An ended care link takes its programs out of the grouping too.
  await db.query("SELECT public.end_my_care_provider('clinic',$1)", [CLINIC]);
  expect(await rows()).toEqual([{ kind: "professional", provider_name: "Dr. A" }]);
}, 30000);
