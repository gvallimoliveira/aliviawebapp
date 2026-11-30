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
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function sample(beta: number, duration = 1200) {
  act(() => {
    for (let i = 0; i < duration / 50; i++) {
      now += 50;
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta, gamma: 0 }));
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
  it('shows the live reading after iOS permission before zeroing, without allowing an uncalibrated hold', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');
    Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { configurable: true, value: requestPermission });
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    sample(60);
    expect(result.current.status).toBe('listening');
    expect(result.current.angle).toBeCloseTo(-30);
    expect(result.current.canZero).toBe(true);
    expect(result.current.canHold).toBe(false);
    act(() => result.current.hold());
    expect(result.current.held).toBeNull();
    act(() => result.current.tare());
    expect(result.current.angle).toBeCloseTo(0);
    sample(22, 2000);
    act(() => result.current.hold());
    expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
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
  it('requires a stable zero, holds a result, and invalidates calibration on backgrounding', async () => {
    const { result } = renderHook(() => useInclinometer('inclination', 'long'));
    await act(async () => { await result.current.activate(); });
    expect(result.current.canHold).toBe(false);
    sample(90); expect(result.current.canZero).toBe(true);
    act(() => result.current.tare()); sample(52, 2000);
    act(() => result.current.hold()); expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
    act(() => window.dispatchEvent(new Event('pagehide')));
    expect(result.current.status).toBe('paused');
    expect(Math.round(Math.abs(result.current.held ?? 0))).toBe(38);
    await act(async () => { result.current.resume(); });
    expect(result.current.status).toBe('listening'); expect(result.current.held).toBeNull(); expect(result.current.canHold).toBe(false);
  });
  it('changing contact edge discards the previous zero and held result', async () => {
    const { result, rerender } = renderHook(({ edge }: { edge: 'long' | 'short' }) => useInclinometer('inclination', edge), { initialProps: { edge: 'long' } });
    await act(async () => { await result.current.activate(); }); sample(90);
    act(() => result.current.tare()); sample(60, 2000); act(() => result.current.hold());
    expect(result.current.held).not.toBeNull(); rerender({ edge: 'short' });
    expect(result.current.held).toBeNull(); expect(result.current.angle).toBeNull(); expect(result.current.canHold).toBe(false);
  });
});
