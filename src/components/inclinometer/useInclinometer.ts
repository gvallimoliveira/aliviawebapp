import { useEffect, useRef, useState } from 'react';
import { sensorAngle, smoothAngle, stableWindow, wrapDegrees, type ContactEdge, type MeasurementMode } from '@/lib/inclinometer';

type MotionConstructor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
type Status = 'idle' | 'requesting' | 'listening' | 'denied' | 'unavailable' | 'paused';
export function useInclinometer(mode: MeasurementMode, edge: ContactEdge) {
  const [status, setStatus] = useState<Status>('idle');
  const [angle, setAngle] = useState<number | null>(null);
  const [stable, setStable] = useState(false);
  const [zero, setZero] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [peak, setPeak] = useState(0);
  const reading = useRef<{ value: number; at: number } | null>(null);
  const samples = useRef<{ value: number; at: number }[]>([]);
  const latestZero = useRef(zero); latestZero.current = zero;
  const latestHeld = useRef(held); latestHeld.current = held;
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const reset = () => { setZero(null); setHeld(null); setPeak(0); setAngle(null); setStable(false); reading.current = null; samples.current = []; };
  useEffect(reset, [mode, edge]);
  const activate = async () => {
    reset();
    if (!window.isSecureContext || typeof DeviceOrientationEvent === 'undefined') { setStatus('unavailable'); return; }
    setStatus('requesting');
    try {
      const ctor = DeviceOrientationEvent as MotionConstructor;
      // Called in the tap handler, before any unrelated await (Safari requirement).
      const permission = ctor.requestPermission ? await ctor.requestPermission() : 'granted';
      if (mounted.current) setStatus(permission === 'granted' ? 'listening' : 'denied');
    } catch { if (mounted.current) setStatus('denied'); }
  };
  useEffect(() => {
    if (status !== 'listening') return;
    let lastEvent = performance.now();
    const receive = (event: DeviceOrientationEvent) => {
      if (latestHeld.current != null || document.visibilityState !== 'visible') return;
      const now = performance.now(); lastEvent = now;
      const raw = sensorAngle(event, mode, edge);
      if (raw == null) { reading.current = null; samples.current = []; setAngle(null); setStable(false); return; }
      const prior = reading.current;
      const filtered = prior ? smoothAngle(prior.value, raw, now - prior.at) : raw;
      reading.current = { value: filtered, at: now };
      // Stability uses raw sensor values, not a filter that can mask a moving phone.
      samples.current = [...samples.current.filter(s => now - s.at <= 1000), { value: raw, at: now }];
      setStable(stableWindow(samples.current, now));
      setAngle(filtered);
      if (latestZero.current != null) setPeak(p => Math.max(p, Math.abs(wrapDegrees(filtered - latestZero.current))));
    };
    window.addEventListener('deviceorientation', receive);
    const timer = window.setInterval(() => {
      if (latestHeld.current != null) return;
      if (performance.now() - lastEvent > 3000) { setStatus('unavailable'); reset(); }
      else if (reading.current && performance.now() - reading.current.at > 800) { setStable(false); setAngle(null); }
    }, 300);
    const pause = () => {
      if (latestHeld.current == null) reset();
      setStatus('paused');
    };
    const onVisibility = () => { if (document.visibilityState !== 'visible') pause(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    window.addEventListener('blur', pause);
    document.addEventListener('freeze', pause);
    const onOrientation = () => { reset(); };
    window.addEventListener('orientationchange', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', receive); clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', pause);
      window.removeEventListener('blur', pause); document.removeEventListener('freeze', pause);
      window.removeEventListener('orientationchange', onOrientation);
    };
  }, [status, mode, edge]);
  useEffect(() => {
    if (status !== 'listening') return;
    let cancelled = false;
    let lock: WakeLockSentinel | undefined;
    void navigator.wakeLock?.request('screen').then(acquired => {
      if (cancelled) void acquired.release().catch(() => {}); else lock = acquired;
    }).catch(() => {});
    return () => { cancelled = true; void lock?.release().catch(() => {}); };
  }, [status]);
  const fresh = reading.current != null && performance.now() - reading.current.at < 800;
  // A live preview must remain visible before tare; only calibrated readings can be held/applied.
  return { status, angle: held ?? (angle != null ? wrapDegrees(angle - (zero ?? 0)) : null), calibrated: zero != null, held, peak, stable,
    canZero: status === 'listening' && stable && fresh && held == null,
    canHold: status === 'listening' && fresh && zero != null && held == null,
    activate,
    tare: () => { if (!stable || !fresh || angle == null) return; setZero(angle); setPeak(0); },
    hold: () => {
      const current = reading.current;
      // A tap can move the phone: stability is mandatory at tare, not at capture.
      if (status !== 'listening' || current == null || performance.now() - current.at >= 800 || latestZero.current == null || latestHeld.current != null) return null;
      const captured = wrapDegrees(current.value - latestZero.current);
      latestHeld.current = captured;
      setHeld(captured);
      return captured;
    },
    resume: () => { if (status !== 'listening') { void activate(); return; } setHeld(null); setStable(false); reading.current = null; samples.current = []; },
  };
}
