// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

const proUser = 'aaaaaaaa-0000-0000-0000-000000000001';
const pro = '33333333-3333-3333-3333-333333333333';
const clinic = '44444444-4444-4444-4444-444444444444';
const ana1 = '11111111-1111-1111-1111-111111111111';
const ana2 = '22222222-2222-2222-2222-222222222222';
const u1 = 'bbbbbbbb-0000-0000-0000-000000000001';
const u2 = 'bbbbbbbb-0000-0000-0000-000000000002';
const legacyUnique = '55555555-0000-0000-0000-000000000001';
const legacyNamesake = '55555555-0000-0000-0000-000000000002';
const prog = '55555555-0000-0000-0000-000000000003';
const itemA = '77777777-0000-0000-0000-00000000000a';
const itemB = '77777777-0000-0000-0000-00000000000b';
const bia = '11111111-1111-1111-1111-1111111111bb';
let db: PGlite;

const as = (uid: string | null) => db.exec(`SET test.uid = '${uid ?? ''}'`);
const one = async <T,>(sql: string) => (await db.query<T>(sql)).rows[0];

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE auth.users(id uuid, email text);
    CREATE TABLE public.professionals(id uuid, user_id uuid, full_name text);
    CREATE TABLE public.assessments(id uuid, user_id uuid, patient_email text, clinic_id uuid);
    CREATE TABLE public.patients(id uuid, full_name text, professional_id uuid, clinic_id uuid, email text, load_monitoring_enabled boolean DEFAULT false);
    CREATE TABLE public.exercise_library(id uuid PRIMARY KEY, name_pt text, body_region text, category text);
    CREATE TABLE public.exercise_programs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), professional_id uuid, clinic_id uuid, patient_name text, notes text,
      token text DEFAULT gen_random_uuid()::text, created_at timestamptz DEFAULT now(), expires_at timestamptz DEFAULT now() + interval '90 days', assessment_id uuid);
    CREATE TABLE public.exercise_program_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), program_id uuid REFERENCES public.exercise_programs(id) ON DELETE CASCADE,
      exercise_id uuid, custom_name text, sets text, reps text, frequency text, sort_order int DEFAULT 0, load_kg numeric, load_type text, body_region text);
    CREATE TABLE public.exercise_completions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, program_id uuid NOT NULL REFERENCES public.exercise_programs(id) ON DELETE CASCADE,
      exercise_item_id uuid NOT NULL, completed_at date NOT NULL DEFAULT CURRENT_DATE,
      CONSTRAINT exercise_completions_exercise_item_id_fkey FOREIGN KEY (exercise_item_id) REFERENCES public.exercise_program_items(id) ON DELETE CASCADE);
    CREATE TABLE public.periodization_links(id uuid DEFAULT gen_random_uuid(), patient_id uuid, plan_id uuid, audience text, token text, active boolean, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.my_effective_care_endings() RETURNS TABLE(kind text, provider_id uuid) LANGUAGE sql AS $$ SELECT NULL::text, NULL::uuid WHERE false $$;
    CREATE FUNCTION public.can_manage_hep(_professional_id uuid, _clinic_id uuid) RETURNS boolean LANGUAGE sql AS
      $$ SELECT EXISTS(SELECT 1 FROM public.professionals p WHERE p.id=_professional_id AND p.user_id=auth.uid()) $$;
    GRANT USAGE ON SCHEMA public,auth TO authenticated,anon;

    INSERT INTO auth.users VALUES('${u1}','ana1@example.com'),('${u2}','ana2@example.com');
    INSERT INTO professionals VALUES('${pro}','${proUser}','Fisio');
    -- two namesakes inside the same clinic, plus one unique patient
    INSERT INTO patients VALUES('${ana1}','Ana Lima','${pro}','${clinic}','ana1@example.com'),('${ana2}','Ana Lima','${pro}','${clinic}','ana2@example.com'),
      ('${bia}','Bia Souza','${pro}','${clinic}','bia@example.com');
    INSERT INTO exercise_programs(id, professional_id, clinic_id, patient_name) VALUES
      ('${legacyUnique}','${pro}','${clinic}','bia souza '),('${legacyNamesake}','${pro}','${clinic}','Ana Lima'),('${prog}','${pro}','${clinic}','Ana Lima');
    INSERT INTO exercise_program_items(id, program_id, custom_name, sets, reps, frequency, sort_order, body_region) VALUES
      ('${itemA}','${prog}','Ponte','3','10','3x/semana',0,'hip'),('${itemB}','${prog}','Prancha','3','30s','3x/semana',1,'lumbar');
    INSERT INTO exercise_completions(user_id, program_id, exercise_item_id, completed_at) VALUES('${u1}','${prog}','${itemA}','2026-01-01'),('${u1}','${prog}','${itemB}','2026-01-01');`);
  await db.exec(readFileSync('drizzle/migrations/0111_hep_patient_id_versions_effort.sql', 'utf8'));
  await db.exec(readFileSync('drizzle/migrations/0112_hep_completions_survive_item_removal.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db.close(); });

describe('patient identity by record ID', () => {
  it('links an old program only when a single record matches; namesakes stay unlinked', async () => {
    expect((await one<{ patient_id: string }>(`SELECT patient_id FROM exercise_programs WHERE id='${legacyUnique}'`)).patient_id).toBe(bia);
    expect((await one<{ patient_id: string | null }>(`SELECT patient_id FROM exercise_programs WHERE id='${legacyNamesake}'`)).patient_id).toBeNull();
  });

  it('shows a linked program only to the patient of that record, never to a namesake of the same clinic', async () => {
    await db.exec(`UPDATE exercise_programs SET patient_id='${ana1}' WHERE id='${prog}'`);
    const mine = async (uid: string) => { await as(uid); return (await db.query<{ program_id: string }>('SELECT program_id FROM get_my_active_exercise_programs()')).rows.map((r) => r.program_id); };
    expect(await mine(u1)).toContain(prog);
    expect(await mine(u2)).not.toContain(prog);
    await as(null);
  });

  it('exercise link resolves the linked record even when another patient has the same name', async () => {
    const token = (await one<{ token: string }>(`SELECT token FROM exercise_programs WHERE id='${prog}'`)).token;
    expect((await one<{ c: any }>(`SELECT get_hep_patient_context('${token}') AS c`)).c.email).toBe('ana1@example.com');
    const legacy = (await one<{ token: string }>(`SELECT token FROM exercise_programs WHERE id='${legacyNamesake}'`)).token;
    expect((await one<{ c: any }>(`SELECT get_hep_patient_context('${legacy}') AS c`)).c.email).toBeNull();
  });
});

describe('program versions and checklist history', () => {
  const versions = async () => (await db.query<{ version_no: number }>(`SELECT version_no FROM exercise_program_versions WHERE program_id='${prog}' ORDER BY 1`)).rows.map((r) => r.version_no);

  it('every existing program starts at version 1 and old marks are stamped with it', async () => {
    expect(await versions()).toEqual([1]);
    const m = await one<{ n: number }>(`SELECT count(*)::int AS n FROM exercise_completions c JOIN exercise_program_versions v ON v.id=c.version_id WHERE v.version_no=1 AND c.exercise_name IN ('Ponte','Prancha')`);
    expect(m.n).toBe(2);
  });

  it('refuses a caller without authority over the program', async () => {
    await as(u2);
    await expect(db.query(`SELECT snapshot_hep_version('${prog}')`)).rejects.toThrow('not_authorized');
    await as(null);
  });

  it('saving without changes keeps the version; saving a change creates the next one with the chosen effort', async () => {
    await as(proUser);
    expect((await one<{ v: number }>(`SELECT snapshot_hep_version('${prog}') AS v`)).v).toBe(1);
    await db.exec(`UPDATE exercise_program_items SET sets='4', effort='high' WHERE id='${itemA}'`);
    expect((await one<{ v: number }>(`SELECT snapshot_hep_version('${prog}') AS v`)).v).toBe(2);
    expect((await one<{ v: number }>(`SELECT snapshot_hep_version('${prog}', true) AS v`)).v).toBe(2);
    const s = await one<{ snapshot: any[] }>(`SELECT snapshot FROM exercise_program_versions WHERE program_id='${prog}' AND version_no=2`);
    expect(s.snapshot[0]).toMatchObject({ name: 'Ponte', sets: '4', reps: '10', effort: 'high', region: 'hip' });
    expect(s.snapshot[1]).toMatchObject({ name: 'Prancha', reps: '30s', effort: null });
    const old = await one<{ snapshot: any[] }>(`SELECT snapshot FROM exercise_program_versions WHERE program_id='${prog}' AND version_no=1`);
    expect(old.snapshot[0]).toMatchObject({ sets: '3', effort: null });
    await as(null);
  });

  it('rejects an effort outside light, moderate or high', async () => {
    await expect(db.exec(`UPDATE exercise_program_items SET effort='max' WHERE id='${itemA}'`)).rejects.toThrow();
  });

  it('removing an exercise keeps its checklist marks with the name and the version they were made on', async () => {
    await db.exec(`DELETE FROM exercise_program_items WHERE id='${itemB}'`);
    const rows = (await db.query<{ exercise_item_id: string | null; exercise_name: string; version_no: number }>(
      `SELECT c.exercise_item_id, c.exercise_name, v.version_no FROM exercise_completions c JOIN exercise_program_versions v ON v.id=c.version_id WHERE c.program_id='${prog}' ORDER BY c.exercise_name`)).rows;
    expect(rows).toEqual([
      { exercise_item_id: itemA, exercise_name: 'Ponte', version_no: 1 },
      { exercise_item_id: null, exercise_name: 'Prancha', version_no: 1 },
    ]);
  });

  it('a new mark is stamped with the newest version, whatever the caller sends', async () => {
    await db.exec(`INSERT INTO exercise_completions(user_id, program_id, exercise_item_id, completed_at, version_id) VALUES('${u1}','${prog}','${itemA}','2026-02-01', gen_random_uuid())`);
    const r = await one<{ version_no: number; exercise_name: string }>(`SELECT v.version_no, c.exercise_name FROM exercise_completions c JOIN exercise_program_versions v ON v.id=c.version_id WHERE c.completed_at='2026-02-01'`);
    expect(r).toEqual({ version_no: 2, exercise_name: 'Ponte' });
  });

  it('deleting the program removes its versions', async () => {
    await db.exec(`DELETE FROM exercise_programs WHERE id='${prog}'`);
    expect(await versions()).toEqual([]);
  });
});
