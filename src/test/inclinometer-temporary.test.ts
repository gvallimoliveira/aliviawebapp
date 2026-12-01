import { describe, expect, it } from 'vitest';
import { appendMeasurement, readMeasurements, TEMPORARY_MEASUREMENTS_KEY, type TemporaryMeasurement } from '@/components/inclinometer/temporaryMeasurements';
const row = (degrees: number): TemporaryMeasurement => ({ degrees, at: 1700000000000 + degrees, mode: 'inclination', edge: 'long' });
describe('temporary inclinometer captures', () => {
  it('retains only the latest three captures in reverse order', () => {
    let rows: TemporaryMeasurement[] = [];
    for (const degrees of [10, 20, 30, 40]) rows = appendMeasurement(rows, row(degrees));
    expect(rows.map(r => r.degrees)).toEqual([40, 30, 20]);
  });
  it('reads the same captures after reload and reads an empty list after clearing', () => {
    sessionStorage.setItem(TEMPORARY_MEASUREMENTS_KEY, JSON.stringify([row(38)]));
    expect(readMeasurements(sessionStorage)).toEqual([row(38)]);
    sessionStorage.setItem(TEMPORARY_MEASUREMENTS_KEY, '[]');
    expect(readMeasurements(sessionStorage)).toEqual([]);
  });
  it('rejects invalid stored values and tolerates unavailable storage', () => {
    expect(readMeasurements({ getItem: () => JSON.stringify([row(38), row(999), { ...row(20), mode: 'bad' }]) })).toEqual([row(38)]);
    expect(readMeasurements({ getItem: () => '{bad' })).toEqual([]);
    expect(readMeasurements({ getItem: () => { throw Error('blocked'); } })).toEqual([]);
  });
  it('keeps the measurement reference and rejects a vertical reference for rotation', () => {
    const vertical = { ...row(30), reference: 'vertical' as const };
    const rotation = { ...row(25), mode: 'rotation' as const, reference: 'vertical' };
    expect(readMeasurements({ getItem: () => JSON.stringify([vertical, rotation, { ...row(12), reference: 'bad' }]) })).toEqual([vertical]);
  });
});
