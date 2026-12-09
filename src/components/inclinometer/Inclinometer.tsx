import { useState } from 'react';
import { Crosshair, Pause, Play, Copy, Gauge, Hash, Smartphone, RotateCw, RotateCcw, Info, Check, ArrowDownToLine, ArrowLeftRight, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInclinometer } from './useInclinometer';
import { PLANE_LOCK_ENABLED, roundMeasurement, type MeasurementMode, type ContactEdge, type PlaneMode } from '@/lib/inclinometer';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { TemporaryMeasurement } from './temporaryMeasurements';

// continuous: Hold records the capture and keeps reading, so consecutive captures need no Continue tap.
export default function Inclinometer({ onApply, onCapture, targetLabel, continuous = false }: { onApply?: (degrees: number) => void; onCapture?: (measurement: TemporaryMeasurement) => void; targetLabel?: string; continuous?: boolean }) {
  const { t } = useLanguage();
  const s = (key: string) => t(`inclinometer.${key}`);
  const [mode, setMode] = useState<MeasurementMode>('inclination');
  const [edge, setEdge] = useState<ContactEdge>('long');
  const [display, setDisplay] = useState<'digital' | 'analog'>('digital');
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [planeMode, setPlaneMode] = useState<PlaneMode>('auto');
  const sensor = useInclinometer(mode, edge, planeMode);
  const shownPlane = planeMode === 'auto' ? sensor.lockedPlane : planeMode;
  const value = sensor.angle == null ? null : roundMeasurement(sensor.angle);
  const active = sensor.status === 'listening';
  const usableHeld = sensor.held != null;
  const needsNeutral = mode === 'rotation' && !sensor.calibrated && !usableHeld;
  // Soft green outline only while a live reading is actually stable.
  const liveStable = active && !usableHeld && sensor.stable && sensor.angle != null;
  const freeze = () => {
    const captured = sensor.hold(continuous);
    if (captured != null) onCapture?.({ degrees: roundMeasurement(captured.degrees), mode, edge, reference: captured.reference, at: Date.now() });
  };
  const copy = async () => {
    if (value == null) return;
    try { await navigator.clipboard.writeText(`${value}°`); setCopied(true); window.setTimeout(() => setCopied(false), 2000); }
    catch { setHelp(true); }
  };
  return <section className={continuous ? 'space-y-1' : 'space-y-4'} aria-label={s('title')}>
    {targetLabel && <p className="text-sm font-medium text-primary break-words">{targetLabel}</p>}
    <div className="flex items-center justify-between gap-2">
      <div className="flex rounded-lg border border-border p-1" role="group" aria-label={s('mode')}>
        {(['inclination', 'rotation'] as const).map(m => <Button key={m} type="button" size="sm" variant={mode === m ? 'secondary' : 'ghost'} aria-pressed={mode === m} onClick={() => setMode(m)} className="gap-1.5 px-2.5">
          {m === 'inclination' ? <Smartphone className="h-4 w-4" /> : <RotateCw className="h-4 w-4" />}{s(m)}
        </Button>)}
      </div>
      <div className="flex gap-1">
        <Button type="button" size="icon" variant="ghost" title={s(display === 'digital' ? 'analog' : 'digital')} aria-label={s(display === 'digital' ? 'analog' : 'digital')} onClick={() => setDisplay(display === 'digital' ? 'analog' : 'digital')}>{display === 'digital' ? <Gauge className="h-5 w-5" /> : <Hash className="h-5 w-5" />}</Button>
        <Button type="button" size="icon" variant="ghost" title={s('help')} aria-label={s('help')} onClick={() => setHelp(true)}><Info className="h-5 w-5" /></Button>
      </div>
    </div>
    {mode === 'rotation' && <p className="text-center text-xs text-muted-foreground">{s('rotation_hint')}</p>}
    <div data-testid="inclinometer-face" data-stable={liveStable ? 'true' : 'false'} className={cn('inclinometer-face relative flex min-h-[230px] flex-col items-center justify-center overflow-hidden rounded-lg border bg-card py-5 transition-[border-color,box-shadow] duration-300', liveStable ? 'border-primary/70 shadow-[0_0_0_4px_hsl(var(--primary)/0.16)]' : 'border-border')} aria-live="off">
      <div className="absolute left-4 top-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className={cn('h-2 w-2 rounded-full', usableHeld ? 'bg-primary' : sensor.stable ? 'bg-primary' : 'bg-muted-foreground/40')} />
        {s(usableHeld ? 'held' : sensor.stable ? 'stable' : active ? sensor.angle == null ? 'position' : sensor.away ? 'off_plane' : 'moving' : 'waiting')}
      </div>
      {mode === 'inclination' && <button type="button" data-testid="edge-toggle" aria-label={`${s('edge')}: ${s(edge)}. ${s('edge_switch')}`} title={s('edge_switch')} onClick={() => setEdge(edge === 'long' ? 'short' : 'long')} className="absolute right-2 top-1.5 flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Smartphone className={cn('h-3.5 w-3.5 transition-transform', edge === 'short' && 'rotate-90')} />{s(edge)}<ArrowLeftRight className="h-3 w-3 text-muted-foreground" />
      </button>}
      {PLANE_LOCK_ENABLED && mode === 'inclination' && <button type="button" data-testid="plane-toggle" data-plane-mode={planeMode} data-plane={shownPlane ?? ''} aria-label={`${s('plane')}: ${s(`plane_${shownPlane ?? 'auto'}`)}${planeMode === 'auto' && shownPlane ? ` (${s('plane_auto')})` : ''}. ${s('plane_switch')}`} title={s('plane_switch')} onClick={() => setPlaneMode(planeMode === 'auto' ? 'depth' : planeMode === 'depth' ? 'screen' : 'auto')} className={cn('absolute right-2 top-11 flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', shownPlane ? 'border-primary/50 bg-background text-primary' : 'border-border bg-background text-muted-foreground')}>
        {shownPlane && <Lock className="h-3 w-3" />}{s(`plane_${shownPlane ?? 'auto'}`)}
      </button>}
      {display === 'analog' ? <svg viewBox="0 0 300 190" className="h-[175px] w-[280px] max-w-full text-primary" role="img" aria-label={s('analog')}>
        <path d="M 30 155 A 120 120 0 0 1 270 155" fill="none" stroke="hsl(var(--border))" strokeWidth="9" />
        {Array.from({ length: 19 }, (_, i) => { const a = Math.PI - i * Math.PI / 18; return <line key={i} x1={150 + Math.cos(a) * 110} y1={155 - Math.sin(a) * 110} x2={150 + Math.cos(a) * (i % 3 === 0 ? 96 : 103)} y2={155 - Math.sin(a) * (i % 3 === 0 ? 96 : 103)} stroke="currentColor" strokeWidth={i % 3 === 0 ? 2 : 1} />; })}
        {[0, 30, 60, 90, 120, 150, 180].map(v => { const a = Math.PI - v * Math.PI / 180; return <text key={v} x={150 + Math.cos(a) * 80} y={159 - Math.sin(a) * 80} textAnchor="middle" fontSize="11" fill="hsl(var(--muted-foreground))">{v}</text>; })}
        {value != null && !needsNeutral && <line x1="150" y1="155" x2={150 - Math.cos(value * Math.PI / 180) * 105} y2={155 - Math.sin(value * Math.PI / 180) * 105} stroke="currentColor" strokeWidth="3" strokeLinecap="round" />}
        <circle cx="150" cy="155" r="6" fill="currentColor" />
      </svg> : null}
      <div className={cn('font-mono font-medium tabular-nums leading-none text-foreground', display === 'digital' ? 'text-7xl sm:text-8xl' : 'text-4xl')} data-testid="angle-reading">{value == null || needsNeutral ? '—' : value}<span className="text-primary">°</span></div>
      <p className="mt-3 text-xs text-muted-foreground">{needsNeutral ? s('neutral_pending') : mode === 'rotation' && !usableHeld ? s('neutral_ready') : sensor.reference === 'vertical' ? s('vertical') : active && !sensor.calibrated ? s('uncalibrated') : <>{s('peak')}: {Math.round(sensor.peak)}°</>}</p>
    </div>
    {mode === 'rotation' && !usableHeld && <p role="status" data-testid="rotation-step" className="rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm font-medium text-foreground">{s(needsNeutral ? 'neutral_step' : 'rotation_measure_step')}</p>}
    {!active && !usableHeld ? <div className="space-y-2">
      {sensor.status !== 'idle' && <p role="status" className="text-center text-sm text-muted-foreground">{s(sensor.status)}</p>}
      <Button type="button" className="w-full gap-2 h-12" disabled={sensor.status === 'requesting'} onClick={() => void sensor.activate()}><Smartphone className="h-5 w-5" />{s('activate')}</Button>
    </div> : <div className="grid grid-cols-[3rem_1fr_1fr] gap-2">
      <Button type="button" variant="outline" size="icon" className="h-12 w-12" data-testid="reset-reference" disabled={!sensor.canReset} aria-label={s('reset')} title={s('reset')} onClick={sensor.clear}><RotateCcw className="h-5 w-5" /></Button>
      <Button type="button" variant={needsNeutral ? 'default' : 'outline'} className="h-12 gap-2 px-2" disabled={!sensor.canZero} onClick={sensor.tare}><Crosshair className="h-5 w-5" />{needsNeutral ? `1. ${s('zero')}` : s('zero')}</Button>
      <Button type="button" variant={needsNeutral ? 'outline' : 'default'} className="h-12 gap-2 px-2" disabled={!usableHeld && !sensor.canHold} onClick={usableHeld ? sensor.resume : freeze}>{usableHeld ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}{mode === 'rotation' && !usableHeld ? `2. ${s('hold')}` : s(usableHeld ? 'resume' : 'hold')}</Button>
    </div>}
    {active && sensor.away && <p role="status" data-testid="off-plane-hint" className="text-center text-xs text-muted-foreground">{s('off_plane_hint')}</p>}
    {active && mode !== 'rotation' && !sensor.away && !usableHeld && !(continuous && sensor.angle != null) && <p className="text-center text-xs text-muted-foreground">{s(sensor.angle == null ? 'position_hint' : !sensor.calibrated ? 'free_hint' : 'hold_hint')}</p>}
    {usableHeld && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={() => void copy()} className="flex-1 gap-2">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{s(copied ? 'copied' : 'copy')}</Button>
      {onApply && <Button type="button" className="flex-1 gap-2" onClick={() => { if (value != null) onApply(value); }}><ArrowDownToLine className="h-4 w-4" />{s('apply')}</Button>}
    </div>}
    <Dialog open={help} onOpenChange={setHelp}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogTitle>{s('help')}</DialogTitle><DialogDescription className="whitespace-pre-line leading-relaxed">{s('instructions')}</DialogDescription></DialogContent></Dialog>
  </section>;
}
