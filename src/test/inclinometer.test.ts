import { describe, expect, it } from 'vitest';
import { dominantPlane, lockPlane, movementPlane, roundMeasurement, sensorAngle, tiltState, smoothAngle, stableWindow, verticalInclination, wrapDegrees } from '@/lib/inclinometer';
describe('inclinometer device-frame math', () => {
  it('measures 30 degree sagittal change with the phone upright', () => {
    const neutral = sensorAngle({ alpha: 0, beta: 90, gamma: 0 }, 'inclination', 'long');
    const moved = sensorAngle({ alpha: 0, beta: 60, gamma: 0 }, 'inclination', 'long');
    expect(neutral).toBeCloseTo(0); expect(moved).toBeCloseTo(-30);
  });
  it('measures the same 30 degree change using the short edge', () => {
    expect(sensorAngle({ alpha: 0, beta: 0, gamma: -60 }, 'inclination', 'short')).toBeCloseTo(-30);
    expect(sensorAngle({ alpha: 0, beta: 0, gamma: -90 }, 'inclination', 'short')).toBeCloseTo(0);
  });
  it('measures rotation around the horizontal phone axis across the 360 wrap', () => {
    const zero = sensorAngle({ alpha: 350, beta: 0, gamma: 0 }, 'rotation', 'long');
    const next = sensorAngle({ alpha: 20, beta: 0, gamma: 0 }, 'rotation', 'long');
    expect(wrapDegrees((next ?? 0) - (zero ?? 0))).toBeCloseTo(30);
  });
  it('never treats missing sensors or tilted rotation as a valid measurement', () => {
    expect(sensorAngle({ alpha: null, beta: 0, gamma: 0 }, 'rotation', 'long')).toBeNull();
    expect(sensorAngle({ alpha: 0, beta: 90, gamma: 0 }, 'rotation', 'long')).toBeNull();
    expect(sensorAngle({ alpha: 0, beta: null, gamma: 0 }, 'inclination', 'long')).toBeNull();
    expect(sensorAngle({ alpha: 0, beta: 0, gamma: 90 }, 'inclination', 'long')).toBeNull();
  });
  it('requires actual stability, not only a smoothed reading', () => {
    expect(stableWindow(Array.from({ length: 10 }, (_, i) => ({ value: 30, at: i * 100 })), 900)).toBe(true);
    expect(stableWindow(Array.from({ length: 10 }, (_, i) => ({ value: 30 + i, at: i * 100 })), 900)).toBe(false);
  });
  it('smooths across circular boundaries without jumping through zero', () => {
    expect(smoothAngle(179, -179, 100)).toBeGreaterThan(179);
    expect(roundMeasurement(-38.3)).toBe(38);
  });
  it('folds an uncalibrated inclination to the 0-90 degree angle from the vertical', () => {
    expect(verticalInclination(-30)).toBeCloseTo(30);
    expect(verticalInclination(180)).toBeCloseTo(0);
    expect(verticalInclination(-90)).toBeCloseTo(90);
    expect(verticalInclination(140)).toBeCloseTo(40);
  });
  it('reads a sideways tilt of the upright phone (lunge with the screen facing the examiner)', () => {
    // Upright phone tilted 30 degrees within its own screen plane: beta 60, gamma 90.
    const side = tiltState({ alpha: 0, beta: 60, gamma: 90 }, 'long');
    expect(side?.vertical).toBeCloseTo(30);
    expect(Math.abs(side?.screen ?? 0)).toBeCloseTo(30);
    expect(side?.depth).toBeCloseTo(0);
    expect(dominantPlane(side!, 'depth')).toBe('screen');
    expect(Math.abs(sensorAngle({ alpha: 0, beta: 60, gamma: 90 }, 'inclination', 'long', 'screen') ?? 0)).toBeCloseTo(30);
  });
  it('keeps the forward/backward reading and plane unchanged', () => {
    const forward = tiltState({ alpha: 0, beta: 60, gamma: 0 }, 'long');
    expect(forward?.vertical).toBeCloseTo(30); expect(forward?.depth).toBeCloseTo(-30);
    expect(dominantPlane(forward!, 'depth')).toBe('depth');
    // Past the horizontal the sideways projection flips, which must not look like sideways movement.
    const zero = tiltState({ alpha: 0, beta: 90, gamma: 0 }, 'long')!;
    const overhead = tiltState({ alpha: 0, beta: -80, gamma: 0 }, 'long')!;
    expect(movementPlane(overhead, zero, 'depth')).toBe('depth');
  });
  it('follows the plane that moved since the zero, ignoring a constant lean in the other plane', () => {
    const zero = tiltState({ alpha: 0, beta: 90, gamma: 0 }, 'long')!;
    expect(movementPlane(tiltState({ alpha: 0, beta: 60, gamma: 90 }, 'long')!, zero, 'depth')).toBe('screen');
    expect(movementPlane(tiltState({ alpha: 0, beta: 87, gamma: 90 }, 'long')!, zero, 'depth')).toBe('depth');
    expect(movementPlane(tiltState({ alpha: 0, beta: 60, gamma: 0 }, 'long')!, zero, 'screen')).toBe('depth');
  });
  it('locks the plane on the first clear movement after the zero and ignores tremor before it', () => {
    const zero = tiltState({ alpha: 0, beta: 90, gamma: 0 }, 'long')!;
    // 2 degrees of tremor: not enough to choose a plane.
    expect(lockPlane(tiltState({ alpha: 0, beta: 88, gamma: 0 }, 'long')!, zero)).toBeNull();
    // Lunge with the screen facing the examiner: the phone tips sideways.
    expect(lockPlane(tiltState({ alpha: 0, beta: 80, gamma: 90 }, 'long')!, zero)).toBe('screen');
    expect(lockPlane(tiltState({ alpha: 0, beta: 80, gamma: 0 }, 'long')!, zero)).toBe('depth');
  });
});
