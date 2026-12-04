import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const narrative = (summary: string) => ({ summary, difi: { pain: 'p', inhibition: 'i', weakness: 'w', disability: 'd' }, steps: { context: 'c', criteria: 'k', nextObservation: 'n' }, pattern: 'pt', focusKey: null, rationale: 'r' });
const rows = [
 { id: 'abcd1234-0000-0000-0000-000000000000', week_start: '2026-11-30', created_on: '2026-12-04', language: 'pt', source: 'fallback', reject_reason: 'promise', phase_id: 'short_term', single: false, narrative: narrative('Texto entregue'), rejected_narrative: narrative('Texto recusado'), verdict: null, review_note: null },
 { id: 'ffff0000-0000-0000-0000-000000000000', week_start: '2026-11-23', created_on: '2026-11-25', language: 'en', source: 'ai', reject_reason: null, phase_id: null, single: true, narrative: narrative('Older'), rejected_narrative: null, verdict: 'ok', review_note: null },
];
const update = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({
 select: () => ({ order: () => ({ order: () => ({ limit: async () => ({ data: rows, error: null }) }) }) }),
 update: (values: unknown) => { update(values); return { eq: () => ({ select: async () => ({ data: [{ id: rows[0].id }], error: null }) }) }; },
}) } }));
import AdminWeeklyReviewSamples from '@/components/admin/AdminWeeklyReviewSamples';

const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AdminWeeklyReviewSamples isPt /></QueryClientProvider>);
describe('Amostra semanal das revisões no Admin', () => {
 beforeEach(() => update.mockClear());
 it('mostra só a semana mais recente, sem dado pessoal, com origem e motivo', async () => {
  mount();
  const row = await screen.findByRole('button', { name: /REV-ABCD/ });
  expect(row.textContent).toContain('Texto por regras'); expect(row.textContent).toContain('promessa de melhora ou prazo'); expect(row.textContent).toContain('A revisar');
  expect(screen.queryByRole('button', { name: /REV-FFFF/ })).toBeNull();
  expect(screen.queryByText('Texto entregue')).toBeNull();
 });
 it('abre o texto sob demanda, mostra o recusado e grava a marcação de tom', async () => {
  mount();
  fireEvent.click(await screen.findByRole('button', { name: /REV-ABCD/ }));
  expect(await screen.findByText('Texto entregue')).toBeTruthy(); expect(screen.getByText('Texto recusado')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Observação sobre o tom'), { target: { value: ' tom frio ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Precisa de ajuste' }));
  await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
  expect(update.mock.calls[0][0]).toMatchObject({ verdict: 'adjust', review_note: 'tom frio' });
 });
});
