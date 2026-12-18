// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { mergeProof, type PatientLinkProof } from "@/lib/patientLinkProof";
import { cooldownLeft, LINK_EMAIL_COOLDOWN_MS, sessionProvesEmail } from "@/lib/patientLinkEmail";

const PRO_USER = "00000000-0000-0000-0000-0000000000a0";
const OTHER_PRO_USER = "00000000-0000-0000-0000-0000000000b0";
const PRO = "00000000-0000-0000-0000-00000000000a";
const OTHER_PRO = "00000000-0000-0000-0000-00000000000b";
const NEWCOMER = "00000000-0000-0000-0000-000000000011"; // account created after the record
const OLD_ACCOUNT = "00000000-0000-0000-0000-000000000022";
const GOOGLE = "00000000-0000-0000-0000-000000000033";
const ASSESSMENT = "00000000-0000-0000-0000-0000000000a1";
const EMAILER = "00000000-0000-0000-0000-000000000044"; // confirms through the e-mail link
const SWAPPER = "00000000-0000-0000-0000-000000000055"; // signs in by link, then takes a patient's e-mail
const RELEASED = "00000000-0000-0000-0000-000000000066"; // account created after the care team released the e-mail
const LATE = "00000000-0000-0000-0000-000000000077";

let db: PGlite;
const as = (uid: string) => db.exec(`SET test.uid = '${uid}'`);
const scalar = async <T>(sql: string) => Object.values((await db.query<Record<string, T>>(sql)).rows[0])[0];
const count = (fn: string) => scalar<number>(`SELECT count(*)::int FROM public.${fn}`);
/** Session claims: how the account signed in and when (seconds from now). */
const signedInBy = (method: string, secondsFromNow: number) =>
  db.exec(`SELECT set_config('test.jwt', jsonb_build_object('amr', jsonb_build_array(jsonb_build_object(
    'method', '${method}', 'timestamp', floor(extract(epoch from now()))::bigint + (${secondsFromNow}))))::text, false)`);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.jwt', true), '')::jsonb $$;
    CREATE TABLE auth.identities(user_id uuid, provider text, identity_data jsonb);
    CREATE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _user_id = '${PRO_USER}'::uuid $$;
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
    INSERT INTO auth.identities VALUES ('${GOOGLE}','google','{"email":"google@x.com"}');
    INSERT INTO public.professionals VALUES ('${PRO}','Dr. A',null,true,'${PRO_USER}'), ('${OTHER_PRO}','Dr. B',null,true,'${OTHER_PRO_USER}');
  `);
  await db.exec(readFileSync("drizzle/migrations/0102_patient_care_endings.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0115_patient_account_link_proof.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0116_patient_link_existing_account_only_if_older.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0117_patient_link_email_and_preauthorization.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0118_patient_link_email_strict_order.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0119_patient_link_email_margin.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0121_patient_open_linked_assessment.sql", "utf8"));
  await db.exec(`
    CREATE TABLE public.periodization_plans(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_id uuid, status text DEFAULT 'active', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
    CREATE TABLE public.periodization_cycles(id uuid DEFAULT gen_random_uuid(), plan_id uuid, level text, name text, sort_order int, is_current boolean DEFAULT false, marked_current_at timestamptz);
  `);
  await db.exec(readFileSync("drizzle/migrations/0122_patient_steps_phase.sql", "utf8"));
  // The professional registers the patients; only "antigo" already has an account at that moment.
  await db.exec(`
    INSERT INTO public.assessments(id, patient_email, professional_id) VALUES ('${ASSESSMENT}','maria@x.com','${PRO}');
    INSERT INTO public.patients(email, full_name, professional_id, assessment_token) VALUES
      ('maria@x.com','Maria','${PRO}','personal-token-of-maria-1'), ('antigo@x.com','Antigo','${PRO}',null), ('google@x.com','G','${PRO}',null);
    INSERT INTO auth.users(id, email, created_at) VALUES ('${NEWCOMER}','maria@x.com', now() + interval '1 minute');
    WITH pl AS (INSERT INTO public.periodization_plans(patient_id) SELECT id FROM public.patients WHERE email = 'maria@x.com' RETURNING id)
    INSERT INTO public.periodization_cycles(plan_id, level, name, sort_order, is_current)
      SELECT pl.id, 'macro', v.name, v.ord, v.cur FROM pl, (VALUES ('Cicatrização tecidual',0,false),('Hipertrofia e força',1,true),('Potência e transição',2,false)) v(name, ord, cur);
    INSERT INTO public.periodization_plans(patient_id) SELECT id FROM public.patients WHERE email = 'antigo@x.com';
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

  it("abrir uma avaliação feita pelo profissional segue a mesma regra da lista", async () => {
    await as(NEWCOMER); // confirmed above
    expect(await count(`get_my_assessment('${ASSESSMENT}')`)).toBe(1);
    await as(OLD_ACCOUNT); // another patient's account
    expect(await count(`get_my_assessment('${ASSESSMENT}')`)).toBe(0);
    await db.exec(`SET test.uid = ''`); // signed out
    expect(await count(`get_my_assessment('${ASSESSMENT}')`)).toBe(0);
    await db.exec(`DELETE FROM public.patient_account_links WHERE user_id = '${NEWCOMER}'`);
    await as(NEWCOMER); // same e-mail, link not proven
    expect(await count(`get_my_assessment('${ASSESSMENT}')`)).toBe(0);
    await as(PRO_USER);
    await db.query(`SELECT public.confirm_patient_account('maria@x.com', NULL, '${PRO}')`);
    await as(NEWCOMER);
    expect(await count(`get_my_assessment('${ASSESSMENT}')`)).toBe(1);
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

describe("confirmação por e-mail (caminho padrão)", () => {
  it("só o acesso pelo link aberto depois do pedido confirma a conta", async () => {
    await db.exec(`
      INSERT INTO public.patients(email, full_name, professional_id) VALUES ('carla@x.com','Carla','${PRO}');
      INSERT INTO auth.users(id, email, created_at) VALUES ('${EMAILER}','carla@x.com', now() + interval '1 minute');
    `);
    await as(EMAILER);
    await signedInBy("otp", 30);
    expect(await scalar(`SELECT public.verify_patient_link_by_email()`)).toBe(false); // nothing was requested
    expect(await scalar(`SELECT public.request_patient_link_email()`)).toBe("pending");
    await signedInBy("password", 30);
    expect(await scalar(`SELECT public.verify_patient_link_by_email()`)).toBe(false); // password proves nothing
    await signedInBy("otp", -3600);
    expect(await scalar(`SELECT public.verify_patient_link_by_email()`)).toBe(false); // link opened before the request
    expect(await count("get_my_care_providers()")).toBe(0);
    await signedInBy("otp", 30);
    expect(await scalar(`SELECT public.verify_patient_link_by_email()`)).toBe(true);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("verified");
    expect(await count("get_my_care_providers()")).toBe(1);
  });

  it("entrar pelo link com o próprio e-mail e depois assumir o e-mail de um paciente não confirma", async () => {
    await db.exec(`
      INSERT INTO public.patients(email, full_name, professional_id) VALUES ('dora@x.com','Dora','${PRO}');
      INSERT INTO auth.users(id, email, created_at) VALUES ('${SWAPPER}','eu@x.com', now() + interval '1 minute');
    `);
    await as(SWAPPER);
    await signedInBy("otp", 2); // even with the sign-in clock slightly ahead
    expect(await scalar(`SELECT public.request_patient_link_email()`)).toBe("none"); // no record for this e-mail
    await db.exec(`UPDATE auth.users SET email = 'dora@x.com' WHERE id = '${SWAPPER}'`);
    expect(await scalar(`SELECT public.request_patient_link_email()`)).toBe("pending");
    expect(await scalar(`SELECT public.verify_patient_link_by_email()`)).toBe(false);
    expect(await count("get_my_care_providers()")).toBe(0);
  });

  it("o aparelho reconhece a sessão vinda do e-mail e respeita o intervalo de reenvio", () => {
    const token = (amr: unknown) => `x.${btoa(JSON.stringify({ amr })).replace(/\+/g, "-").replace(/\//g, "_")}.y`;
    expect(sessionProvesEmail(token([{ method: "otp", timestamp: 1 }]))).toBe(true);
    expect(sessionProvesEmail(token([{ method: "password", timestamp: 1 }]))).toBe(false);
    expect(sessionProvesEmail("quebrado")).toBe(false);
    expect(sessionProvesEmail(null)).toBe(false);
    expect(cooldownLeft(1000, 1000 + LINK_EMAIL_COOLDOWN_MS - 1)).toBe(1);
    expect(cooldownLeft(1000, 1000 + LINK_EMAIL_COOLDOWN_MS)).toBe(0);
  });
});

describe("liberação pelo cadastro do paciente (reserva)", () => {
  it("só a equipe do paciente libera; a conta criada no prazo já vê o acompanhamento", async () => {
    await db.exec(`INSERT INTO public.patients(email, full_name, professional_id) VALUES ('nova@x.com','Nova','${PRO}')`);
    await as(OTHER_PRO_USER);
    await expect(db.query(`SELECT public.authorize_patient_account('nova@x.com', NULL, '${PRO}')`)).rejects.toThrow(/not allowed/);
    expect(await scalar(`SELECT public.get_patient_account_access('nova@x.com', NULL, '${PRO}') ->> 'enforced'`)).toBe("false");
    await as(PRO_USER);
    expect(await scalar(`SELECT public.get_patient_account_access('nova@x.com', NULL, '${PRO}') ->> 'status'`)).toBe("no_account");
    expect(await scalar(`SELECT public.get_patient_account_access('ainda-nao-salvo@x.com', NULL, '${PRO}') ->> 'status'`)).toBe("new");
    expect(await scalar(`SELECT public.authorize_patient_account('nova@x.com', NULL, '${PRO}')`)).toBe("authorized");
    expect(await scalar(`SELECT public.get_patient_account_access('nova@x.com', NULL, '${PRO}') ->> 'status'`)).toBe("authorized");
    await db.exec(`INSERT INTO auth.users(id, email, created_at) VALUES ('${RELEASED}','nova@x.com', now() + interval '1 minute')`);
    expect(await scalar(`SELECT public.get_patient_account_access('nova@x.com', NULL, '${PRO}') ->> 'status'`)).toBe("linked");
    expect(await scalar(`SELECT public.revoke_patient_account_authorization('nova@x.com', NULL, '${PRO}')`)).toBe(false);
    await as(RELEASED);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("verified");
    expect(await count("get_my_care_providers()")).toBe(1);
  });

  it("liberação vencida ou cancelada não vale, e conta já existente exige a confirmação explícita", async () => {
    await db.exec(`UPDATE public.patient_link_preauthorizations SET created_at = now() - interval '10 days', expires_at = now() - interval '3 days' WHERE email = 'nova@x.com'`);
    await as(RELEASED);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("pending");
    expect(await count("get_my_care_providers()")).toBe(0);
    await as(PRO_USER);
    expect(await scalar(`SELECT public.get_patient_account_access('nova@x.com', NULL, '${PRO}') ->> 'status'`)).toBe("pending");
    expect(await scalar(`SELECT public.authorize_patient_account('nova@x.com', NULL, '${PRO}')`)).toBe("account_exists");
    await db.exec(`INSERT INTO public.patients(email, full_name, professional_id) VALUES ('tarde@x.com','Tarde','${PRO}')`);
    expect(await scalar(`SELECT public.authorize_patient_account('tarde@x.com', NULL, '${PRO}')`)).toBe("authorized");
    expect(await scalar(`SELECT public.revoke_patient_account_authorization('tarde@x.com', NULL, '${PRO}')`)).toBe(true);
    await db.exec(`INSERT INTO auth.users(id, email, created_at) VALUES ('${LATE}','tarde@x.com', now() + interval '1 minute')`);
    await as(LATE);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("pending");
  });

  it("entrada com Google só dispensa a confirmação quando o e-mail do Google é o da conta", async () => {
    await db.exec(`DELETE FROM public.patient_account_links WHERE user_id = '${GOOGLE}';
      UPDATE auth.identities SET identity_data = '{"email":"outro@gmail.com"}' WHERE user_id = '${GOOGLE}'`);
    await as(GOOGLE);
    expect(await count("get_my_care_providers()")).toBe(0);
    await db.exec(`UPDATE auth.identities SET identity_data = '{"email":"google@x.com"}' WHERE user_id = '${GOOGLE}'`);
    expect(await count("get_my_care_providers()")).toBe(1);
  });
});

describe("chave do administrador", () => {
  it("só o administrador altera; desligar devolve o comportamento antigo e religar não perdoa quem estava pendente", async () => {
    await as(OTHER_PRO_USER);
    await expect(db.query(`SELECT public.admin_set_patient_link_enforced(false)`)).rejects.toThrow(/not allowed/);
    await as(PRO_USER);
    expect(await scalar(`SELECT public.admin_set_patient_link_enforced(false) ->> 'enforced'`)).toBe("false");
    await as(LATE);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("verified");
    expect(await count("get_my_care_providers()")).toBe(1);
    await as(PRO_USER);
    // First arming through the switch keeps whoever already saw the care record.
    expect(await scalar(`SELECT public.admin_set_patient_link_enforced(true) ->> 'enforced'`)).toBe("true");
    await as(LATE);
    expect(await count("get_my_care_providers()")).toBe(1);
    await db.exec(`DELETE FROM public.patient_account_links WHERE user_id = '${LATE}'`);
    await as(PRO_USER);
    await db.query(`SELECT public.admin_set_patient_link_enforced(false)`);
    await db.query(`SELECT public.admin_set_patient_link_enforced(true)`);
    await as(LATE);
    expect(await scalar(`SELECT public.my_patient_link_status()`)).toBe("pending");
    await as(PRO_USER);
    expect(Number(await scalar(`SELECT public.admin_patient_link_overview() ->> 'waiting'`))).toBeGreaterThan(0);
  });
});

describe("solicitação de agendamento", () => {
  const UNPROVEN = "00000000-0000-0000-0000-000000000088"; // account created with a registered patient's e-mail
  const request = (pro: string) =>
    db.query(`SELECT public.create_appointment_request('professional', '${pro}', (now() + interval '3 days')::date, '10:00', NULL, NULL, NULL)`);

  it("só o e-mail igual ao do cadastro não permite pedir horário, mesmo com a chave desligada", async () => {
    await db.exec(`
      CREATE TABLE public.profiles(user_id uuid, full_name text);
      CREATE TABLE public.appointment_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), patient_user_id uuid, patient_name text,
        patient_email text, patient_phone text, clinic_id uuid, professional_id uuid, requested_date date, requested_time text,
        requested_period text, notes text, status text DEFAULT 'pending');
      INSERT INTO public.patients(email, full_name, professional_id) VALUES ('alvo@x.com','Alvo','${PRO}');
      INSERT INTO auth.users(id, email, created_at) VALUES ('${UNPROVEN}','alvo@x.com', now() + interval '5 minutes');
    `);
    await db.exec(readFileSync("drizzle/migrations/0133_appointment_request_requires_proven_link.sql", "utf8"));
    await as(PRO_USER);
    await db.query(`SELECT public.admin_set_patient_link_enforced(false)`);
    await as(UNPROVEN);
    expect(await count("get_my_care_providers()")).toBe(1);
    await expect(request(PRO)).rejects.toThrow(/provider not linked/);
    expect(await scalar<number>(`SELECT count(*)::int FROM public.appointment_requests`)).toBe(0);
  });

  it("vínculo comprovado ou avaliação respondida pela própria conta permitem o pedido, só para aquele profissional", async () => {
    await as(GOOGLE);
    await request(PRO);
    await db.exec(`INSERT INTO public.assessments(user_id, professional_id) VALUES ('${UNPROVEN}','${PRO}')`);
    await as(UNPROVEN);
    await request(PRO);
    await expect(request(OTHER_PRO)).rejects.toThrow(/provider not linked/);
    expect(await scalar<number>(`SELECT count(*)::int FROM public.appointment_requests`)).toBe(2);
  });
});
