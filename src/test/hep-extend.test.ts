// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';

const owner = '11111111-1111-1111-1111-111111111111';
const stranger = '22222222-2222-2222-2222-222222222222';
const pro = '44444444-4444-4444-4444-444444444444';
const program = '55555555-5555-5555-5555-555555555555';
const token = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
let db: PGlite;
const days = async (sql: string) => Number((await db.query<{ d: number }>(`SELECT round(extract(epoch FROM (${sql}) - now()) / 86400) AS d`)).rows[0].d);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE professionals(id uuid, user_id uuid);
    CREATE TABLE patients(id uuid, email text);
    CREATE TABLE assessments(id uuid, patient_email text);
    CREATE TABLE exercise_programs(id uuid, professional_id uuid, clinic_id uuid, patient_id uuid, assessment_id uuid, token text, expires_at timestamptz);
    CREATE TABLE short_links(slug text, target_url text, expires_at timestamptz);
    CREATE FUNCTION can_manage_hep(_p uuid, _c uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM professionals WHERE id=_p AND user_id=auth.uid()) $$;
    CREATE FUNCTION patient_link_email(_u uuid) RETURNS text LANGUAGE sql AS $$ SELECT lower(email) FROM auth.users WHERE id=_u $$;`);
  await db.exec(readFileSync('drizzle/migrations/0125_hep_extend_and_push_recipients.sql', 'utf8'));
}, 30000);
afterAll(async () => { await db.close(); });
beforeEach(async () => {
  await db.exec(`TRUNCATE professionals, exercise_programs, short_links;
    INSERT INTO professionals VALUES('${pro}','${owner}');
    INSERT INTO exercise_programs VALUES('${program}','${pro}',NULL,NULL,NULL,'${token}', now() - interval '10 days');
    INSERT INTO short_links VALUES('mine','https://aliviawebapp.com.br/hep/${token}', now() - interval '10 days'),
      ('other','https://aliviawebapp.com.br/hep/ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee', now() - interval '10 days');
    SELECT set_config('test.uid','${owner}',false);`);
});

describe('extending a home exercise program', () => {
  it('an expired program is valid again for 90 days from today, with its short link', async () => {
    await db.query(`SELECT extend_hep_program('${program}', 90)`);
    expect(await days(`SELECT expires_at FROM exercise_programs WHERE id='${program}'`)).toBe(90);
    expect(await days(`SELECT expires_at FROM short_links WHERE slug='mine'`)).toBe(90);
    expect(await days(`SELECT expires_at FROM short_links WHERE slug='other'`)).toBe(-10);
  });
  it('never shortens a validity that is already longer', async () => {
    await db.exec(`UPDATE exercise_programs SET expires_at = now() + interval '200 days'`);
    await db.query(`SELECT extend_hep_program('${program}', 90)`);
    expect(await days(`SELECT expires_at FROM exercise_programs WHERE id='${program}'`)).toBe(200);
  });
  it('refuses someone who cannot manage the program', async () => {
    await db.exec(`SELECT set_config('test.uid','${stranger}',false)`);
    await expect(db.query(`SELECT extend_hep_program('${program}', 90)`)).rejects.toThrow('not allowed');
    expect(await days(`SELECT expires_at FROM exercise_programs WHERE id='${program}'`)).toBe(-10);
  });
});
