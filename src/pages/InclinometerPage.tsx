import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, LockKeyhole, Save, TrendingUp, ArrowLeft, ArrowRight, Trash2, LogIn, CircleCheck } from 'lucide-react';
import logo from '@/assets/logo-alivia.png';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import Inclinometer from '@/components/inclinometer/Inclinometer';
import { setSeo } from '@/lib/seo';
import Footer from '@/components/Footer';
import ComparisonPanel from '@/components/inclinometer/ComparisonPanel';
import SignedCard from '@/components/inclinometer/SignedCard';
import { COMPARISON_KEY, isSingleMeasurement, readComparison, recordSide, removeTest, sensorPreset, type ComparisonState } from '@/components/inclinometer/comparisonTests';
import PendingRowsList from '@/components/inclinometer/PendingRowsList';
import { pushRemote } from '@/components/inclinometer/pendingImportRemote';
import { PATIENT_LIST_PATH, PENDING_IMPORT_EVENT, rowsFromComparison, rowsFromMeasurements, savePending, type PendingRow } from '@/components/inclinometer/pendingImport';
import type { MeasurementSide } from '@/components/inclinometer/temporaryMeasurements';
import { appendMeasurement, readMeasurements, setMeasurementSide, TEMPORARY_MEASUREMENTS_KEY, type TemporaryMeasurement } from '@/components/inclinometer/temporaryMeasurements';

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export default function InclinometerPage() {
  const { t } = useLanguage();
  const { user, ready } = useAuth();
  // Sign-in returns here; measurements stay in this tab meanwhile.
  const signInPath = '/auth?redirect=/inclinometro';
  const s = (key: string) => t(`inclinometer.${key}`);
  const [gate, setGate] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [sendResult, setSendResult] = useState<{ status: 'ready'; rows: PendingRow[]; unassigned: number; localOnly?: boolean } | { status: 'empty' | 'failed' } | null>(null);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [measurements, setMeasurements] = useState<TemporaryMeasurement[]>(() => {
    try { return readMeasurements(window.sessionStorage); } catch { return []; }
  });
  const [storageFailed, setStorageFailed] = useState(false);
  const storeMeasurements = (rows: TemporaryMeasurement[]) => {
    setMeasurements(rows);
    try { window.sessionStorage.setItem(TEMPORARY_MEASUREMENTS_KEY, JSON.stringify(rows)); setStorageFailed(false); }
    catch { setStorageFailed(true); }
  };
  const [comparison, setComparison] = useState<ComparisonState>(() => {
    try { return readComparison(window.sessionStorage); } catch { return readComparison({ getItem: () => null }); }
  });
  const [justSaved, setJustSaved] = useState<{ index: number; side?: MeasurementSide } | null>(null);
  const lastCapture = useRef(0);
  // Counts the examiner's own changes of test (not the automatic advance after a capture): each one resets the sensor method.
  const [testPick, setTestPick] = useState(0);
  const pickedTest = (next: ComparisonState) => {
    if (next.active !== comparison.active || next.tests[next.active]?.label !== comparison.tests[comparison.active]?.label) setTestPick(count => count + 1);
    storeComparison(next);
  };
  const storeComparison = (next: ComparisonState) => {
    setComparison(next);
    try { window.sessionStorage.setItem(COMPARISON_KEY, JSON.stringify(next)); setStorageFailed(false); }
    catch { setStorageFailed(true); }
  };
  useEffect(() => {
    if (justSaved == null) return;
    const timer = window.setTimeout(() => setJustSaved(null), 2500);
    return () => window.clearTimeout(timer);
  }, [justSaved, comparison]);
  const capture = (row: TemporaryMeasurement) => {
    if (!comparison.enabled) { storeMeasurements(appendMeasurement(measurements, row)); return; }
    // The display keeps reading in this view: a double tap must not fill both sides with one position.
    if (row.at - lastCapture.current < 500) return;
    lastCapture.current = row.at;
    setJustSaved({ index: comparison.active, ...(isSingleMeasurement(comparison.tests[comparison.active]?.label) ? {} : { side: comparison.side }) });
    storeComparison(recordSide(comparison, { degrees: row.degrees, mode: row.mode, edge: row.edge, reference: row.reference ?? 'zero', at: row.at }));
  };
  // Sends what the selected view shows, so tests left over in the other view never travel by surprise.
  const send = () => {
    if (!user) { setGate(true); return; }
    const rows = comparison.enabled ? rowsFromComparison(comparison) : rowsFromMeasurements(measurements);
    if (rows.length === 0) { setSendResult({ status: 'empty' }); return; }
    let saved = false;
    const sentAt = Date.now();
    try { saved = savePending(window.localStorage, user.id, rows, sentAt); } catch { saved = false; }
    if (!saved) { setSendResult({ status: 'failed' }); return; }
    window.dispatchEvent(new Event(PENDING_IMPORT_EVENT));
    setSendResult({ status: 'ready', rows, unassigned: comparison.enabled ? 0 : measurements.filter(row => !row.side).length });
    // Also offered on the account's other devices (an assessment already open on a tablet). Without
    // connection the package still works in this browser and the dialog says so.
    void pushRemote(user.id, rows, sentAt).then(ok => {
      if (ok) { try { savePending(window.localStorage, user.id, rows, sentAt, true); } catch { /* stays local */ } }
      else setSendResult(current => current?.status === 'ready' && current.rows === rows ? { ...current, localOnly: true } : current);
    });
  };
  useEffect(() => {
    setSeo({ title: s('seo_title'), description: s('description'), url: 'https://aliviawebapp.com.br/inclinometro' });
    const manifest = document.querySelector('link[rel="manifest"]');
    const prior = manifest?.getAttribute('href');
    manifest?.setAttribute('href', '/inclinometer-manifest.webmanifest');
    return () => { if (prior) manifest?.setAttribute('href', prior); };
  }, [t]);
  useEffect(() => {
    const check = () => setStandalone(window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    check();
    const onPrompt = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', check);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', check); };
  }, []);
  const install = async () => {
    if (!prompt) { setInstallHelp(true); return; }
    await prompt.prompt(); await prompt.userChoice; setPrompt(null);
  };
  return <><main className="min-h-[100dvh] bg-background text-foreground pb-8">
    <header className={`mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 border-b border-border px-5 ${comparison.enabled ? 'py-1' : 'py-3'}`}>
      <Link to="/" aria-label="Aliv.iA"><img src={logo} alt="Aliv.iA" className={`${comparison.enabled ? 'h-7' : 'h-9'} w-auto`} /></Link>
      <div className="flex flex-wrap items-center justify-end gap-1">
        {ready && user && <Button asChild variant="ghost" size="sm" className="gap-2"><Link to="/dashboard"><ArrowLeft className="h-4 w-4 shrink-0" />{t('diagnosis.back_to_dashboard')}</Link></Button>}
        {!standalone && <Button type="button" variant="ghost" size="sm" onClick={() => void install()} className="gap-2"><Download className="h-4 w-4" />{s('shortcut')}</Button>}
      </div>
    </header>
    <div className={`mx-auto max-w-md px-5 ${comparison.enabled ? 'pt-2' : 'pt-5'}`}>
      <div className={`flex flex-wrap items-end justify-between gap-x-2 gap-y-1 ${comparison.enabled ? 'mb-2' : 'mb-5'}`}>
        <h1 className="w-full text-lg font-semibold leading-tight">{s('title')}</h1>
        {ready && (user
          ? <span className="flex items-center gap-1 pb-1 text-xs text-muted-foreground"><CircleCheck className="h-3.5 w-3.5 text-primary" />{s('signed_in')}</span>
          : <Button asChild variant="outline" size="sm" className="shrink-0 gap-1.5"><Link to={signInPath} title={s('sign_in_hint')}><LogIn className="h-4 w-4" />{s('sign_in')}</Link></Button>)}
      </div>
      <div className={`grid grid-cols-2 rounded-lg border border-border ${comparison.enabled ? 'mb-2 p-0.5' : 'mb-4 p-1'}`} role="group" aria-label={s('view')}>
        {([true, false] as const).map(enabled => <Button key={String(enabled)} type="button" size="sm" className={comparison.enabled ? 'h-8' : undefined} variant={comparison.enabled === enabled ? 'secondary' : 'ghost'} aria-pressed={comparison.enabled === enabled} onClick={() => storeComparison({ ...comparison, enabled })}>{s(enabled ? 'view_compare' : 'view_free')}</Button>)}
      </div>
      <Inclinometer onCapture={capture} continuous={comparison.enabled} preset={comparison.enabled ? sensorPreset(comparison.tests[comparison.active]?.label) : null} resetKey={testPick} helpNote={s(comparison.enabled ? 'compare_notice' : 'temporary_notice')} />
      {comparison.enabled && <ComparisonPanel state={comparison} onChange={pickedTest} onRemove={() => { setJustSaved(null); pickedTest(removeTest(comparison)); }} justSaved={justSaved} storageFailed={storageFailed} />}
      {!comparison.enabled && measurements.length > 0 && <section className="mt-5 border-t border-border pt-3" aria-label={s('temporary_title')}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">{s('temporary_title')}</h2>
          <Button type="button" size="icon" variant="ghost" className="shrink-0" aria-label={s('temporary_clear')} title={s('temporary_clear')} onClick={() => storeMeasurements([])}><Trash2 className="h-4 w-4" /></Button>
        </div>
        <SignedCard testId="free-card">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="py-2 font-medium">{s('temporary_time')}</th><th className="py-2 font-medium">{s('mode')}</th><th className="py-2 text-center font-medium">{s('temporary_side')}</th><th className="py-2 text-right font-medium">{s('temporary_value')}</th></tr></thead>
          <tbody>{measurements.map((row, index) => <tr key={`${row.at}-${index}`} className="border-b border-border last:border-b-0"><td className="py-2 tabular-nums">{new Date(row.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</td><td className="py-2">{s(row.mode)}{row.mode === 'inclination' && <span className="block text-xs text-muted-foreground">{s(row.edge)} · {s(row.reference === 'vertical' ? 'vertical' : 'from_zero')}</span>}</td><td className="py-1 text-center"><div role="group" aria-label={s('temporary_side')} className="inline-flex overflow-hidden rounded-md border border-border">{(['left', 'right'] as const).map(side => <button key={side} type="button" aria-pressed={row.side === side} aria-label={s(`temporary_side_${side}`)} title={s(`temporary_side_${side}`)} onClick={() => storeMeasurements(setMeasurementSide(measurements, index, side))} className={`h-9 w-9 text-xs font-semibold transition-colors ${row.side === side ? 'bg-primary text-primary-foreground' : 'bg-background text-muted-foreground hover:bg-muted'}`}>{s(`temporary_side_${side}_short`)}</button>)}</div></td><td className="py-2 text-right font-mono font-medium tabular-nums">{row.degrees}<span className="text-primary">°</span></td></tr>)}</tbody>
        </table>
        </SignedCard>
        {storageFailed && <p role="status" className="mt-1 text-xs text-muted-foreground">{s('temporary_unavailable')}</p>}
      </section>}
      <div className="mt-6 border-t border-border pt-4 space-y-2">
        <Button type="button" variant="outline" className="w-full justify-between gap-2 h-auto min-h-11 py-3 text-left whitespace-normal" onClick={send}><span className="flex items-center gap-2"><Save className="h-4 w-4 shrink-0" />{s(user ? 'send_signed_in' : 'save')}</span>{user ? <ArrowRight className="h-4 w-4 shrink-0 text-primary" /> : <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />}</Button>
        <Button type="button" variant="outline" className="w-full justify-between gap-2 h-auto min-h-11 py-3 text-left whitespace-normal" onClick={() => setGate(true)}><span className="flex items-center gap-2"><TrendingUp className="h-4 w-4 shrink-0" />{s(user ? 'report_signed_in' : 'report')}</span>{user ? <ArrowRight className="h-4 w-4 shrink-0 text-primary" /> : <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />}</Button>
        <p className="pt-2 text-xs text-muted-foreground leading-relaxed">{s('caution')}</p>
      </div>
    </div>
    <Dialog open={gate} onOpenChange={setGate}><DialogContent><DialogTitle>{s(user ? 'gate_title_signed_in' : 'gate_title')}</DialogTitle><DialogDescription>{s(user ? 'gate_description_signed_in' : 'gate_description')}</DialogDescription>
      <Button asChild className="gap-2 h-auto min-h-11 whitespace-normal"><Link to={user ? '/dashboard' : '/profissionais?source=inclinometro'}>{s(user ? 'dashboard' : 'trial')}<ArrowRight className="h-4 w-4 shrink-0" /></Link></Button>
      {user
        ? <Button asChild variant="outline"><Link to="/profissionais?source=inclinometro">{s('plans')}</Link></Button>
        : <Button asChild variant="outline" className="gap-2 h-auto min-h-11 whitespace-normal"><Link to={signInPath}><LogIn className="h-4 w-4 shrink-0" />{s('gate_sign_in')}</Link></Button>}
    </DialogContent></Dialog>
    <Dialog open={sendResult != null} onOpenChange={(open) => { if (!open) setSendResult(null); }}><DialogContent>
      <DialogTitle>{s(sendResult?.status === 'ready' ? 'send_ready_title' : sendResult?.status === 'failed' ? 'send_failed_title' : 'send_empty_title')}</DialogTitle>
      <DialogDescription className="leading-relaxed">{s(sendResult?.status === 'ready' ? 'send_ready_description' : sendResult?.status === 'failed' ? 'send_failed' : comparison.enabled ? 'send_empty_compare' : 'send_empty_free')}</DialogDescription>
      {sendResult?.status === 'ready' && <>
        <PendingRowsList rows={sendResult.rows} nameOf={row => row.label ? s(`test_full_${row.label}`) : s('pull_unnamed')} leftShort={s('temporary_side_left_short')} rightShort={s('temporary_side_right_short')} />
        {sendResult.localOnly && <p role="status" className="text-xs text-destructive">{s('send_local_only')}</p>}
        {sendResult.unassigned > 0 && <p className="text-xs text-muted-foreground">{s('send_unassigned').replace('{{count}}', String(sendResult.unassigned))}</p>}
        <Button asChild className="gap-2 h-auto min-h-11 whitespace-normal"><Link to={PATIENT_LIST_PATH}>{s('patients')}<ArrowRight className="h-4 w-4 shrink-0" /></Link></Button>
      </>}
      <Button type="button" variant="outline" onClick={() => setSendResult(null)}>{s('send_continue')}</Button>
    </DialogContent></Dialog>
    <Dialog open={installHelp} onOpenChange={setInstallHelp}><DialogContent><DialogTitle>{s('shortcut')}</DialogTitle><DialogDescription className="whitespace-pre-line leading-relaxed">{s('install_help')}</DialogDescription></DialogContent></Dialog>
  </main>
    {!standalone && <Footer />}
  </>;
}
