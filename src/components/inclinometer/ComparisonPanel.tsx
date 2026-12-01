import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import logoAlivia from '@/assets/logo-alivia.png';
import { addTest, canAddTest, compareSides, emptyComparison, labelTest, TEST_LABELS, selectSide, selectTest, type ComparisonState } from './comparisonTests';
import type { MeasurementSide } from './temporaryMeasurements';

export default function ComparisonPanel({ state, onChange, justSaved, storageFailed }: { state: ComparisonState; onChange: (next: ComparisonState) => void; justSaved: MeasurementSide | null; storageFailed: boolean }) {
  const { t } = useLanguage();
  const s = (key: string) => t(`inclinometer.${key}`);
  const test = state.tests[state.active];
  const result = compareSides(test);
  return <section className="mt-5 border-t border-border pt-3" aria-label={s('compare_title')}>
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label={s('compare_tests')}>
        {state.tests.map((item, index) => <Button key={item.id} type="button" size="sm" variant={index === state.active ? 'secondary' : 'ghost'} aria-pressed={index === state.active} onClick={() => onChange(selectTest(state, index))} className="h-9 px-2.5">{item.label ? `${item.id} · ${s(`test_label_${item.label}`)}` : `${s('compare_test')} ${item.id}`}</Button>)}
        {canAddTest(state) && <Button type="button" size="icon" variant="ghost" className="h-9 w-9" aria-label={s('compare_add')} title={s('compare_add')} onClick={() => onChange(addTest(state))}><Plus className="h-4 w-4" /></Button>}
      </div>
      <Button type="button" size="icon" variant="ghost" className="shrink-0" aria-label={s('compare_clear')} title={s('compare_clear')} onClick={() => onChange(emptyComparison(true))}><Trash2 className="h-4 w-4" /></Button>
    </div>
    <div className="mt-2 flex gap-1.5 overflow-x-auto pb-2" role="group" aria-label={s('test_label_choose')}>
      <Button type="button" size="sm" variant={!test.label ? 'secondary' : 'ghost'} aria-pressed={!test.label} onClick={() => onChange(labelTest(state))} className="shrink-0 text-xs">{s('test_label_general')}</Button>
      {TEST_LABELS.map(label => <Button key={label} type="button" size="sm" variant={test.label === label ? 'secondary' : 'outline'} aria-pressed={test.label === label} title={s(`test_full_${label}`)} aria-label={s(`test_full_${label}`)} onClick={() => onChange(labelTest(state, label))} className="shrink-0 text-xs">{s(`test_label_${label}`)}</Button>)}
    </div>
    <div data-testid="comparison-card" className="relative mt-1 overflow-hidden rounded-lg border border-border bg-card p-3">
    <img src={logoAlivia} alt="" aria-hidden draggable={false} className="pointer-events-none absolute -right-5 bottom-0 h-40 w-auto select-none object-contain opacity-[0.07]" />
    <div className="relative">
    <h2 className="mb-2 text-sm font-semibold">{test.label ? `${s(`test_full_${test.label}`)} · ${s('compare_test')} ${test.id}` : `${s('compare_test')} ${test.id}`}</h2>
    <div className="grid grid-cols-2 gap-3">
      {(['left', 'right'] as const).map(side => {
        const capture = test[side];
        const selected = state.side === side;
        return <Button key={side} type="button" variant="ghost" aria-pressed={selected} data-testid={`compare-${side}`} onClick={() => onChange(selectSide(state, side))}
          className={cn('block h-auto min-h-24 whitespace-normal rounded-md px-2 py-2.5 text-left transition-[background-color,box-shadow] duration-300', selected && 'bg-primary/10', justSaved === side && 'ring-2 ring-primary/40')}>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('h-2 w-2 rounded-full', selected ? 'bg-primary' : 'bg-muted-foreground/30')} />{s(`compare_${side}`)}</span>
          <span className="mt-1 block font-mono text-3xl font-medium tabular-nums leading-none">{capture ? <>{capture.degrees}<span className="text-primary">°</span></> : '—'}</span>
          <span className="mt-1.5 block min-h-4 text-[11px] leading-tight text-muted-foreground">{capture ? `${s(capture.mode)} · ${s(capture.reference === 'vertical' ? 'vertical' : 'from_zero')}` : selected ? s('compare_next') : ''}</span>
        </Button>;
      })}
    </div>
    <p role="status" data-testid="compare-result" className="mt-3 min-h-5 text-sm font-medium">
      {result == null ? <span className="font-normal text-muted-foreground">{s('compare_pending')}</span>
        : !result.comparable ? <span className="font-normal text-muted-foreground">{s('compare_mismatch')}</span>
        : result.smaller == null ? s('compare_equal')
        : <>{s('compare_difference')}: <span className="font-mono tabular-nums">{result.difference}°</span>{result.percent != null && <span className="font-normal text-muted-foreground"> · {s(`compare_smaller_${result.smaller}`).replace('{{percent}}', String(result.percent))}</span>}</>}
    </p>
    <p className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">{s('measured_via')} <span className="font-medium text-primary">Aliv.iA</span> · aliviawebapp.com.br</p>
    </div>
    </div>
    <p className="mt-1 text-xs text-muted-foreground">{s(storageFailed ? 'temporary_unavailable' : 'compare_notice')}</p>
  </section>;
}
