// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { normalizeBenefitCode, hasOpenClaim } from "@/lib/benefitClaim";
import { passedModuleKeys, quizAnswerPayload } from "@/lib/academicQuizGate";

const ADMIN = "00000000-0000-0000-0000-0000000000ad";
const OWNER = "00000000-0000-0000-0000-0000000000b0";
const EXISTING = "00000000-0000-0000-0000-0000000000e1";
const IMPOSTOR = "00000000-0000-0000-0000-0000000000f1";
const STUDENT = "00000000-0000-0000-0000-0000000000c1";
const BRAND = "00000000-0000-0000-0000-00000000b0b0";
const TRACK = "00000000-0000-0000-0000-00000000aaaa";
const MOD1 = "00000000-0000-0000-0000-00000000a001";
const QUIZ1 = "00000000-0000-0000-0000-00000000a101";

let db: PGlite;
const as = (uid: string) => db.exec(`SET test.uid = '${uid}'`);
const one = async <T>(sql: string) => (await db.query<T>(sql)).rows[0];
const claim = async (code: string) => (await one<{ r: { status: string; attempts_left?: number } }>(`SELECT public.claim_benefit_code('${code}') AS r`)).r;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'authenticated' $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, created_at timestamptz DEFAULT now());
    CREATE TABLE public.granted_premium_users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE, granted_by uuid, granted_at timestamptz DEFAULT now(), notes text);
    CREATE TABLE public.studio_brands(id uuid PRIMARY KEY, user_id uuid);
    CREATE TABLE public.studio_brand_members(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), brand_id uuid, email text, user_id uuid, invited_by uuid, note text, revoked_at timestamptz, created_at timestamptz DEFAULT now(), UNIQUE(brand_id, email));
    ALTER TABLE public.studio_brand_members ENABLE ROW LEVEL SECURITY;
    CREATE POLICY studio_brand_members_self_read ON public.studio_brand_members FOR SELECT USING (true);
    CREATE FUNCTION public.studio_brand_owner(_b uuid) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT user_id FROM public.studio_brands WHERE id = _b $$;
    CREATE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _user_id = '${ADMIN}'::uuid $$;
    CREATE TABLE public.agent_threads(id uuid PRIMARY KEY, user_id uuid);
    CREATE TABLE public.academic_tracks(id uuid PRIMARY KEY, slug text, niche text);
    CREATE TABLE public.academic_track_modules(id uuid PRIMARY KEY, track_id uuid, order_index int);
    CREATE TABLE public.academic_fixed_quizzes(id uuid PRIMARY KEY, track_id uuid, niche text, order_index int, topic text, questions jsonb);
    CREATE TABLE public.academic_quiz_results(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, thread_id uuid, topic text, total_questions int, correct int, score_pct numeric, created_at timestamptz DEFAULT now());
    CREATE TABLE public.academic_user_progress(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, track_id uuid, module_id uuid, completed_at timestamptz, xp_earned int);
    CREATE TABLE public.academic_xp_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, source text, source_ref text, niche text, xp int, created_at timestamptz);
    CREATE TABLE public.academic_badges(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, niche text, level text, awarded_at timestamptz);
    CREATE FUNCTION public.guard_academic_progress() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE FUNCTION public.guard_academic_xp() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE FUNCTION public.guard_academic_badge() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE FUNCTION public.can_access_studio_brand(_brand_id uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.claim_studio_brand_invites() RETURNS integer LANGUAGE sql AS $$ SELECT 0 $$;
    CREATE FUNCTION public.get_next_fixed_quiz(_user_id uuid, _niche text) RETURNS TABLE(id uuid, topic text, questions jsonb) LANGUAGE sql AS $$ SELECT NULL::uuid, NULL::text, NULL::jsonb WHERE false $$;
    CREATE TRIGGER trg_guard_academic_progress BEFORE INSERT OR UPDATE ON public.academic_user_progress FOR EACH ROW EXECUTE FUNCTION public.guard_academic_progress();
    CREATE TRIGGER trg_guard_academic_xp BEFORE INSERT ON public.academic_xp_log FOR EACH ROW EXECUTE FUNCTION public.guard_academic_xp();
    CREATE TRIGGER trg_guard_academic_badge BEFORE INSERT ON public.academic_badges FOR EACH ROW EXECUTE FUNCTION public.guard_academic_badge();
    INSERT INTO auth.users(id, email) VALUES ('${ADMIN}','admin@x.com'), ('${OWNER}','owner@x.com'), ('${EXISTING}','ja.tem@x.com'), ('${STUDENT}','aluno@x.com');
    INSERT INTO public.studio_brands VALUES ('${BRAND}','${OWNER}');
    INSERT INTO public.academic_tracks VALUES ('${TRACK}','ombro','ombro');
    INSERT INTO public.academic_track_modules VALUES ('${MOD1}','${TRACK}',1);
    INSERT INTO public.academic_fixed_quizzes VALUES ('${QUIZ1}','${TRACK}','ombro',1,'Tema 1',
      '[{"type":"multiple_choice","correct":"A"},{"type":"multiple_choice","correct":"B"},{"type":"multiple_choice","correct":"C"},{"type":"open"}]');
  `);
  await db.exec(readFileSync("drizzle/migrations/0113_benefit_claim_codes_and_academic_quiz_gate.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0114_benefit_claim_code_regenerate.sql", "utf8"));
  // The test connection is the database owner; real app requests are not.
  await db.exec(`CREATE OR REPLACE FUNCTION public.academic_privileged_caller() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$`);
});

describe("benefício concedido a um e-mail", () => {
  it("vincula na hora quem já tem conta e gera código só para e-mail sem conta", async () => {
    await db.exec(`INSERT INTO public.granted_premium_users(email) VALUES ('ja.tem@x.com'), ('nova@x.com')`);
    const rows = (await db.query<{ email: string; user_id: string | null; code: string | null }>(
      `SELECT g.email, g.user_id, c.code FROM public.granted_premium_users g LEFT JOIN public.benefit_claim_codes c ON c.grant_id = g.id ORDER BY g.email`)).rows;
    expect(rows[0]).toMatchObject({ email: "ja.tem@x.com", user_id: EXISTING, code: null });
    expect(rows[1].user_id).toBeNull();
    expect(rows[1].code).toMatch(/^[0-9A-F]{8}$/);
  });

  it("conta criada com o e-mail beneficiado não herda o Premium sem o código, e bloqueia após 5 erros", async () => {
    await db.exec(`INSERT INTO auth.users(id, email) VALUES ('${IMPOSTOR}','nova@x.com')`);
    await as(IMPOSTOR);
    expect(hasOpenClaim((await db.query<{ locked: boolean }>(`SELECT * FROM public.my_pending_benefit_claims()`)).rows)).toBe(true);
    expect(await claim("ERRADO00")).toMatchObject({ status: "invalid", attempts_left: 4 });
    expect((await one<{ n: number }>(`SELECT count(*)::int n FROM public.granted_premium_users WHERE user_id = '${IMPOSTOR}'`)).n).toBe(0);
    for (let i = 0; i < 3; i++) await claim("ERRADO00");
    expect(await claim("ERRADO00")).toMatchObject({ status: "locked" });
    // Even the right code is refused once locked.
    const code = (await one<{ code: string }>(`SELECT code FROM public.benefit_claim_codes WHERE email = 'nova@x.com'`)).code;
    expect(await claim(code)).toMatchObject({ status: "locked" });
  });

  it("com o código certo a conta é vinculada uma única vez; outra conta não usa o código", async () => {
    // Only the admin issues a new code; it replaces the locked one without unbinding the grant.
    const grantId = (await one<{ id: string }>(`SELECT id FROM public.granted_premium_users WHERE email = 'nova@x.com'`)).id;
    await expect(db.query(`SELECT public.regenerate_benefit_code('premium','${grantId}')`)).rejects.toThrow(/not allowed/);
    await as(ADMIN);
    const code = (await one<{ code: string }>(`SELECT public.regenerate_benefit_code('premium','${grantId}') AS code`)).code;
    expect((await one<{ user_id: string | null }>(`SELECT user_id FROM public.granted_premium_users WHERE id = '${grantId}'`)).user_id).toBeNull();
    await as(STUDENT); // different email: the code is useless
    expect(await claim(code)).toMatchObject({ status: "none" });
    await as(IMPOSTOR); // here the legitimate holder of nova@x.com, with the code
    expect(await claim(normalizeBenefitCode(` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `))).toMatchObject({ status: "claimed", kinds: ["premium"] });
    expect((await one<{ user_id: string }>(`SELECT user_id FROM public.granted_premium_users WHERE email = 'nova@x.com'`)).user_id).toBe(IMPOSTOR);
    expect((await one<{ n: number }>(`SELECT count(*)::int n FROM public.benefit_claim_codes WHERE email = 'nova@x.com'`)).n).toBe(0);
  });

  it("convite do Studio: e-mail igual não dá acesso à marca nem gasta créditos; o código dá", async () => {
    await db.exec(`INSERT INTO auth.users(id, email) VALUES ('00000000-0000-0000-0000-0000000000f2','convidada@x.com')`);
    await db.exec(`DELETE FROM auth.users WHERE email = 'convidada@x.com'`);
    await as(OWNER);
    await db.exec(`INSERT INTO public.studio_brand_members(brand_id, email) VALUES ('${BRAND}','convidada@x.com'), ('${BRAND}','ja.tem@x.com')`);
    const codes = (await db.query<{ code: string }>(`SELECT code FROM public.get_studio_member_claim_codes('${BRAND}')`)).rows;
    expect(codes).toHaveLength(1); // the existing account was linked without a code
    const squatter = "00000000-0000-0000-0000-0000000000f3";
    await db.exec(`INSERT INTO auth.users(id, email) VALUES ('${squatter}','convidada@x.com')`);
    await as(squatter);
    expect((await one<{ n: number }>(`SELECT public.claim_studio_brand_invites() n`)).n).toBe(0);
    expect((await one<{ ok: boolean }>(`SELECT public.can_access_studio_brand('${BRAND}') ok`)).ok).toBe(false);
    expect((await db.query(`SELECT * FROM public.get_studio_member_claim_codes('${BRAND}')`)).rows).toHaveLength(0); // only the owner sees codes
    expect(await claim(codes[0].code)).toMatchObject({ status: "claimed", kinds: ["studio_brand"] });
    expect((await one<{ ok: boolean }>(`SELECT public.can_access_studio_brand('${BRAND}') ok`)).ok).toBe(true);
    await as(EXISTING);
    expect((await one<{ ok: boolean }>(`SELECT public.can_access_studio_brand('${BRAND}') ok`)).ok).toBe(true);
  });
});

describe("trilhas acadêmicas", () => {
  const complete = () => db.exec(`INSERT INTO public.academic_user_progress(user_id, track_id, module_id, xp_earned) VALUES ('${STUDENT}','${TRACK}','${MOD1}', 999)`);
  const submit = (answers: Record<number, string>) => one<{ correct: number; total: number; score_pct: string; passed: boolean }>(
    `SELECT * FROM public.submit_academic_quiz('Tema 1', '${JSON.stringify(quizAnswerPayload(answers))}'::jsonb)`);

  it("módulo não conclui sem aprovação no quiz dele, nem com resultado declarado pelo próprio aluno", async () => {
    await as(STUDENT);
    await expect(complete()).rejects.toThrow(/quiz_not_passed/);
    await db.exec(`INSERT INTO public.academic_quiz_results(user_id, topic, total_questions, correct, score_pct) VALUES ('${STUDENT}','Tema 1',3,3,100)`);
    await expect(complete()).rejects.toThrow(/quiz_not_passed/);
  });

  it("o servidor corrige: 1 de 3 não aprova; 3 de 3 aprova e libera o módulo com 30 pontos", async () => {
    await as(STUDENT);
    expect(await submit({ 0: "a", 1: "C", 2: "A" })).toMatchObject({ correct: 1, total: 3, passed: false });
    await expect(complete()).rejects.toThrow(/quiz_not_passed/);
    expect((await one<{ id: string }>(`SELECT id FROM public.get_next_fixed_quiz('${STUDENT}','ombro')`)).id).toBe(QUIZ1); // same quiz again until passed
    expect(await submit({ 0: "A", 1: "b", 2: "C" })).toMatchObject({ correct: 3, total: 3, passed: true });
    const passes = (await db.query<{ quiz_id: string }>(`SELECT quiz_id FROM public.academic_quiz_passes WHERE user_id = '${STUDENT}'`)).rows;
    expect([...passedModuleKeys([{ id: QUIZ1, track_id: TRACK, order_index: 1 }], passes)]).toEqual([`${TRACK}:1`]);
    await complete();
    expect((await one<{ xp_earned: number }>(`SELECT xp_earned FROM public.academic_user_progress WHERE user_id = '${STUDENT}'`)).xp_earned).toBe(30);
  });

  it("pontos sem lastro são recusados", async () => {
    await as(STUDENT);
    await expect(db.exec(`INSERT INTO public.academic_xp_log(user_id, source, source_ref, niche, xp) VALUES ('${STUDENT}','quiz','Tema 1','ombro',9999)`)).rejects.toThrow(/not backed/);
    await expect(db.exec(`INSERT INTO public.academic_badges(user_id, niche, level) VALUES ('${STUDENT}','ombro','mestre')`)).rejects.toThrow(/badge not earned/);
  });
});
