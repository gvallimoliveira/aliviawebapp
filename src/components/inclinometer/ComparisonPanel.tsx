import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import SignedCard from './SignedCard';
import { addTest, canAddTest, compareSides, jointOf, JOINTS, labelTest, movementOf, TEST_LABELS, selectSide, selectTest, withJoint, withMovement, type ComparisonState, type ComparisonTest, type JointMovement } from './comparisonTests';
import type { MeasurementSide } from './temporaryMeasurements';

// Keep selection independent of sticky touch hover and capture feedback.
const selectionClass = (selected: boolean) => selected
  ? 'border-primary bg-primary/10 font-semibold text-primary hover:bg-primary/10 hover:text-primary active:bg-primary/10 active:text-primary'
  : 'border-border/60 bg-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground active:bg-muted/40 active:text-foreground';

export default function ComparisonPanel({ state, onChange, onRemove, justSaved, storageFailed }: { state: ComparisonState; onChange: (next: ComparisonState) => void; onRemove: () => void; justSaved: { index: number; side: MeasurementSide } | null; storageFailed: boolean }) {
  const { t } = useLanguage();
  const s = (key: string) => t(`inclinometer.${key}`);
  const test = state.tests[state.active];
  const result = compareSides(test);
  const movement = movementOf(test.label);
  const isMovement = (label: string): label is JointMovement => label === 'flexion' || label === 'extension';
  const shortName = (item: ComparisonTest) => item.label ? s(`test_label_${item.label}`) : `${s('compare_test')} ${item.id}`;
  // A capture can move the card to another test: name where the last one landed so it is never a guess.
  const savedTest = justSaved ? state.tests[justSaved.index] : undefined;
  const savedCapture = justSaved && savedTest?.[justSaved.side];
  return <section className="mt-1 border-t border-border pt-1" aria-label={s('compare_title')}>
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto" role="group" aria-label={s('compare_tests')}>
        {state.tests.map((item, index) => <Button key={item.id} type="button" size="sm" variant="ghost" aria-pressed={index === state.active} onClick={() => onChange(selectTest(state, index))} title={shortName(item)} aria-label={`${s('compare_test')} ${item.id}${item.label ? ` · ${s(`test_full_${item.label}`)}` : ''}`} className={cn('h-7 shrink-0 gap-1 border-2 px-2 text-xs', selectionClass(index === state.active))}>
          {s('compare_test')} {item.id}
          <span className="flex gap-0.5" data-testid={`test-progress-${item.id}`}>
            {(['left', 'right'] as const).map(side => <span key={side} className={cn('h-1.5 w-1.5 rounded-full', item[side] ? 'bg-primary' : 'bg-muted-foreground/30')}><span className="sr-only">{`${s(`compare_${side}`)}: ${item[side] ? `${item[side].degrees}°` : '—'}`}</span></span>)}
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
            <AlertDialogDescription>{s(test.left || test.right ? 'compare_remove_desc' : 'compare_remove_desc_empty')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{s('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={onRemove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{s('compare_remove_confirm')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    <div className="mt-1 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label={s('test_label_choose')}>
      <Button type="button" size="sm" variant="ghost" aria-pressed={!test.label} onClick={() => onChange(labelTest(state))} className={cn('h-7 shrink-0 border-2 px-2.5 text-xs', selectionClass(!test.label))}>{s('test_label_general')}</Button>
      {TEST_LABELS.map(label => {
        // Flexion/extension stay selected while a joint is named; the chip then shows the joint's short name.
        const active = isMovement(label) ? movement === label : test.label === label;
        const shown = active && test.label ? test.label : label;
        return <Button key={label} type="button" size="sm" variant="ghost" aria-pressed={active} title={s(`test_full_${shown}`)} aria-label={s(`test_full_${shown}`)} onClick={() => { if (!active) onChange(labelTest(state, isMovement(label) ? withMovement(test.label, label) : label)); }} className={cn('h-7 shrink-0 border-2 px-2.5 text-xs', selectionClass(active))}>{s(`test_label_${shown}`)}</Button>;
      })}
    </div>
    {/* Optional second tap, shown only for flexion/extension: names the joint without adding a step to the rest. */}
    {movement && <div className="-mt-1 flex items-center gap-1.5" role="group" aria-label={s('joint_choose')} data-testid="joint-choice">
      <span className="text-[11px] text-muted-foreground">{s('joint_choose')}</span>
      {JOINTS.map(joint => { const on = jointOf(test.label) === joint; return <button key={joint} type="button" aria-pressed={on} onClick={() => onChange(labelTest(state, withJoint(test.label, joint)))} className={cn('h-7 rounded-full border-2 px-2.5 text-[11px] transition-colors', selectionClass(on))}>{s(`joint_${joint}`)}</button>; })}
    </div>}
    <SignedCard testId="comparison-card">
      <div className="grid grid-cols-2 gap-2">
        {(['left', 'right'] as const).map(side => {
          const capture = test[side];
          const selected = state.side === side;
          return <Button key={side} type="button" variant="ghost" aria-pressed={selected} title={capture ? `${s(capture.mode)} · ${s(capture.reference === 'vertical' ? 'vertical' : 'from_zero')}` : undefined} data-testid={`compare-${side}`} onClick={() => onChange(selectSide(state, side))}
            className={cn('block h-auto min-h-14 whitespace-normal rounded-md border-2 px-2 py-0.5 text-left text-foreground transition-colors hover:text-foreground', selected ? 'border-primary bg-primary/10 hover:bg-primary/10 active:bg-primary/10' : 'border-border/60 bg-transparent hover:bg-muted/40 active:bg-muted/40')}>
            <span className="flex items-center justify-between gap-1">
              <span className={cn('flex items-center gap-1 text-xs font-semibold', selected ? 'text-primary' : 'text-muted-foreground')}><span className={cn('h-2 w-2 shrink-0 rounded-full', selected ? 'bg-primary' : 'bg-muted-foreground/30')} />{s(`compare_${side}`)}</span>
              <span className="shrink-0 font-mono text-3xl font-medium tabular-nums leading-none">{capture ? <>{capture.degrees}<span className="text-primary">°</span></> : '—'}</span>
            </span>
            <span className="mt-1 block min-h-4 text-[11px] leading-tight text-muted-foreground">{capture ? s(capture.reference === 'vertical' ? 'vertical' : 'from_zero') : selected ? s('compare_next') : ''}</span>
          </Button>;
        })}
      </div>
    </SignedCard>
    <p role="status" data-testid="compare-result" className="mt-3 min-h-5 text-sm font-medium">
      {savedCapture && justSaved.index !== state.active ? <span data-testid="compare-saved">{s('compare_saved')}: {shortName(savedTest)} · {s(`compare_${justSaved.side}`)} <span className="font-mono tabular-nums">{savedCapture.degrees}°</span></span>
        : result == null ? <span className="font-normal text-muted-foreground">{s('compare_pending')}</span>
        : !result.comparable ? <span className="font-normal text-muted-foreground">{s('compare_mismatch')}</span>
        : result.smaller == null ? s('compare_equal')
        : <>{s('compare_difference')}: <span className="font-mono tabular-nums">{result.difference}°</span>{result.percent != null && <span className="font-normal text-muted-foreground"> · {s(`compare_smaller_${result.smaller}`).replace('{{percent}}', String(result.percent))}</span>}</>}
    </p>
    <p className="mt-1 text-xs text-muted-foreground">{s(storageFailed ? 'temporary_unavailable' : 'compare_notice')}</p>
  </section>;
}
