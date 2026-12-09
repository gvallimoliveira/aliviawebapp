import { act, renderHook, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInclinometer } from '@/components/inclinometer/useInclinometer';
let now = 0;
beforeEach(() => {
  class MockOrientationEvent extends Event {
    alpha: number | null; beta: number | null; gamma: number | null;
    constructor(type: string, init: { alpha: number; beta: number; gamma: number }) {
      super(type); this.alpha = init.alpha; this.beta = init.beta; this.gamma = init.gamma;
    }
  }
  vi.stubGlobal('DeviceOrientationEvent', MockOrientationEvent);
  now = 0; vi.spyOn(performance, 'now').mockImplementation(() => now);
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  localStorage.clear();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function background() {
  act(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
  });
}
function foreground() {
  act(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    window.dispatchEvent(new Event('pageshow'));
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
}
function sample(beta: number, duration = 1200, gamma = 0) {
  act(() => {
    for (let i = 0; i < duration / 50; i++) {
      now += 50;
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma }));
    }
  });
}
describe('sensor lifecycle', () => {
  it('captures a fresh calibrated reading despite movement at the end, without changing it afterward', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare());
    sample(52, 2000); sample(55, 50);
    expect(result.current.stable).toBe(false);
    expect(result.current.canHold).toBe(true);
    const expected = result.current.angle;
    act(() => result.current.hold());
    expect(result.current.held).toBeCloseTo(expected ?? 0);
    sample(20);
    expect(result.current.angle).toBeCloseTo(expected ?? 0);
  });
  it('rejects a stale capture even if the displayed button has not rerendered yet', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare()); sample(52, 2000);
    now += 900;
    act(() => result.current.hold());
    expect(result.current.held).toBeNull();
  });
  it('holds the inclination against the vertical right after iOS permission, without requiring a zero', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');
    Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { configurable: true, value: requestPermission });
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    sample(60);
    expect(result.current.status).toBe('listening');
    expect(result.current.calibrated).toBe(false);
    expect(result.current.reference).toBe('vertical');
    expect(result.current.angle).toBeCloseTo(30);
    expect(result.current.canZero).toBe(true);
    expect(result.current.canHold).toBe(true);
    let captured: ReturnType<typeof result.current.hold> = null;
    act(() => { captured = result.current.hold(); });
    expect(captured).toEqual({ degrees: expect.closeTo(30, 1), reference: 'vertical' });
    expect(result.current.held).toBeCloseTo(30);
    expect(result.current.reference).toBe('vertical');
  });
  it('reads the same vertical angle whichever end of the phone points up', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(-60);
    expect(result.current.angle).toBeCloseTo(30);
  });
  it('reads and holds a sideways tilt of the upright phone against the vertical', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(60, 1200, 90);
    expect(result.current.angle).toBeCloseTo(30);
    expect(result.current.stable).toBe(true);
    let captured: ReturnType<typeof result.current.hold> = null;
    act(() => { captured = result.current.hold(); });
    expect(captured).toEqual({ degrees: expect.closeTo(30, 1), reference: 'vertical' });
  });
  it('measures a sideways lunge from a zero taken upright, and the forward tilt after a new zero', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare());
    sample(52, 2000, 90);
    expect(result.current.calibrated).toBe(true);
    expect(Math.round(Math.abs(result.current.angle ?? 0))).toBe(38);
    // Tilting the phone 30 degrees back to read the screen leaves the locked plane: the measured value stays.
    sample(60, 2000, 0);
    expect(result.current.away).toBe(true);
    expect(Math.round(Math.abs(result.current.angle ?? 0))).toBe(38);
    expect(result.current.canHold).toBe(false);
    expect(result.current.calibrated).toBe(true);
    // Back upright: the same zero still reads about 0.
    sample(90);
    expect(result.current.away).toBe(false);
    expect(Math.round(Math.abs(result.current.angle ?? 0))).toBe(0);
    sample(90); act(() => result.current.tare());
    sample(60, 2000, 0);
    expect(result.current.calibrated).toBe(true);
    expect(Math.round(Math.abs(result.current.angle ?? 0))).toBe(30);
    act(() => result.current.hold());
    expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(30);
  });
  it('measures change from a zero taken just before the tap moved the phone', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); expect(result.current.stable).toBe(true);
    sample(84, 150); // the finger pressing the button
    expect(result.current.stable).toBe(false);
    expect(result.current.canZero).toBe(true);
    act(() => result.current.tare());
    expect(result.current.reference).toBe('zero');
    sample(52, 2000);
    act(() => result.current.hold());
    expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
  });
  it('refuses a zero when the phone has not been stable recently', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    act(() => { for (let i = 0; i < 50; i++) { now += 50; window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 40 + (i % 2) * 6, gamma: 0 })); } });
    expect(result.current.canZero).toBe(false);
    act(() => result.current.tare());
    expect(result.current.calibrated).toBe(false);
  });
  it('captures consecutive readings without freezing the display when asked to keep reading', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(60);
    let first: ReturnType<typeof result.current.hold> = null;
    act(() => { first = result.current.hold(true); });
    expect(first).toEqual({ degrees: expect.closeTo(30, 1), reference: 'vertical' });
    expect(result.current.held).toBeNull();
    sample(50, 2000);
    expect(result.current.canHold).toBe(true);
    let second: ReturnType<typeof result.current.hold> = null;
    act(() => { second = result.current.hold(true); });
    expect(second).toEqual({ degrees: expect.closeTo(40, 1), reference: 'vertical' });
  });
  it('rotation still requires a zero before holding, because heading has no absolute reference', async () => {
    const { result } = renderHook(() => useInclinometer('rotation', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(0);
    expect(result.current.reference).toBeNull();
    expect(result.current.canHold).toBe(false);
    let captured: ReturnType<typeof result.current.hold> = { degrees: 1, reference: 'zero' };
    act(() => { captured = result.current.hold(); });
    expect(captured).toBeNull(); expect(result.current.held).toBeNull();
    act(() => result.current.tare());
    expect(result.current.canHold).toBe(true);
  });
  it('does not fabricate a reading when permission is denied', async () => {
    Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { configurable: true, value: vi.fn().mockResolvedValue('denied') });
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(60);
    expect(result.current.status).toBe('denied');
    expect(result.current.angle).toBeNull();
    expect(result.current.canZero).toBe(false);
  });
  it('keeps a held result while backgrounded and resumes listening without a new tap', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');
    Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { configurable: true, value: requestPermission });
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    expect(result.current.canHold).toBe(false);
    sample(90); expect(result.current.canZero).toBe(true);
    act(() => result.current.tare()); sample(52, 2000);
    act(() => result.current.hold()); expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
    background();
    expect(result.current.status).toBe('paused');
    expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
    foreground();
    expect(result.current.status).toBe('listening');
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
    act(() => result.current.resume());
    expect(result.current.held).toBeNull(); expect(result.current.canHold).toBe(false);
  });
  it('keeps the inclination zero across an app switch and measures again without reactivating', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare());
    background();
    expect(result.current.angle).toBeNull(); expect(result.current.canHold).toBe(false);
    foreground();
    expect(result.current.canHold).toBe(false);
    sample(52, 2000);
    expect(result.current.status).toBe('listening');
    expect(result.current.calibrated).toBe(true);
    expect(Math.round(Math.abs(result.current.angle ?? 0))).toBe(38);
    expect(result.current.canHold).toBe(true);
  });
  it('discards the rotation zero when the app goes to the background', async () => {
    const { result } = renderHook(() => useInclinometer('rotation', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(0); expect(result.current.canZero).toBe(true);
    act(() => result.current.tare()); expect(result.current.calibrated).toBe(true);
    background(); foreground();
    expect(result.current.status).toBe('listening');
    expect(result.current.calibrated).toBe(false);
    sample(0); expect(result.current.canHold).toBe(false);
  });
  it('does not pause for a blur while the page stays visible', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90);
    act(() => { window.dispatchEvent(new Event('blur')); });
    expect(result.current.status).toBe('listening');
    expect(result.current.canZero).toBe(true);
  });
  it('falls back to the activate button, not an error, when an automatic restart gets no reading', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90);
    background();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try { foreground(); now += 4000; act(() => { vi.advanceTimersByTime(400); }); } finally { vi.useRealTimers(); }
    expect(result.current.status).toBe('idle');
    expect(localStorage.getItem('alivia:inclinometer:sensor-granted')).toBeNull();
  });
  it('reports a sensor error only when a tap on activate gets no reading', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      const { result } = renderHook(() => useInclinometer('inclination', 'long'));
      await act(async () => { await result.current.activate(); });
      // Readings arrive and later stop: nobody is trying anything, so the activate button returns without an error.
      sample(90);
      now += 4000; act(() => { vi.advanceTimersByTime(400); });
      expect(result.current.status).toBe('idle');
      // A tap that gets no reading at all is the failure worth reporting.
      await act(async () => { await result.current.activate(); });
      now += 4000; act(() => { vi.advanceTimersByTime(400); });
      expect(result.current.status).toBe('unavailable');
    } finally { vi.useRealTimers(); }
  });
  it('starts without a tap on a device that already delivered readings, and waits for the tap otherwise', async () => {
    const first = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => {});
    expect(first.result.current.status).toBe('idle');
    await act(async () => { await first.result.current.activate(); });
    sample(90);
    expect(localStorage.getItem('alivia:inclinometer:sensor-granted')).toBe('1');
    first.unmount();
    const reopened = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => {});
    expect(reopened.result.current.status).toBe('listening');
    sample(60);
    expect(reopened.result.current.angle).toBeCloseTo(30);
    expect(reopened.result.current.calibrated).toBe(false);
  });
  it('leaves the activate button when Safari refuses the automatic start', async () => {
    localStorage.setItem('alivia:inclinometer:sensor-granted', '1');
    Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { configurable: true, value: vi.fn().mockRejectedValue(new Error('NotAllowedError')) });
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => {});
    expect(result.current.status).toBe('idle');
    expect(result.current.angle).toBeNull();
  });
  it('changing contact edge discards the previous zero and held result', async () => {
    const { result, rerender } = renderHook(({ edge }: { edge: 'long' | 'short' }) => useInclinometer('inclination', edge), { initialProps: { edge: 'long' } });
    await act(async () => { await result.current.activate(); }); sample(90);
    act(() => result.current.tare()); sample(60, 2000); act(() => result.current.hold());
    expect(result.current.held).not.toBeNull(); rerender({ edge: 'short' });
    expect(result.current.held).toBeNull(); expect(result.current.angle).toBeNull(); expect(result.current.canHold).toBe(false);
  });
  it('keeps the plane locked after the zero when the hand drifts into the other plane', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare());
    expect(result.current.lockedPlane).toBeNull();
    // Sideways movement of 10 degrees chooses the plane.
    sample(80, 1200, 90);
    expect(result.current.lockedPlane).toBe('screen');
    // The hand then leans mostly forward: the sideways component is only about 7 degrees and the plane must not change.
    sample(70, 1500, 20);
    expect(result.current.lockedPlane).toBe('screen');
    expect(Math.abs(result.current.angle ?? 0)).toBeGreaterThan(6.5);
    expect(Math.abs(result.current.angle ?? 0)).toBeLessThan(7.7);
    // A new zero releases the lock.
    act(() => result.current.tare());
    expect(result.current.lockedPlane).toBeNull();
  });
  it('keeps the zero when the screen orientation changes while the phone is handled', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare());
    sample(52, 2000, 90);
    act(() => { window.dispatchEvent(new Event('orientationchange')); });
    expect(result.current.calibrated).toBe(true);
    expect(result.current.lockedPlane).toBe('screen');
    sample(52, 300, 90);
    expect(Math.round(Math.abs(result.current.angle ?? 0))).toBe(38);
  });
  it('reset clears zero and plane and returns to the live reading against the vertical', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    expect(result.current.canReset).toBe(false);
    sample(90); act(() => result.current.tare());
    sample(52, 2000, 90);
    expect(result.current.canReset).toBe(true);
    act(() => result.current.clear());
    expect(result.current.calibrated).toBe(false);
    expect(result.current.lockedPlane).toBeNull();
    expect(result.current.reference).toBe('vertical');
    expect(result.current.peak).toBe(0);
    expect(result.current.canReset).toBe(false);
    // The display keeps reading: the same position is now 38 degrees from the vertical, and a new zero works.
    sample(52, 1200, 90);
    expect(result.current.angle).toBeCloseTo(38, 0);
    act(() => result.current.tare());
    expect(result.current.calibrated).toBe(true);
    // The new zero locks on the new movement, here in the other plane.
    sample(40, 2000, 0);
    expect(result.current.lockedPlane).toBe('depth');
  });
  it('reset also releases a held result', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    sample(60); act(() => { result.current.hold(); });
    expect(result.current.held).not.toBeNull();
    act(() => result.current.clear());
    expect(result.current.held).toBeNull();
    sample(70);
    expect(result.current.angle).toBeCloseTo(20, 0);
  });
  it('changing the plane choice (auto, sideways, forward/back) discards the zero', async () => {
    const { result, rerender } = renderHook(({ plane }: { plane: 'auto' | 'depth' | 'screen' }) => useInclinometer('inclination', 'long', plane), { initialProps: { plane: 'auto' } });
    await act(async () => { await result.current.activate(); });
    sample(90); act(() => result.current.tare());
    expect(result.current.calibrated).toBe(true);
    rerender({ plane: 'screen' });
    expect(result.current.calibrated).toBe(false);
    sample(90); act(() => result.current.tare());
    expect(result.current.calibrated).toBe(true);
    rerender({ plane: 'auto' });
    expect(result.current.calibrated).toBe(false);
  });
  it('reads only the plane fixed by the examiner, even without a zero', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long', 'screen'));
    await act(async () => { await result.current.activate(); });
    // 30 degrees from the vertical in 3D, of which 26.6 degrees are sideways.
    sample(60, 1500, 60);
    expect(result.current.lockedPlane).toBe('screen');
    expect(result.current.angle).toBeCloseTo(26.6, 0);
    const captured = act(() => result.current.hold());
    void captured;
    expect(result.current.held).toBeCloseTo(26.6, 0);
  });
});
