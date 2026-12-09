import { useEffect, useRef, useState } from 'react';
import { PLANE_LOCK_ENABLED, dominantPlane, lockPlane, movementPlane, offPlane, sensorAngle, smoothAngle, stableWindow, tiltState, verticalInclination, wrapDegrees, type ContactEdge, type MeasurementMode, type PlaneMode, type TiltPlane, type TiltState } from '@/lib/inclinometer';

type MotionConstructor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
type Status = 'idle' | 'requesting' | 'listening' | 'denied' | 'unavailable' | 'paused';
export type MeasurementReference = 'zero' | 'vertical' | 'horizontal';
export type GravityReference = 'vertical' | 'horizontal';
// A tap on Zero moves the phone: the zero uses the last stable reading from just before the tap.
const STABLE_GRACE_MS = 1500;
// Remembers only that this device already delivered sensor readings, so the next opening can try to start without a tap.
const GRANTED_KEY = 'alivia:inclinometer:sensor-granted';
const wasGranted = () => { try { return localStorage.getItem(GRANTED_KEY) === '1'; } catch { return false; } };
const rememberGranted = (granted: boolean) => { try { if (granted) localStorage.setItem(GRANTED_KEY, '1'); else localStorage.removeItem(GRANTED_KEY); } catch { /* storage blocked */ } };
export function useInclinometer(mode: MeasurementMode, edge: ContactEdge, planeMode: PlaneMode = 'auto', gravityReference: GravityReference = 'vertical') {
  // A plane fixed by the examiner reads the projection in that plane even without a zero.
  const forced = PLANE_LOCK_ENABLED && mode === 'inclination' && planeMode !== 'auto';
  const [status, setStatus] = useState<Status>('idle');
  const [angle, setAngle] = useState<number | null>(null);
  const [stable, setStable] = useState(false);
  const [zero, setZero] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [heldReference, setHeldReference] = useState<MeasurementReference | null>(null);
  const [peak, setPeak] = useState(0);
  const reading = useRef<{ value: number; vertical: number | null; at: number } | null>(null);
  const samples = useRef<{ value: number; at: number }[]>([]);
  const lastStable = useRef<{ value: number; at: number; tilt: TiltState | null } | null>(null);
  // Inclination follows the edge in the plane it is tilting in: through the screen or sideways within it.
  const plane = useRef<TiltPlane>('depth');
  const zeroTilt = useRef<TiltState | null>(null);
  // Auto lock: after a zero the first clear movement picks the plane, which then stays until the next zero.
  const locked = useRef(false);
  const [lockedPlane, setLockedPlane] = useState<TiltPlane | null>(null);
  // Off the measurement plane (phone tilted to read the screen): the last valid number stays on the display.
  const parked = useRef(false);
  const [away, setAway] = useState(false);
  const latestZero = useRef(zero); latestZero.current = zero;
  const latestHeld = useRef(held); latestHeld.current = held;
  const mounted = useRef(true);
  // True while a start nobody tapped for (reopening, returning to the app) has not produced a reading yet.
  const quiet = useRef(false);
  const confirmed = useRef(false);
  // True from a tap on Activate until a reading arrives: only that silence is reported as an error.
  const tapped = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const reset = () => { plane.current = 'depth'; zeroTilt.current = null; locked.current = false; parked.current = false; setAway(false); setLockedPlane(null); setZero(null); setHeld(null); setHeldReference(null); setPeak(0); setAngle(null); setStable(false); reading.current = null; samples.current = []; lastStable.current = null; };
  useEffect(reset, [mode, edge, planeMode, gravityReference]);
  const activate = async () => {
    reset();
    quiet.current = false;
    tapped.current = true;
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
      const tilt = mode === 'inclination' ? tiltState(event, edge) : null;
      const horizontal = mode === 'inclination' && gravityReference === 'horizontal';
      if (tilt && !horizontal) {
        let next = plane.current;
        if (!PLANE_LOCK_ENABLED) next = zeroTilt.current ? movementPlane(tilt, zeroTilt.current, plane.current) : dominantPlane(tilt, plane.current);
        else if (planeMode !== 'auto') next = planeMode;
        else if (!zeroTilt.current) next = dominantPlane(tilt, plane.current);
        else if (!locked.current) {
          const chosen = lockPlane(tilt, zeroTilt.current);
          if (chosen) { locked.current = true; next = chosen; setLockedPlane(chosen); }
        }
        if (next !== plane.current) {
          // The projected angle changes with the plane: restart the filter and carry the zero taken in that plane.
          plane.current = next; reading.current = null; samples.current = []; lastStable.current = null;
          if (zeroTilt.current) { latestZero.current = zeroTilt.current[next]; setZero(zeroTilt.current[next]); }
        }
      }
      // KEPT uses the 3D edge angle to the horizontal: a flat bar is 0°, including at the projection singularity.
      const raw = mode === 'inclination' ? horizontal ? tilt ? 90 - tilt.vertical : null : tilt?.[plane.current] ?? null : sensorAngle(event, mode, edge);
      if (tilt != null || raw != null) {
        if (!confirmed.current) { confirmed.current = true; rememberGranted(true); }
        quiet.current = false; tapped.current = false;
      }
      // A locked or fixed plane is only valid while the phone stays in it; past that, or at the projection's blind
      // spot, the number is not a measurement.
      const off = !horizontal && tilt != null && (raw == null || (PLANE_LOCK_ENABLED && (forced || (locked.current && zeroTilt.current != null)) && offPlane(tilt, plane.current, zeroTilt.current)));
      if (off && reading.current) {
        // Keep the last valid number (and the zero) instead of blanking and restarting the filter.
        samples.current = []; setStable(false);
        if (!parked.current) { parked.current = true; setAway(true); }
        return;
      }
      if (raw == null || off) { reading.current = null; samples.current = []; lastStable.current = null; setAngle(null); setStable(false); return; }
      if (parked.current) { parked.current = false; setAway(false); }
      const prior = reading.current;
      const filtered = prior ? smoothAngle(prior.value, raw, now - prior.at) : raw;
      const vertical = horizontal || tilt == null || forced ? null : prior?.vertical != null ? smoothAngle(prior.vertical, tilt.vertical, now - prior.at) : tilt.vertical;
      reading.current = { value: filtered, vertical, at: now };
      // Stability uses raw sensor values, not a filter that can mask a moving phone.
      samples.current = [...samples.current.filter(s => now - s.at <= 1000), { value: raw, at: now }];
      const steady = stableWindow(samples.current, now);
      if (steady) lastStable.current = { value: filtered, at: now, tilt: tilt ? { ...tilt, [plane.current]: filtered } : null };
      setStable(steady);
      setAngle(filtered);
      if (latestZero.current != null) setPeak(p => Math.max(p, Math.abs(wrapDegrees(filtered - latestZero.current))));
    };
    window.addEventListener('deviceorientation', receive);
    const timer = window.setInterval(() => {
      if (latestHeld.current != null) return;
      if (performance.now() - lastEvent > 3000) {
        // Only a tap on Activate that got no reading is an error. An automatic start without readings, or
        // readings that stopped later, fall back to the activate button: nobody tried anything yet.
        if (quiet.current) rememberGranted(false);
        quiet.current = false;
        if (tapped.current) { tapped.current = false; setStatus('unavailable'); } else setStatus('idle');
        reset();
      }
      else if (!parked.current && reading.current && performance.now() - reading.current.at > 800) { setStable(false); setAngle(null); }
    }, 300);
    const pause = () => {
      reading.current = null; samples.current = []; lastStable.current = null; setAngle(null); setStable(false);
      parked.current = false; setAway(false);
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
    // No orientationchange listener: the math is in the device frame, and iOS fires it while the phone is handled.
    return () => {
      window.removeEventListener('deviceorientation', receive); clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility); window.removeEventListener('pagehide', pause);
      document.removeEventListener('freeze', pause);
    };
  }, [status, mode, edge, planeMode, forced, gravityReference]);
  useEffect(() => {
    if (status !== 'listening') return;
    let cancelled = false;
    let lock: WakeLockSentinel | undefined;
    void navigator.wakeLock?.request('screen').then(acquired => {
      if (cancelled) void acquired.release().catch(() => {}); else lock = acquired;
    }).catch(() => {});
    return () => { cancelled = true; void lock?.release().catch(() => {}); };
  }, [status]);
  const now = performance.now();
  const fresh = reading.current != null && now - reading.current.at < 800;
  const steadyBase = lastStable.current != null && now - lastStable.current.at <= STABLE_GRACE_MS ? lastStable.current.value : null;
  // Inclination has an absolute reference (gravity): without a zero it reads against the selected horizontal/vertical.
  // Rotation has no absolute reference, so it needs a zero before anything can be held.
  const reference: MeasurementReference | null = zero != null ? 'zero' : mode === 'inclination' ? gravityReference : null;
  const relative = (value: number) => zero != null ? wrapDegrees(value - zero) : mode === 'inclination' ? gravityReference === 'horizontal' ? value : reading.current?.vertical ?? verticalInclination(value) : wrapDegrees(value);
  return { status, angle: held ?? (angle != null ? relative(angle) : null), calibrated: zero != null, reference: held != null ? heldReference : reference, held, peak, stable,
    // The plane the reading is tied to: fixed by the examiner, or locked by the first movement after a zero.
    lockedPlane: forced ? planeMode as TiltPlane : lockedPlane,
    away: away && held == null,
    canReset: zero != null || held != null,
    canZero: status === 'listening' && fresh && !away && steadyBase != null && held == null,
    canHold: status === 'listening' && fresh && !away && reference != null && held == null,
    activate,
    // Back to the live reading against the vertical, plane released, without touching the sensor: for repositioning
    // between tests before a new zero.
    clear: () => {
      zeroTilt.current = null; locked.current = false; parked.current = false; latestZero.current = null; latestHeld.current = null;
      samples.current = []; lastStable.current = null;
      setLockedPlane(null); setZero(null); setHeld(null); setHeldReference(null); setPeak(0); setAway(false); setStable(false);
    },
    tare: () => {
      const base = lastStable.current;
      if (status !== 'listening' || !fresh || base == null || performance.now() - base.at > STABLE_GRACE_MS || latestHeld.current != null) return;
      setZero(base.value); latestZero.current = base.value; zeroTilt.current = base.tilt; locked.current = false; setLockedPlane(null); setPeak(0);
    },
    // keepLive returns the capture without freezing the display, for consecutive captures (side-to-side tests).
    hold: (keepLive = false) => {
      const current = reading.current;
      // A tap can move the phone: stability is mandatory at tare, not at capture.
      if (status !== 'listening' || current == null || performance.now() - current.at >= 800 || latestHeld.current != null) return null;
      const zeroNow = latestZero.current;
      if (zeroNow == null && mode !== 'inclination') return null;
      const captured = zeroNow != null ? wrapDegrees(current.value - zeroNow) : gravityReference === 'horizontal' ? current.value : current.vertical ?? verticalInclination(current.value);
      if (!keepLive) { latestHeld.current = captured; setHeld(captured); setHeldReference(zeroNow != null ? 'zero' : gravityReference); }
      return { degrees: captured, reference: (zeroNow != null ? 'zero' : gravityReference) as MeasurementReference };
    },
    resume: () => { if (status !== 'listening') { void activate(); return; } setHeld(null); setHeldReference(null); setStable(false); reading.current = null; samples.current = []; lastStable.current = null; },
  };
}
