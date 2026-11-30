import { useEffect, useRef, useState } from 'react';
import { sensorAngle, smoothAngle, stableWindow, wrapDegrees, type ContactEdge, type MeasurementMode } from '@/lib/inclinometer';

type MotionConstructor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
type Status = 'idle' | 'requesting' | 'listening' | 'denied' | 'unavailable' | 'paused';
// Remembers only that this device already delivered sensor readings, so the next opening can try to start without a tap.
const GRANTED_KEY = 'alivia:inclinometer:sensor-granted';
const wasGranted = () => { try { return localStorage.getItem(GRANTED_KEY) === '1'; } catch { return false; } };
const rememberGranted = (granted: boolean) => { try { if (granted) localStorage.setItem(GRANTED_KEY, '1'); else localStorage.removeItem(GRANTED_KEY); } catch { /* storage blocked */ } };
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
  // True while a start nobody tapped for (reopening, returning to the app) has not produced a reading yet.
  const quiet = useRef(false);
  const confirmed = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const reset = () => { setZero(null); setHeld(null); setPeak(0); setAngle(null); setStable(false); reading.current = null; samples.current = []; };
  useEffect(reset, [mode, edge]);
  const activate = async () => {
    reset();
    quiet.current = false;
    if (!window.isSecureContext || typeof DeviceOrientationEvent === 'undefined') { setStatus('unavailable'); return; }
    setStatus('requesting');
    try {
      const ctor = DeviceOrientationEvent as MotionConstructor;
      // Called in the tap handler, before any unrelated await (Safari requirement).
      const permission = ctor.requestPermission ? await ctor.requestPermission() : 'granted';
      if (mounted.current) setStatus(permission === 'granted' ? 'listening' : 'denied');
    } catch { if (mounted.current) setStatus('denied'); }
  };
  // Reopening: when this device already granted the sensors, try once without a tap. Safari answers from the
  // permission it still holds and refuses silently otherwise, so a failure just leaves the activate button.
  useEffect(() => {
    if (!wasGranted() || !window.isSecureContext || typeof DeviceOrientationEvent === 'undefined') return;
    let cancelled = false;
    void (async () => {
      try {
        const ctor = DeviceOrientationEvent as MotionConstructor;
        const permission = ctor.requestPermission ? await ctor.requestPermission() : 'granted';
        if (cancelled) return;
        if (permission !== 'granted') { rememberGranted(false); return; }
        quiet.current = true;
        setStatus(current => current === 'idle' ? 'listening' : current);
      } catch { /* no permission held for this visit: wait for the tap */ }
    })();
    return () => { cancelled = true; };
  }, []);
  // Returning to the app: the permission is still valid for the open page, so listening restarts by itself.
  useEffect(() => {
    if (status !== 'paused') return;
    const restart = () => {
      if (document.visibilityState !== 'visible') return;
      quiet.current = true;
      setStatus('listening');
    };
    document.addEventListener('visibilitychange', restart);
    window.addEventListener('pageshow', restart);
    window.addEventListener('focus', restart);
    return () => {
      document.removeEventListener('visibilitychange', restart);
      window.removeEventListener('pageshow', restart);
      window.removeEventListener('focus', restart);
    };
  }, [status]);
  useEffect(() => {
    if (status !== 'listening') return;
    let lastEvent = performance.now();
    const receive = (event: DeviceOrientationEvent) => {
      if (latestHeld.current != null || document.visibilityState !== 'visible') return;
      const now = performance.now(); lastEvent = now;
      const raw = sensorAngle(event, mode, edge);
      if (raw == null) { reading.current = null; samples.current = []; setAngle(null); setStable(false); return; }
      if (!confirmed.current) { confirmed.current = true; rememberGranted(true); }
      quiet.current = false;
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
      if (performance.now() - lastEvent > 3000) {
        // An automatic start that got no reading falls back to the activate button instead of an error.
        if (quiet.current) { quiet.current = false; rememberGranted(false); setStatus('idle'); } else setStatus('unavailable');
        reset();
      }
      else if (reading.current && performance.now() - reading.current.at > 800) { setStable(false); setAngle(null); }
    }, 300);
    const pause = () => {
      reading.current = null; samples.current = []; setAngle(null); setStable(false);
      // The inclination zero is referenced to gravity and survives backgrounding; the rotation reference can
      // restart with the sensor, so that zero is discarded and must be taken again.
      if (mode === 'rotation') { setZero(null); setPeak(0); }
      setStatus('paused');
    };
    const onVisibility = () => { if (document.visibilityState !== 'visible') pause(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    // No blur listener: iOS fires it for the notification shade and system prompts while readings keep flowing.
    document.addEventListener('freeze', pause);
    const onOrientation = () => { reset(); };
    window.addEventListener('orientationchange', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', receive); clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', pause);
      document.removeEventListener('freeze', pause);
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
