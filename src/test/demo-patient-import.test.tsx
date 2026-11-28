import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import DemoPatientImport from '@/components/dashboard/DemoPatientImport';
import { readDemoPatientSpec, demoPatientImportError } from '@/lib/demoPatientImport';
import fixture from './fixtures/clinic-showcase-spec.json';
import pt from '@/locales/pt.json';

const ADMIN = 'e428f8ef-4c84-4c6a-8fd3-7bf97ee74997';
const mocks = vi.hoisted(() => ({ userId: 'e428f8ef-4c84-4c6a-8fd3-7bf97ee74997', rpc: vi.fn(), invoke: vi.fn(), range: vi.fn(), invalidate: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.userId ? { id: mocks.userId } : null }) }));
vi.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => (pt as Record<string, string>)[key] ?? key }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidate }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: mocks.rpc, functions: { invoke: mocks.invoke },
  from: () => ({ select: () => ({ eq: () => ({ order: () => ({ order: () => ({ range: mocks.range }) }) }) }) }),
} }));

const file = (body: unknown = fixture, name = 'paciente.json') => {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const upload = new File([text], name, { type: 'application/json' });
  Object.defineProperty(upload, 'text', { value: async () => text });
  return upload;
};
const mount = async () => {
  const view = render(<DemoPatientImport clinicId={fixture.clinic_id} />);
  await waitFor(() => expect(mocks.rpc).toHaveBeenCalled());
  return view;
};
const upload = async (f = file()) => {
  await mount();
  await screen.findByRole('button', { name: pt['showcase.import'] });
  fireEvent.change(screen.getByLabelText(pt['showcase.import']), { target: { files: [f] } });
};
beforeEach(() => {
  mocks.userId = ADMIN;
  mocks.rpc.mockImplementation((_name, args) => Promise.resolve({ data: args._actor === ADMIN, error: null }));
  mocks.invoke.mockResolvedValue({ data: { patient_id: 'new-patient', records: 2, skipped: ['Instrumento indisponível: lysholm'] } });
  mocks.range.mockResolvedValue({ data: [{ table_name: 'assessments' }, { table_name: 'session_notes' }] });
  mocks.invalidate.mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it('somente a conta designada recebe o controle; outro administrador/gestor não importa', async () => {
  mocks.userId = '00000000-0000-0000-0000-000000000002';
  const view = await mount();
  expect(view.container.querySelector('input[type=file]')).toBeNull();
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it('não consulta permissão nem importa sem usuário autenticado', () => {
  mocks.userId = '';
  render(<DemoPatientImport clinicId={fixture.clinic_id} />);
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it('envia o JSON intacto ao gerador e retorna contagens reais e skipped', async () => {
  await upload();
  await waitFor(() => expect(mocks.invalidate).toHaveBeenCalledTimes(1));
  expect(mocks.invoke).toHaveBeenCalledWith('seed-demo-patient', { body: fixture });
  const result = JSON.parse(screen.getByRole('status').textContent ?? '');
  expect(result).toEqual({ patient_id: 'new-patient', records: 2, skipped: ['Instrumento indisponível: lysholm'], counts: { patients: 1, assessments: 1, session_notes: 1 } });
});
it('arquivo de outra clínica é recusado sem reescrever o clinic_id ou chamar o gerador', async () => {
  await upload(file({ ...fixture, clinic_id: 'outra-clinica' }));
  await screen.findByRole('alert');
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it('erro de sintaxe local não chama o gerador e permite selecionar o mesmo arquivo novamente', async () => {
  await upload(file('{invalido'));
  await screen.findByRole('alert');
  expect(mocks.invoke).not.toHaveBeenCalled();
  expect((screen.getByLabelText(pt['showcase.import']) as HTMLInputElement).value).toBe('');
});
it('revogação da permissão após abrir a tela impede a importação', async () => {
  mocks.rpc.mockResolvedValueOnce({ data: true }).mockResolvedValue({ data: false });
  await upload();
  await screen.findByRole('alert');
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it('preserva todo o erro de validação da função, incluindo a última ocorrência', async () => {
  const issues = Array.from({ length: 40 }, (_,i) => ({ path: ['records', 'assessments', i], message: `invalid-${i}` }));
  const response = new Response(JSON.stringify({ error: JSON.stringify(issues) }), { status: 400 });
  mocks.invoke.mockResolvedValue({ error: { context: response } });
  await upload();
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(`HTTP 400\n${JSON.stringify({ error: JSON.stringify(issues) }, null, 2)}`);
  expect(mocks.invalidate).not.toHaveBeenCalled();
});
it('conta 1001 registros sem truncar a página em 1000', async () => {
  mocks.invoke.mockResolvedValue({ data: { patient_id: 'new-patient', records: 1001, skipped: [] } });
  mocks.range.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, () => ({ table_name: 'periodization_sessions' })) })
    .mockResolvedValueOnce({ data: [{ table_name: 'readiness_checkins' }] });
  await upload();
  await waitFor(() => expect(mocks.invalidate).toHaveBeenCalled());
  expect(mocks.range.mock.calls).toEqual([[0,999], [1000,1999]]);
  expect(JSON.parse(screen.getByRole('status').textContent ?? '').counts).toEqual({ patients: 1, periodization_sessions: 1000, readiness_checkins: 1 });
});
it('falha de contagem não apresenta importação já salva como recusada', async () => {
  mocks.range.mockResolvedValue({ error: new Error('leitura indisponível') });
  await upload();
  await waitFor(() => expect(mocks.invalidate).toHaveBeenCalled());
  const result = JSON.parse(screen.getByRole('status').textContent ?? '');
  expect(result.patient_id).toBe('new-patient');
  expect(result.counts).toBeNull();
  expect(result.counts_error).toBe('leitura indisponível');
});
it('rejeita extensão diferente de .json e tamanho acima de 2 MB', async () => {
  await expect(readDemoPatientSpec(file(fixture, 'paciente.txt'), fixture.clinic_id)).rejects.toThrow('showcase.import_format');
  const big = file(); Object.defineProperty(big, 'size', { value: 2_000_001 });
  await expect(readDemoPatientSpec(big, fixture.clinic_id)).rejects.toThrow('showcase.import_size');
});
it('retém resposta de erro não JSON e erro de conexão', async () => {
  await expect(demoPatientImportError({ context: new Response('falha completa', { status: 503 }) })).resolves.toBe('HTTP 503\nfalha completa');
  await expect(demoPatientImportError(new Error('offline'))).resolves.toBe('offline');
});