import { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import SignedCard from './SignedCard';
import { addTest, addShoulderComplement, shoulderComplement, shoulderTrom, canAddTest, compareSides, isSingleMeasurement, isTestLabel, labelTest, TEST_GROUPS, selectSide, selectTest, type ComparisonState, type ComparisonTest } from './comparisonTests';
import type { MeasurementSide } from './temporaryMeasurements';

// Keep selection independent of sticky touch hover and capture feedback.
const selectionClass = (selected: boolean) => selected
  ? 'border-primary bg-primary/10 font-semibold text-primary hover:bg-primary/10 hover:text-primary active:bg-primary/10 active:text-primary'
  : 'border-border/60 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground active:bg-muted/40 active:text-foreground';

export default function ComparisonPanel({ state, onChange, onRemove, justSaved, storageFailed }: { state: ComparisonState; onChange: (next: ComparisonState) => void; onRemove: () => void; justSaved: { index: number; side?: MeasurementSide } | null; storageFailed: boolean }) {
  const { t } = useLanguage();
  const s = (key: string) => t(`inclinometer.${key}`);
  const [offerOpen, setOfferOpen] = useState(false);
  const complement = shoulderComplement(state);
  const trom = shoulderTrom(state.tests);
  const chooseLabel = (value: string) => {
    const next = labelTest(state, isTestLabel(value) ? value : undefined);
    onChange(next);
    setOfferOpen(next.tests[next.active]?.label !== state.tests[state.active]?.label && shoulderComplement(next) != null);
  };
  const test = state.tests[state.active];
  const single = isSingleMeasurement(test.label);
  const result = single ? null : compareSides(test);
  const measured = (item: ComparisonTest) => item.left != null || item.right != null || item.single != null;
  const shortName = (item: ComparisonTest) => item.label ? s(`test_full_${item.label}`) : `${s('compare_test')} ${item.id}`;
  // A label saved by an older version and no longer offered still shows as the selected option.
  const listed = !test.label || TEST_GROUPS.some(group => group.labels.includes(test.label));
  // A capture can move the card to another test: name where the last one landed so it is never a guess.
  const savedTest = justSaved ? state.tests[justSaved.index] : undefined;
  const savedSingle = savedTest != null && isSingleMeasurement(savedTest.label);
  const savedCapture = savedSingle ? savedTest?.single : justSaved?.side ? savedTest?.[justSaved.side] : undefined;
  const referenceName = (reference: 'zero' | 'vertical' | 'horizontal') => s(reference === 'zero' ? 'from_zero' : reference);
  return <section className="mt-1 border-t border-border pt-1" aria-label={s('compare_title')}>
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto" role="group" aria-label={s('compare_tests')}>
        {state.tests.map((item, index) => <Button key={item.id} type="button" size="sm" variant="ghost" aria-pressed={index === state.active} onClick={() => onChange(selectTest(state, index))} title={shortName(item)} aria-label={`${s('compare_test')} ${item.id}${item.label ? ` · ${s(`test_full_${item.label}`)}` : ''}`} className={cn('h-7 shrink-0 gap-1 border-2 px-2 text-xs', selectionClass(index === state.active))}>
          {s('compare_test')} {item.id}
          <span className="flex gap-0.5" data-testid={`test-progress-${item.id}`}>
            {isSingleMeasurement(item.label) ? <span className={cn('h-1.5 w-1.5 rounded-full', item.single ? 'bg-primary' : 'bg-muted-foreground/30')}><span className="sr-only">{`${s('single_value')}: ${item.single ? `${item.single.degrees}°` : '—'}`}</span></span>
              : (['left', 'right'] as const).map(side => <span key={side} className={cn('h-1.5 w-1.5 rounded-full', item[side] ? 'bg-primary' : 'bg-muted-foreground/30')}><span className="sr-only">{`${s(`compare_${side}`)}: ${item[side] ? `${item[side].degrees}°` : '—'}`}</span></span>)}
          </span>
        </Button>)}
        {canAddTest(state) && <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={s('compare_add')} title={s('compare_add')} onClick={() => onChange(addTest(state))}><Plus className="h-4 w-4" /></Button>}
      </div>
      {/* The bin sits next to the test chips: a slip of the thumb must not erase a measured pair. */}
      <AlertDialog>
        <AlertDialogTrigger asChild><Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={s('compare_clear')} title={s('compare_clear')}><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
        <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-lg sm:max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{s('compare_remove_title').replace('{{name}}', test.label ? `${s(`test_full_${test.label}`)} (${s('compare_test')} ${test.id})` : `${s('compare_test')} ${test.id}`)}</AlertDialogTitle>
            <AlertDialogDescription>{s(measured(test) ? 'compare_remove_desc' : 'compare_remove_desc_empty')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{s('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={onRemove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{s('compare_remove_confirm')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    {/* One selector with full names: choosing the test also sets the measurement type (see sensorPreset). */}
    <label className="mt-1.5 flex items-center gap-2 pb-1 text-xs text-muted-foreground">
      <span className="shrink-0">{s('compare_test')}:</span>
      <span className="relative min-w-0 flex-1">
        <select data-testid="test-select" aria-label={s('test_label_choose')} value={test.label ?? ''} onChange={event => chooseLabel(event.target.value)}
          className={cn('h-9 w-full appearance-none truncate rounded-md border-2 bg-background pl-2.5 pr-8 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', test.label ? 'border-primary font-semibold text-primary' : 'border-border/60 text-foreground')}>
          <option value="" disabled={measured(test) && single}>{s('test_label_general')}</option>
          {!listed && test.label && <option value={test.label}>{s(`test_full_${test.label}`)}</option>}
          {TEST_GROUPS.map(group => <optgroup key={group.group} label={s(`group_${group.group}`)}>
            {group.labels.map(label => <option key={label} value={label} disabled={measured(test) && single !== isSingleMeasurement(label)}>{s(`test_full_${label}`)}</option>)}
          </optgroup>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      </span>
    </label>
    <SignedCard testId="comparison-card">
      {single ? <div data-testid="compare-single" className="rounded-md border-2 border-primary bg-primary/10 px-3 py-2 text-center">
        <span className="block text-xs font-semibold text-primary">{s('kept_deficit')}</span>
        <span className="mt-1 block font-mono text-4xl font-medium tabular-nums leading-none">{test.single ? <>{test.single.degrees}<span className="text-primary">°</span></> : '—'}</span>
        <span className="mt-1 block min-h-4 text-[11px] leading-tight text-muted-foreground">{test.single ? referenceName(test.single.reference) : s('compare_next')}</span>
      </div> : <div className="grid grid-cols-2 gap-2">
        {(['left', 'right'] as const).map(side => {
          const capture = test[side];
          const selected = state.side === side;
          return <Button key={side} type="button" variant="ghost" aria-pressed={selected} title={capture ? `${s(capture.mode)} · ${referenceName(capture.reference)}` : undefined} data-testid={`compare-${side}`} onClick={() => onChange(selectSide(state, side))}
            className={cn('block h-auto min-h-14 whitespace-normal rounded-md border-2 px-2 py-0.5 text-left text-foreground transition-colors hover:text-foreground', selected ? 'border-primary bg-primary/10 hover:bg-primary/10 active:bg-primary/10' : 'border-border/60 bg-transparent hover:bg-muted/40 active:bg-muted/40')}>
            <span className="flex items-center justify-between gap-1">
              <span className={cn('flex items-center gap-1 text-xs font-semibold', selected ? 'text-primary' : 'text-muted-foreground')}><span className={cn('h-2 w-2 shrink-0 rounded-full', selected ? 'bg-primary' : 'bg-muted-foreground/30')} />{s(`compare_${side}`)}</span>
              <span className="shrink-0 font-mono text-3xl font-medium tabular-nums leading-none">{capture ? <>{capture.degrees}<span className="text-primary">°</span></> : '—'}</span>
            </span>
            <span className="mt-1 block min-h-4 text-[11px] leading-tight text-muted-foreground">{capture ? referenceName(capture.reference) : selected ? s('compare_next') : ''}</span>
          </Button>;
        })}
      </div>}
    </SignedCard>
    <p role="status" data-testid="compare-result" className="mt-3 min-h-5 text-sm font-medium">
      {savedCapture && justSaved && justSaved.index !== state.active ? <span data-testid="compare-saved">{s('compare_saved')}: {shortName(savedTest as ComparisonTest)}{!savedSingle && justSaved.side ? ` · ${s(`compare_${justSaved.side}`)}` : ''} <span className="font-mono tabular-nums">{savedCapture.degrees}°</span></span>
        : single ? test.single ? <>{s('kept_deficit')}: <span className="font-mono tabular-nums">{test.single.degrees}°</span></> : <span className="font-normal text-muted-foreground">{s('kept_pending')}</span>
        : result == null ? <span className="font-normal text-muted-foreground">{s('compare_pending')}</span>
        : !result.comparable ? <span className="font-normal text-muted-foreground">{s('compare_mismatch')}</span>
        : result.smaller == null ? s('compare_equal')
        : <>{s('compare_difference')}: <span className="font-mono tabular-nums">{result.difference}°</span>{result.percent != null && <span className="font-normal text-muted-foreground"> · {s(`compare_smaller_${result.smaller}`).replace('{{percent}}', String(result.percent))}</span>}</>}
    </p>
    {trom && <section data-testid="shoulder-trom" aria-label={s('trom_title')} className="mt-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
      <h2 className="font-semibold">{s('trom_title')}</h2>
      {trom.comparable ? <>
        <div className="mt-1 grid grid-cols-2 gap-2 font-mono tabular-nums">
          <span>{s('compare_left')}: {trom.left}°</span><span>{s('compare_right')}: {trom.right}°</span>
        </div>
        <p className="mt-1">{s('compare_difference')}: <strong>{trom.difference}°</strong> · {s(`trom_${trom.band}`)}</p>
      </> : <p className="mt-1 text-muted-foreground">{s('trom_mismatch')}</p>}
    </section>}
    <AlertDialog open={offerOpen && complement != null} onOpenChange={setOfferOpen}>
      <AlertDialogContent className="max-w-[calc(100vw-2rem)] rounded-lg sm:max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{s('shoulder_pair_title')}</AlertDialogTitle>
          <AlertDialogDescription>{s('shoulder_pair_description').replace('{{name}}', complement ? s(`test_full_${complement}`) : '')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{s('shoulder_pair_decline')}</AlertDialogCancel>
          <AlertDialogAction onClick={() => { onChange(addShoulderComplement(state)); setOfferOpen(false); }}>{s('shoulder_pair_confirm')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    {storageFailed && <p role="status" className="mt-1 text-xs text-muted-foreground">{s('temporary_unavailable')}</p>}
  </section>;
}
