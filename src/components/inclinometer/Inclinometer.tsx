import { useEffect, useRef, useState } from 'react';
import { Crosshair, Pause, Play, Copy, Settings, Smartphone, RotateCcw, Info, Check, ArrowDownToLine, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useInclinometer } from './useInclinometer';
import { PLANE_LOCK_ENABLED, roundMeasurement, type MeasurementMode, type ContactEdge, type PlaneMode } from '@/lib/inclinometer';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import type { TemporaryMeasurement } from './temporaryMeasurements';
import type { SensorPreset } from './comparisonTests';

// One row of mutually exclusive options in the settings panel.
function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void }) {
  return <div className="space-y-1.5">
    <p className="text-xs font-medium text-muted-foreground">{label}</p>
    <div role="group" aria-label={label} className="grid gap-1 rounded-lg border border-border p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(option => <Button key={option.value} type="button" size="sm" variant={value === option.value ? 'secondary' : 'ghost'} aria-pressed={value === option.value} onClick={() => onChange(option.value)} className="h-9 px-1.5 text-xs">{option.label}</Button>)}
    </div>
  </div>;
}

// continuous: Hold records the capture and keeps reading, so consecutive captures need no Continue tap.
// preset: the measurement type (and, where set, the edge) of the test in use; Settings can still change it.
// resetKey: changes when the examiner picks another test; the sensor goes to that test's preset or back to the default.
// helpNote: extra line for the help dialog, so the measuring screen carries no explanatory paragraph.
export default function Inclinometer({ onApply, onCapture, targetLabel, continuous = false, preset = null, resetKey, helpNote }: { onApply?: (degrees: number) => void; onCapture?: (measurement: TemporaryMeasurement) => void; targetLabel?: string; continuous?: boolean; preset?: SensorPreset | null; resetKey?: number; helpNote?: string }) {
  const { t } = useLanguage();
  const s = (key: string) => t(`inclinometer.${key}`);
  const [mode, setMode] = useState<MeasurementMode>(preset?.mode ?? 'inclination');
  const [edge, setEdge] = useState<ContactEdge>(preset?.edge ?? 'long');
  const [display, setDisplay] = useState<'digital' | 'analog'>('digital');
  const [help, setHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  const [planeMode, setPlaneMode] = useState<PlaneMode>('auto');
  // Follows the test only when its preset changes, so a manual choice survives captures and equal tests.
  const presetMode = preset?.mode, presetEdge = preset?.edge;
  useEffect(() => {
    if (!presetMode) return;
    setMode(presetMode);
    if (presetEdge) setEdge(presetEdge);
  }, [presetMode, presetEdge]);
  // Picking another test never inherits the previous test's manual settings: preset, or the default method.
  const firstKey = useRef(resetKey);
  useEffect(() => {
    if (resetKey === firstKey.current) return;
    firstKey.current = undefined;
    setMode(presetMode ?? 'inclination'); setEdge(presetEdge ?? 'long'); setPlaneMode('auto');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the preset of the test just picked
  }, [resetKey]);
  const horizontal = mode === 'inclination' && preset?.reference === 'horizontal';
  const sensor = useInclinometer(mode, edge, planeMode, horizontal ? 'horizontal' : 'vertical');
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
      {/* What the tool is measuring now: decided by the test, changed only in Settings. */}
      <p data-testid="mode-summary" className="flex min-w-0 items-center gap-1 truncate text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{s(mode)}</span>
        {mode === 'inclination' && <span className="truncate">· {horizontal ? s('horizontal') : `${s(edge)}${PLANE_LOCK_ENABLED && shownPlane ? ` · ${s(`plane_${shownPlane}`)}` : ''}`}</span>}
        {mode === 'inclination' && !horizontal && PLANE_LOCK_ENABLED && shownPlane && <Lock className="h-3 w-3 shrink-0 text-primary" aria-hidden />}
      </p>
      <div className="flex shrink-0 gap-1">
        <Button type="button" size="icon" variant="ghost" title={s('settings')} aria-label={s('settings')} onClick={() => setSettings(true)}><Settings className="h-5 w-5" /></Button>
        <Button type="button" size="icon" variant="ghost" title={s('help')} aria-label={s('help')} onClick={() => setHelp(true)}><Info className="h-5 w-5" /></Button>
      </div>
    </div>
    {mode === 'rotation' && <p className="text-center text-xs text-muted-foreground">{s('rotation_hint')}</p>}
    <div data-testid="inclinometer-face" data-stable={liveStable ? 'true' : 'false'} className={cn('inclinometer-face relative flex min-h-[230px] flex-col items-center justify-center overflow-hidden rounded-lg border bg-card py-5 transition-[border-color,box-shadow] duration-300', liveStable ? 'border-primary/70 shadow-[0_0_0_4px_hsl(var(--primary)/0.16)]' : 'border-border')} aria-live="off">
      <div className="absolute left-4 top-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className={cn('h-2 w-2 rounded-full', usableHeld ? 'bg-primary' : sensor.stable ? 'bg-primary' : 'bg-muted-foreground/40')} />
        {s(usableHeld ? 'held' : sensor.stable ? 'stable' : active ? sensor.angle == null ? 'position' : sensor.away ? 'off_plane' : 'moving' : 'waiting')}
      </div>
      {display === 'analog' ? <svg viewBox="0 0 300 190" className="h-[175px] w-[280px] max-w-full text-primary" role="img" aria-label={s('analog')}>
        <path d="M 30 155 A 120 120 0 0 1 270 155" fill="none" stroke="hsl(var(--border))" strokeWidth="9" />
        {Array.from({ length: 19 }, (_, i) => { const a = Math.PI - i * Math.PI / 18; return <line key={i} x1={150 + Math.cos(a) * 110} y1={155 - Math.sin(a) * 110} x2={150 + Math.cos(a) * (i % 3 === 0 ? 96 : 103)} y2={155 - Math.sin(a) * (i % 3 === 0 ? 96 : 103)} stroke="currentColor" strokeWidth={i % 3 === 0 ? 2 : 1} />; })}
        {[0, 30, 60, 90, 120, 150, 180].map(v => { const a = Math.PI - v * Math.PI / 180; return <text key={v} x={150 + Math.cos(a) * 80} y={159 - Math.sin(a) * 80} textAnchor="middle" fontSize="11" fill="hsl(var(--muted-foreground))">{v}</text>; })}
        {value != null && !needsNeutral && <line x1="150" y1="155" x2={150 - Math.cos(value * Math.PI / 180) * 105} y2={155 - Math.sin(value * Math.PI / 180) * 105} stroke="currentColor" strokeWidth="3" strokeLinecap="round" />}
        <circle cx="150" cy="155" r="6" fill="currentColor" />
      </svg> : null}
      <div className={cn('font-mono font-medium tabular-nums leading-none text-foreground', display === 'digital' ? 'text-7xl sm:text-8xl' : 'text-4xl')} data-testid="angle-reading">{value == null || needsNeutral ? '—' : value}<span className="text-primary">°</span></div>
      <p className="mt-3 text-xs text-muted-foreground">{needsNeutral ? s('neutral_pending') : mode === 'rotation' && !usableHeld ? s('neutral_ready') : sensor.reference === 'vertical' || sensor.reference === 'horizontal' ? s(sensor.reference) : active && !sensor.calibrated ? s('uncalibrated') : <>{s('peak')}: {Math.round(sensor.peak)}°</>}</p>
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
    {active && mode !== 'rotation' && !sensor.away && !usableHeld && !(continuous && sensor.angle != null) && <p className="text-center text-xs text-muted-foreground">{s(sensor.angle == null ? 'position_hint' : !sensor.calibrated ? horizontal ? 'horizontal_free_hint' : 'free_hint' : 'hold_hint')}</p>}
    {usableHeld && <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" onClick={() => void copy()} className="flex-1 gap-2">{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{s(copied ? 'copied' : 'copy')}</Button>
      {onApply && <Button type="button" className="flex-1 gap-2" onClick={() => { if (value != null) onApply(value); }}><ArrowDownToLine className="h-4 w-4" />{s('apply')}</Button>}
    </div>}
    <Dialog open={help} onOpenChange={setHelp}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogTitle>{s('help')}</DialogTitle><DialogDescription className="whitespace-pre-line leading-relaxed">{preset?.reference === 'horizontal' ? `${s('instructions')}\n\n${s('kept_help')}` : helpNote ? `${s('instructions')}\n\n${helpNote}` : s('instructions')}</DialogDescription></DialogContent></Dialog>
    <Dialog open={settings} onOpenChange={setSettings}><DialogContent data-testid="inclinometer-settings" className="max-h-[85dvh] w-[calc(100%-1rem)] overflow-y-auto p-4 sm:p-6">
      <DialogTitle>{s('settings')}</DialogTitle>
      <DialogDescription>{s('settings_hint')}</DialogDescription>
      <div className="space-y-3">
        <Choice<MeasurementMode> label={s('mode')} value={mode} onChange={setMode} options={[{ value: 'inclination', label: s('inclination') }, { value: 'rotation', label: s('rotation') }]} />
        {mode === 'inclination' && !horizontal && <Choice<ContactEdge> label={s('edge')} value={edge} onChange={setEdge} options={[{ value: 'long', label: s('long') }, { value: 'short', label: s('short') }]} />}
        {PLANE_LOCK_ENABLED && mode === 'inclination' && !horizontal && <Choice<PlaneMode> label={s('plane')} value={planeMode} onChange={setPlaneMode} options={[{ value: 'auto', label: s('plane_auto') }, { value: 'depth', label: s('plane_depth') }, { value: 'screen', label: s('plane_screen') }]} />}
        <Choice<'digital' | 'analog'> label={s('display')} value={display} onChange={setDisplay} options={[{ value: 'digital', label: s('display_digital') }, { value: 'analog', label: s('display_analog') }]} />
      </div>
      <Button type="button" onClick={() => setSettings(false)}>{s('settings_done')}</Button>
    </DialogContent></Dialog>
  </section>;
}
