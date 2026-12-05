// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { hepAccessMode, readHepPatientContext, youtubeVideoId } from '@/lib/hepVideo';

const pro = '33333333-3333-3333-3333-333333333333';
const clinic = '44444444-4444-4444-4444-444444444444';
const p1 = '11111111-1111-1111-1111-111111111111';
const p2 = '22222222-2222-2222-2222-222222222222';
const a1 = '66666666-6666-6666-6666-666666666666';
const TOKEN = 'hep-token-0000000001';
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE auth.users(id uuid, email text);
    CREATE TABLE public.assessments(id uuid, user_id uuid, patient_email text, clinic_id uuid);
    CREATE TABLE public.patients(id uuid, full_name text, professional_id uuid, clinic_id uuid, email text, load_monitoring_enabled boolean DEFAULT false);
    CREATE TABLE public.exercise_programs(id uuid DEFAULT gen_random_uuid(), professional_id uuid, clinic_id uuid, patient_name text, token text, expires_at timestamptz, assessment_id uuid);
    CREATE TABLE public.periodization_links(id uuid DEFAULT gen_random_uuid(), patient_id uuid, plan_id uuid, audience text, token text, active boolean, created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.get_my_active_exercise_programs() RETURNS TABLE(program_id uuid) LANGUAGE sql AS $$ SELECT id FROM public.exercise_programs WHERE patient_name = 'Mine' $$;
    GRANT USAGE ON SCHEMA public,auth TO authenticated,anon;`);
  await db.exec(readFileSync('drizzle/migrations/0110_hep_patient_context_and_links.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec(`RESET ROLE; TRUNCATE auth.users, assessments, patients, exercise_programs, periodization_links;`);
});

const program = (opts: { clinicId?: string | null; assessment?: string | null; name?: string; expired?: boolean } = {}) =>
  db.exec(`INSERT INTO exercise_programs(professional_id, clinic_id, patient_name, token, expires_at, assessment_id)
    VALUES('${pro}', ${opts.clinicId ? `'${opts.clinicId}'` : 'NULL'}, '${opts.name ?? 'Ana Lima'}', '${TOKEN}',
      now() ${opts.expired ? '-' : '+'} interval '1 day', ${opts.assessment ? `'${opts.assessment}'` : 'NULL'})`);
const patient = (id: string, email: string | null, opts: { clinicId?: string | null; enabled?: boolean; name?: string } = {}) =>
  db.exec(`INSERT INTO patients VALUES('${id}', '${opts.name ?? 'Ana Lima'}', '${pro}', ${opts.clinicId ? `'${opts.clinicId}'` : 'NULL'},
    ${email ? `'${email}'` : 'NULL'}, ${opts.enabled ? 'true' : 'false'})`);
const context = async (token = TOKEN) => {
  await db.exec('SET ROLE anon');
  const { rows } = await db.query<{ c: any }>('SELECT public.get_hep_patient_context($1) AS c', [token]);
  await db.exec('RESET ROLE');
  return rows[0].c;
};
const linkCount = async () => Number((await db.query<{ n: number }>('SELECT count(*)::int AS n FROM periodization_links')).rows[0].n);

describe('exercise link patient context', () => {
  it('returns the e-mail on record for a single patient with that name in the solo scope', async () => {
    await program(); await patient(p1, 'Ana@Example.com ');
    expect(await context()).toEqual({ email: 'ana@example.com', has_account: false, checkin_token: null });
  });

  it('tells when that e-mail already has an account', async () => {
    await program(); await patient(p1, 'ana@example.com');
    await db.exec(`INSERT INTO auth.users VALUES('${p1}', 'ANA@example.com')`);
    expect((await context()).has_account).toBe(true);
  });

  it('returns nothing personal for namesakes', async () => {
    await program(); await patient(p1, 'ana@example.com', { enabled: true }); await patient(p2, 'outra@example.com', { enabled: true });
    expect(await context()).toEqual({ email: null, has_account: false, checkin_token: null });
    expect(await linkCount()).toBe(0);
  });

  it('never matches a record of another scope by name', async () => {
    await program(); await patient(p1, 'ana@example.com', { clinicId: clinic });
    expect((await context()).email).toBeNull();
  });

  it('lets the linked assessment define the identity instead of the name', async () => {
    await db.exec(`INSERT INTO assessments VALUES('${a1}', NULL, 'real@example.com', NULL)`);
    await program({ assessment: a1 });
    await patient(p1, 'namesake@example.com', { enabled: true });
    expect(await context()).toEqual({ email: 'real@example.com', has_account: false, checkin_token: null });
  });

  it('creates the check-in link only when load monitoring is enabled, and reuses it', async () => {
    await program(); await patient(p1, 'ana@example.com', { enabled: true });
    const first = (await context()).checkin_token;
    expect(typeof first).toBe('string');
    expect((await context()).checkin_token).toBe(first);
    expect(await linkCount()).toBe(1);
  });

  it('reuses an existing active check-in link even with monitoring off, without creating one', async () => {
    await program(); await patient(p1, null);
    await db.exec(`INSERT INTO periodization_links(patient_id, audience, token, active) VALUES('${p1}', 'coach', 'coach-token-1', true), ('${p1}', 'patient', 'old-inactive', false), ('${p1}', 'patient', 'patient-token-1', true)`);
    expect(await context()).toEqual({ email: null, has_account: false, checkin_token: 'patient-token-1' });
    expect(await linkCount()).toBe(3);
  });

  it('answers nothing for expired, unknown or short tokens', async () => {
    await program({ expired: true }); await patient(p1, 'ana@example.com', { enabled: true });
    expect(await context()).toBeNull();
    expect(await context('unknown-token-000000')).toBeNull();
    expect(await context('short')).toBeNull();
    expect(await linkCount()).toBe(0);
  });

  it('hands program links only to signed-in callers and only for their own programs', async () => {
    await program({ name: 'Mine' });
    await db.exec(`INSERT INTO exercise_programs(professional_id, patient_name, token, expires_at) VALUES('${pro}', 'Other', 'other-token-00000001', now() + interval '1 day')`);
    await db.exec('SET ROLE authenticated');
    expect((await db.query('SELECT token FROM public.get_my_exercise_program_links()')).rows).toEqual([{ token: TOKEN }]);
    await db.exec('SET ROLE anon');
    await expect(db.query('SELECT * FROM public.get_my_exercise_program_links()')).rejects.toThrow('permission denied');
  });
});

describe('exercise link helpers', () => {
  it('reads the server answer without guessing', () => {
    expect(readHepPatientContext(null)).toBeNull();
    expect(readHepPatientContext({ email: 'a@b.com', has_account: true, checkin_token: 'abcdefgh' })).toEqual({ email: 'a@b.com', hasAccount: true, checkinToken: 'abcdefgh' });
    expect(readHepPatientContext({ email: 'sem-arroba', has_account: true, checkin_token: 'x' })).toEqual({ email: null, hasAccount: false, checkinToken: null });
  });
  it('opens on sign-in for a known account or unknown e-mail, and on first access for a known e-mail without account', () => {
    expect(hepAccessMode(null)).toBe('login');
    expect(hepAccessMode({ email: null, hasAccount: false, checkinToken: null })).toBe('login');
    expect(hepAccessMode({ email: 'a@b.com', hasAccount: true, checkinToken: null })).toBe('login');
    expect(hepAccessMode({ email: 'a@b.com', hasAccount: false, checkinToken: null })).toBe('signup');
  });
  it('extracts video ids only from YouTube addresses', () => {
    expect(youtubeVideoId('https://www.youtube.com/watch?v=abcdefghijk')).toBe('abcdefghijk');
    expect(youtubeVideoId('https://youtu.be/abcdefghijk')).toBe('abcdefghijk');
    expect(youtubeVideoId('https://example.com/video')).toBeNull();
    expect(youtubeVideoId(null)).toBeNull();
  });
});
