import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import { addTest, canAddTest, compareSides, emptyComparison, selectSide, selectTest, type ComparisonState } from './comparisonTests';
import type { MeasurementSide } from './temporaryMeasurements';

export default function ComparisonPanel({ state, onChange, justSaved, storageFailed }: { state: ComparisonState; onChange: (next: ComparisonState) => void; justSaved: MeasurementSide | null; storageFailed: boolean }) {
  const { t } = useLanguage();
  const s = (key: string) => t(`inclinometer.${key}`);
  const test = state.tests[state.active];
  const result = compareSides(test);
  return <section className="mt-5 border-t border-border pt-3" aria-label={s('compare_title')}>
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label={s('compare_tests')}>
        {state.tests.map((item, index) => <Button key={item.id} type="button" size="sm" variant={index === state.active ? 'secondary' : 'ghost'} aria-pressed={index === state.active} onClick={() => onChange(selectTest(state, index))} className="h-9 px-2.5">{s('compare_test')} {item.id}</Button>)}
        {canAddTest(state) && <Button type="button" size="icon" variant="ghost" className="h-9 w-9" aria-label={s('compare_add')} title={s('compare_add')} onClick={() => onChange(addTest(state))}><Plus className="h-4 w-4" /></Button>}
      </div>
      <Button type="button" size="icon" variant="ghost" className="shrink-0" aria-label={s('compare_clear')} title={s('compare_clear')} onClick={() => onChange(emptyComparison(true))}><Trash2 className="h-4 w-4" /></Button>
    </div>
    <div className="mt-2 grid grid-cols-2 gap-3">
      {(['left', 'right'] as const).map(side => {
        const capture = test[side];
        const selected = state.side === side;
        return <button key={side} type="button" aria-pressed={selected} data-testid={`compare-${side}`} onClick={() => onChange(selectSide(state, side))}
          className={cn('rounded-lg border bg-card px-3 py-2.5 text-left transition-[border-color,box-shadow] duration-300', selected ? 'border-primary' : 'border-border', justSaved === side && 'shadow-[0_0_0_4px_hsl(var(--primary)/0.16)]')}>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={cn('h-2 w-2 rounded-full', selected ? 'bg-primary' : 'bg-muted-foreground/30')} />{s(`compare_${side}`)}</span>
          <span className="mt-1 block font-mono text-3xl font-medium tabular-nums leading-none">{capture ? <>{capture.degrees}<span className="text-primary">°</span></> : '—'}</span>
          <span className="mt-1.5 block min-h-4 text-[11px] leading-tight text-muted-foreground">{capture ? `${s(capture.mode)} · ${s(capture.reference === 'vertical' ? 'vertical' : 'from_zero')}` : selected ? s('compare_next') : ''}</span>
        </button>;
      })}
    </div>
    <p role="status" data-testid="compare-result" className="mt-3 min-h-5 text-sm font-medium">
      {result == null ? <span className="font-normal text-muted-foreground">{s('compare_pending')}</span>
        : !result.comparable ? <span className="font-normal text-muted-foreground">{s('compare_mismatch')}</span>
        : result.smaller == null ? s('compare_equal')
        : <>{s('compare_difference')}: <span className="font-mono tabular-nums">{result.difference}°</span>{result.percent != null && <span className="font-normal text-muted-foreground"> · {s(`compare_smaller_${result.smaller}`).replace('{{percent}}', String(result.percent))}</span>}</>}
    </p>
    <p className="mt-1 text-xs text-muted-foreground">{s(storageFailed ? 'temporary_unavailable' : 'compare_notice')}</p>
  </section>;
}
