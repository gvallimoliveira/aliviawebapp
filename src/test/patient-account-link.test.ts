// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { mergeProof, type PatientLinkProof } from "@/lib/patientLinkProof";

const PRO_USER = "00000000-0000-0000-0000-0000000000a0";
const OTHER_PRO_USER = "00000000-0000-0000-0000-0000000000b0";
const PRO = "00000000-0000-0000-0000-00000000000a";
const OTHER_PRO = "00000000-0000-0000-0000-00000000000b";
const NEWCOMER = "00000000-0000-0000-0000-000000000011"; // account created after the record
const OLD_ACCOUNT = "00000000-0000-0000-0000-000000000022";
const GOOGLE = "00000000-0000-0000-0000-000000000033";
const ASSESSMENT = "00000000-0000-0000-0000-0000000000a1";

let db: PGlite;
const as = (uid: string) => db.exec(`SET test.uid = '${uid}'`);
const scalar = async <T>(sql: string) => Object.values((await db.query<Record<string, T>>(sql)).rows[0])[0];
const count = (fn: string) => scalar<number>(`SELECT count(*)::int FROM public.${fn}`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, raw_app_meta_data jsonb DEFAULT '{"providers":["email"]}', created_at timestamptz DEFAULT now());
    CREATE TABLE public.app_config(key text PRIMARY KEY, value jsonb, updated_at timestamptz DEFAULT now());
    CREATE TABLE public.clinics(id uuid, name text, logo_url text);
    CREATE TABLE public.professionals(id uuid, full_name text, logo_url text, active boolean, user_id uuid);
    CREATE TABLE public.patients(id uuid DEFAULT gen_random_uuid(), email text, full_name text, professional_id uuid, clinic_id uuid, assessment_token text, created_at timestamptz DEFAULT now());
    CREATE TABLE public.assessments(id uuid DEFAULT gen_random_uuid(), user_id uuid, patient_email text, professional_id uuid, clinic_id uuid, created_at timestamptz DEFAULT now());
    ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Users can delete their own assessments" ON public.assessments FOR DELETE USING (true);
    CREATE TABLE public.exercise_programs(id uuid, professional_id uuid, clinic_id uuid, assessment_id uuid, patient_name text, notes text, expires_at timestamptz, created_at timestamptz);
    CREATE FUNCTION public.is_clinic_member(_user_id uuid, _clinic_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
    CREATE FUNCTION public.benefit_account_for_email(_email text) RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT u.id FROM auth.users u WHERE lower(u.email) = lower(trim(_email)) ORDER BY u.created_at LIMIT 1 $$;
    CREATE FUNCTION public.get_hep_patient_context(_token text) RETURNS jsonb LANGUAGE sql STABLE AS $$
      SELECT CASE WHEN _token = 'hep-token-of-maria-0001' THEN jsonb_build_object('email', 'maria@x.com') END $$;
    CREATE FUNCTION public.get_my_assessments() RETURNS SETOF public.assessments LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $fn$
  WITH me AS (
    SELECT auth.uid() AS uid,
           (SELECT email FROM auth.users WHERE id = auth.uid()) AS email
  )
  SELECT a.* FROM public.assessments a, me
  WHERE me.uid IS NOT NULL AND (a.user_id = me.uid OR (a.user_id IS NULL AND a.patient_email IS NOT NULL
        AND me.email IS NOT NULL AND LOWER(TRIM(a.patient_email)) = LOWER(TRIM(me.email))))
    $fn$;
    INSERT INTO auth.users(id, email) VALUES ('${PRO_USER}','pro@x.com'), ('${OTHER_PRO_USER}','outro@x.com'), ('${OLD_ACCOUNT}','antigo@x.com');
    INSERT INTO auth.users(id, email, raw_app_meta_data) VALUES ('${GOOGLE}','google@x.com','{"providers":["google"]}');
    INSERT INTO public.professionals VALUES ('${PRO}','Dr. A',null,true,'${PRO_USER}'), ('${OTHER_PRO}','Dr. B',null,true,'${OTHER_PRO_USER}');
  `);
  await db.exec(readFileSync("drizzle/migrations/0102_patient_care_endings.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0115_patient_account_link_proof.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0116_patient_link_existing_account_only_if_older.sql", "utf8"));
  // The professional registers the patients; only "antigo" already has an account at that moment.
  await db.exec(`
    INSERT INTO public.assessments(id, patient_email, professional_id) VALUES ('${ASSESSMENT}','maria@x.com','${PRO}');
    INSERT INTO public.patients(email, full_name, professional_id, assessment_token) VALUES
      ('maria@x.com','Maria','${PRO}','personal-token-of-maria-1'), ('antigo@x.com','Antigo','${PRO}',null), ('google@x.com','G','${PRO}',null);
    INSERT INTO auth.users(id, email, created_at) VALUES ('${NEWCOMER}','maria@x.com', now() + interval '1 minute');
  `);
});

describe("conta criada com o e-mail de um paciente cadastrado", () => {
  it("com a proteção desligada nada muda: a conta enxerga pelo e-mail", async () => {
    await as(NEWCOMER);
    expect(await count("get_my_assessments()")).toBe(1);
    expect(await count("get_my_care_providers()")).toBe(1);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("verified");
  });

  it("com a proteção ligada, a conta nova não vê nada até provar o vínculo", async () => {
    await db.exec(`INSERT INTO public.app_config(key, value) VALUES ('patient_link_enforced', 'true')`);
    await as(NEWCOMER);
    expect(await count("get_my_assessments()")).toBe(0);
    expect(await count("get_my_care_providers()")).toBe(0);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("pending");
  });

  it("uma nova avaliação ou regravar o cadastro não liga sozinho a conta criada depois", async () => {
    await db.exec(`
      INSERT INTO public.assessments(patient_email, professional_id, created_at) VALUES ('maria@x.com','${PRO}', now() + interval '2 minutes');
      UPDATE public.patients SET email = 'maria@x.com' WHERE email = 'maria@x.com';
    `);
    await as(NEWCOMER);
    expect(await count("get_my_assessments()")).toBe(0);
    await db.exec(`DELETE FROM public.assessments WHERE created_at > now() + interval '1 minute'`);
  });

  it("quem já tinha conta quando foi cadastrado e quem entra com Google continuam vendo", async () => {
    await as(OLD_ACCOUNT);
    expect(await count("get_my_care_providers()")).toBe(1);
    await as(GOOGLE);
    expect(await count("get_my_care_providers()")).toBe(1);
  });

  it("link de outra pessoa não serve; o link de exercícios do próprio paciente liga a conta", async () => {
    await as(OTHER_PRO_USER); // signed in with another e-mail, holding Maria's link
    expect(await scalar(`SELECT public.verify_patient_link_by_hep('hep-token-of-maria-0001')`)).toBe(false);
    expect(await scalar(`SELECT public.verify_patient_link_by_assessment('${ASSESSMENT}')`)).toBe(false);
    await as(NEWCOMER);
    expect(await scalar(`SELECT public.verify_patient_link_by_hep('token-desconhecido-000001')`)).toBe(false);
    expect(await scalar(`SELECT public.verify_patient_link_by_hep('hep-token-of-maria-0001')`)).toBe(true);
    expect(await count("get_my_assessments()")).toBe(1);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("verified");
  });

  it("a avaliação respondida e o link pessoal de avaliação também provam", async () => {
    await db.exec(`DELETE FROM public.patient_account_links WHERE user_id = '${NEWCOMER}'`);
    await as(NEWCOMER);
    expect(await scalar(`SELECT public.verify_patient_link_by_assessment('${ASSESSMENT}')`)).toBe(true);
    await db.exec(`DELETE FROM public.patient_account_links WHERE user_id = '${NEWCOMER}'`);
    expect(await scalar(`SELECT public.verify_patient_link_by_patient_token('personal-token-of-maria-1')`)).toBe(true);
    expect(await count("get_my_care_providers()")).toBe(1);
  });

  it("avaliação manual: só o profissional daquele paciente confirma a conta", async () => {
    await db.exec(`DELETE FROM public.patient_account_links WHERE user_id = '${NEWCOMER}'`);
    await as(OTHER_PRO_USER);
    await expect(db.query(`SELECT public.confirm_patient_account('maria@x.com', NULL, '${OTHER_PRO}')`)).rejects.toThrow(/not allowed/);
    await expect(db.query(`SELECT public.confirm_patient_account('maria@x.com', NULL, '${PRO}')`)).rejects.toThrow(/not allowed/);
    await as(PRO_USER);
    expect(await scalar(`SELECT public.get_patient_account_link_status('maria@x.com', NULL, '${PRO}')`)).toBe("pending");
    expect((await db.query<{ email: string }>(`SELECT email FROM public.get_pending_patient_account_links(NULL, '${PRO}')`)).rows).toEqual([{ email: "maria@x.com" }]);
    expect(await scalar(`SELECT public.confirm_patient_account('maria@x.com', NULL, '${PRO}')`)).toBe("linked");
    expect(await count(`get_pending_patient_account_links(NULL, '${PRO}')`)).toBe(0);
    await as(NEWCOMER);
    expect(await count("get_my_assessments()")).toBe(1);
  });

  it("trocar o e-mail da conta desfaz o vínculo comprovado", async () => {
    await db.exec(`UPDATE auth.users SET email = 'antigo@x.com' WHERE id = '${NEWCOMER}'; UPDATE auth.users SET email = 'saiu@x.com' WHERE id = '${OLD_ACCOUNT}'`);
    await as(NEWCOMER);
    expect(await count("get_my_care_providers()")).toBe(0);
  });

  it("as provas guardadas no aparelho não se repetem nem crescem sem limite", () => {
    let list: PatientLinkProof[] = [];
    for (let i = 0; i < 20; i++) list = mergeProof(list, { kind: "hep", value: `token-numero-${i}` });
    list = mergeProof(list, { kind: "hep", value: "token-numero-19" });
    list = mergeProof(list, { kind: "assessment", value: "curto" });
    expect(list).toHaveLength(12);
    expect(list.filter((p) => p.value === "token-numero-19")).toHaveLength(1);
  });
});
