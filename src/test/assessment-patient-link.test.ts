// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync, readdirSync } from "node:fs";

/** Vínculo da avaliação com o cadastro: regra do Guilherme (nome ou e-mail diferente nunca separa o que a cadeia já ligou). */
const PRO = "00000000-0000-0000-0000-00000000000a";
const PRO_USER = "00000000-0000-0000-0000-0000000000a0";
const OTHER_PRO = "00000000-0000-0000-0000-00000000000b";
const CLINIC = "00000000-0000-0000-0000-0000000000c1";

const migrationFiles = () => {
  const files = readdirSync("drizzle/migrations").filter((f) => f.includes("assessment_patient_link")).sort().map((f) => `drizzle/migrations/${f}`);
  if (!files.length) throw new Error("migração do vínculo não encontrada");
  const draft = process.env.PATIENT_LINK_SQL;
  return draft && existsSync(draft) ? [...files, draft] : files;
};

let db: PGlite;
const anon = () => db.exec(`SET test.uid = ''; SET test.role = 'anon'`);
const team = () => db.exec(`SET test.uid = '${PRO_USER}'; SET test.role = 'authenticated'`);
const server = () => db.exec(`SET test.uid = ''; SET test.role = ''`);
const one = async <T = any>(sql: string) => (await db.query<T>(sql)).rows[0];
const all = async <T = any>(sql: string) => (await db.query<T>(sql)).rows;
const newPatient = async (cols: string, vals: string) => (await one<{ id: string }>(`INSERT INTO patients(${cols}) VALUES (${vals}) RETURNING id`)).id;
const newAssessment = async (cols: string, vals: string) => (await one<{ id: string }>(`INSERT INTO assessments(type,${cols}) VALUES ('professional',${vals}) RETURNING id`)).id;
const linked = async (id: string) => (await one<{ patient_id: string | null }>(`SELECT patient_id FROM assessments WHERE id='${id}'`)).patient_id;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.role', true), '') $$;
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.professionals(id uuid PRIMARY KEY, user_id uuid);
    CREATE TABLE public.patients(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), professional_id uuid, clinic_id uuid,
      full_name text NOT NULL, email text, cpf text, birth_date date, created_at timestamptz DEFAULT now());
    CREATE TABLE public.assessments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), type text, status text DEFAULT 'in_progress',
      user_id uuid, professional_id uuid, clinic_id uuid, patient_name text, patient_email text, anamnesis_data jsonb,
      import_batch_id uuid, updated_at timestamptz DEFAULT now(), created_at timestamptz DEFAULT now());
    CREATE FUNCTION public.touch() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := now() + interval '1 day'; RETURN NEW; END $$;
    CREATE TRIGGER update_assessments_updated_at BEFORE UPDATE ON public.assessments FOR EACH ROW EXECUTE FUNCTION public.touch();
    CREATE FUNCTION public.can_access_patient(_patient_id uuid, _user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
      SELECT EXISTS (SELECT 1 FROM public.patients pt JOIN public.professionals p ON p.id = pt.professional_id WHERE pt.id = _patient_id AND p.user_id = _user_id) $$;
    INSERT INTO public.professionals VALUES ('${PRO}','${PRO_USER}'), ('${OTHER_PRO}', gen_random_uuid());
    -- Dados anteriores à mudança (a migração precisa ligá-los sem mexer na data de atualização).
    INSERT INTO public.patients(id, professional_id, full_name, email) VALUES ('00000000-0000-0000-0000-0000000000f1','${PRO}','Carlos Alberto Vereza de Almeida','carlos@x.com');
    INSERT INTO public.patients(id, professional_id, full_name) VALUES ('00000000-0000-0000-0000-0000000000f2','${PRO}','Pedro Souza');
    INSERT INTO public.patients(professional_id, full_name) VALUES ('${PRO}','Ana Lima'), ('${PRO}','Ana Lima');
    INSERT INTO public.assessments(id, type, status, professional_id, patient_name, patient_email) VALUES
      ('00000000-0000-0000-0000-0000000000e1','professional','completed','${PRO}','Carlos',' Carlos@X.com '),
      ('00000000-0000-0000-0000-0000000000e2','professional','completed','${PRO}','pedro  souza',NULL),
      ('00000000-0000-0000-0000-0000000000e3','professional','completed','${PRO}','Ana Lima',NULL),
      ('00000000-0000-0000-0000-0000000000e4','professional','completed','${OTHER_PRO}','Carlos','carlos@x.com'),
      ('00000000-0000-0000-0000-0000000000e5','premium','completed',NULL,'Carlos','carlos@x.com');
  `);
  for (const file of migrationFiles()) await db.exec(readFileSync(file, "utf8"));
});

describe("avaliações já existentes", () => {
  it("liga pelo e-mail mesmo com nome abreviado, e pelo nome único quando não há e-mail", async () => {
    expect(await linked("00000000-0000-0000-0000-0000000000e1")).toBe("00000000-0000-0000-0000-0000000000f1");
    expect(await linked("00000000-0000-0000-0000-0000000000e2")).toBe("00000000-0000-0000-0000-0000000000f2");
  });
  it("não liga homônimos, outro profissional nem autoavaliação", async () => {
    expect(await linked("00000000-0000-0000-0000-0000000000e3")).toBeNull();
    expect(await linked("00000000-0000-0000-0000-0000000000e4")).toBeNull();
    expect(await linked("00000000-0000-0000-0000-0000000000e5")).toBeNull();
  });
  it("não altera a data de atualização das avaliações antigas", async () => {
    const rows = await all(`SELECT 1 FROM assessments WHERE updated_at > now() + interval '1 hour'`);
    expect(rows).toHaveLength(0);
  });
});

describe("link de pré-avaliação", () => {
  it("resposta com nome abreviado e sem e-mail entra no cadastro informado pelo link pessoal", async () => {
    await server();
    const p = await newPatient("professional_id, full_name", `'${PRO}','Maria Aparecida dos Santos'`);
    await anon();
    const a = await newAssessment("professional_id, patient_name, patient_id", `'${PRO}','Cida','${p}'`);
    expect(await linked(a)).toBe(p);
  });
  it("resposta concluída sem cadastro cria o cadastro e liga as outras respostas da mesma pessoa", async () => {
    await anon();
    const first = await newAssessment("professional_id, patient_name, patient_email", `'${PRO}','Joana Reis','joana@x.com'`);
    expect(await linked(first)).toBeNull();
    const second = await newAssessment("professional_id, patient_name, patient_email", `'${PRO}','Joana','JOANA@x.com'`);
    await db.exec(`UPDATE assessments SET status='completed', anamnesis_data='{"birthDate":"1950-02-03","cpf":"123.456.789-09"}' WHERE id='${second}'`);
    const p = await linked(second);
    expect(p).not.toBeNull();
    expect(await linked(first)).toBe(p);
    expect(await one(`SELECT full_name, email, birth_date::text AS birth, cpf, professional_id, clinic_id FROM patients WHERE id='${p}'`))
      .toEqual({ full_name: "Joana", email: "JOANA@x.com", birth: "1950-02-03", cpf: "12345678909", professional_id: PRO, clinic_id: null });
    expect(await all(`SELECT 1 FROM patients WHERE lower(email)='joana@x.com'`)).toHaveLength(1);
  });
  it("resposta concluída completa só o que está vazio no cadastro e nunca troca o que já existe", async () => {
    await server();
    const p = await newPatient("professional_id, full_name, birth_date", `'${PRO}','Rui Castro','1940-01-01'`);
    await anon();
    const a = await newAssessment("professional_id, patient_name, patient_email, patient_id", `'${PRO}','Rui','rui@x.com','${p}'`);
    await db.exec(`UPDATE assessments SET status='completed', anamnesis_data='{"birthDate":"1941-05-05"}' WHERE id='${a}'`);
    expect(await one(`SELECT email, birth_date::text AS birth FROM patients WHERE id='${p}'`)).toEqual({ email: "rui@x.com", birth: "1940-01-01" });
  });
  it("quem responde o link não troca o cadastro depois de criada a avaliação", async () => {
    await server();
    const mine = await newPatient("professional_id, full_name", `'${PRO}','Lia Prado'`);
    const other = await newPatient("professional_id, full_name", `'${PRO}','Outro Paciente'`);
    await anon();
    const a = await newAssessment("professional_id, patient_name, patient_id", `'${PRO}','Lia','${mine}'`);
    await db.exec(`UPDATE assessments SET patient_id='${other}' WHERE id='${a}'`);
    expect(await linked(a)).toBe(mine);
    await db.exec(`UPDATE assessments SET patient_id=NULL WHERE id='${a}'`);
    expect(await linked(a)).toBe(mine);
  });
  it("cadastro de outro profissional ou de clínica nunca é aceito", async () => {
    await server();
    const foreign = await newPatient("professional_id, full_name", `'${OTHER_PRO}','Paciente Alheio'`);
    const clinicPatient = await newPatient("professional_id, clinic_id, full_name", `'${PRO}','${CLINIC}','Paciente da Clínica'`);
    await anon();
    expect(await linked(await newAssessment("professional_id, patient_name, patient_id", `'${PRO}','X Y','${foreign}'`))).toBeNull();
    expect(await linked(await newAssessment("professional_id, patient_name, patient_id", `'${PRO}','X Z','${clinicPatient}'`))).toBeNull();
    expect(await linked(await newAssessment("professional_id, clinic_id, patient_name, patient_id", `'${PRO}','${CLINIC}','X W','${clinicPatient}'`))).toBe(clinicPatient);
  });
});

describe("avaliação manual e cadastro", () => {
  it("avaliação manual concluída com nome diferente fica no cadastro do prontuário", async () => {
    await server();
    const p = await newPatient("professional_id, full_name", `'${PRO}','Vitória Roza Mendes'`);
    await team();
    const a = await newAssessment("status, professional_id, patient_name, patient_id", `'completed','${PRO}','Victoria','${p}'`);
    expect(await linked(a)).toBe(p);
    expect(await all(`SELECT 1 FROM patients WHERE professional_id='${PRO}' AND full_name='Victoria'`)).toHaveLength(0);
  });
  it("a equipe liga uma avaliação antiga ao cadastro; homônimos sem cadastro informado não criam nem ligam nada", async () => {
    await team();
    const before = (await all(`SELECT 1 FROM patients`)).length;
    await db.exec(`UPDATE assessments SET status='completed' WHERE id='00000000-0000-0000-0000-0000000000e3'`);
    expect(await linked("00000000-0000-0000-0000-0000000000e3")).toBeNull();
    expect((await all(`SELECT 1 FROM patients`)).length).toBe(before);
    const ana = (await one<{ id: string }>(`SELECT id FROM patients WHERE full_name='Ana Lima' ORDER BY id LIMIT 1`)).id;
    await db.exec(`UPDATE assessments SET patient_id='${ana}' WHERE id='00000000-0000-0000-0000-0000000000e3'`);
    expect(await linked("00000000-0000-0000-0000-0000000000e3")).toBe(ana);
  });
  it("cadastro que ganha e-mail adota as respostas soltas desse e-mail; renomear o cadastro não solta nada", async () => {
    await anon();
    const a = await newAssessment("professional_id, patient_name, patient_email", `'${PRO}','Bia','bia@x.com'`);
    await team();
    const p = await newPatient("professional_id, full_name", `'${PRO}','Beatriz Nunes'`);
    expect(await linked(a)).toBeNull();
    await db.exec(`UPDATE patients SET email='bia@x.com' WHERE id='${p}'`);
    expect(await linked(a)).toBe(p);
    await db.exec(`UPDATE patients SET full_name='Beatriz Nunes Faria', email='beatriz@x.com' WHERE id='${p}'`);
    await db.exec(`UPDATE assessments SET patient_name='Beatriz Nunes Faria', patient_email='beatriz@x.com' WHERE id='${a}'`);
    expect(await linked(a)).toBe(p);
  });
  it("importação não cria cadastro; cadastro excluído solta as avaliações que restarem", async () => {
    await server();
    const before = (await all(`SELECT 1 FROM patients`)).length;
    await newAssessment("status, professional_id, patient_name, import_batch_id", `'completed','${PRO}','Importado Sem Cadastro', gen_random_uuid()`);
    expect((await all(`SELECT 1 FROM patients`)).length).toBe(before);
    const p = await newPatient("professional_id, full_name, email", `'${PRO}','Temporário','tmp@x.com'`);
    const a = await newAssessment("professional_id, patient_name, patient_email", `'${PRO}','Temporário','tmp@x.com'`);
    expect(await linked(a)).toBe(p);
    await db.exec(`DELETE FROM patients WHERE id='${p}'`);
    expect(await linked(a)).toBeNull();
  });
  it("excluir o cadastro de uma avaliação concluída não recria o cadastro", async () => {
    await server();
    const p = await newPatient("professional_id, full_name", `'${PRO}','Excluído de Propósito'`);
    const a = await newAssessment("status, professional_id, patient_name, patient_email, patient_id", `'completed','${PRO}','Apelido','excluido@x.com','${p}'`);
    expect(await linked(a)).toBe(p);
    await db.exec(`DELETE FROM patients WHERE id='${p}'`);
    expect(await linked(a)).toBeNull();
    expect(await all(`SELECT 1 FROM patients WHERE lower(email)='excluido@x.com' OR full_name='Apelido'`)).toHaveLength(0);
  });
});
