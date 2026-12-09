import { describe, expect, it } from 'vitest';
import { appendMeasurement, readMeasurements, setMeasurementSide, TEMPORARY_MEASUREMENTS_KEY, type TemporaryMeasurement } from '@/components/inclinometer/temporaryMeasurements';
const row = (degrees: number): TemporaryMeasurement => ({ degrees, at: 1700000000000 + degrees, mode: 'inclination', edge: 'long' });
describe('temporary inclinometer captures', () => {
  it('retains only the latest four captures in reverse order', () => {
    let rows: TemporaryMeasurement[] = [];
    for (const degrees of [10, 20, 30, 40, 50]) rows = appendMeasurement(rows, row(degrees));
    expect(rows.map(r => r.degrees)).toEqual([50, 40, 30, 20]);
  });
  it('marks one row as left or right, clears it on a second tap and keeps the side after reload', () => {
    const rows = setMeasurementSide([row(40), row(30)], 1, 'left');
    expect(rows.map(r => r.side)).toEqual([undefined, 'left']);
    expect(setMeasurementSide(rows, 1, 'right')[1].side).toBe('right');
    expect(setMeasurementSide(rows, 1, 'left')[1]).toEqual(row(30));
    expect(readMeasurements({ getItem: () => JSON.stringify([...rows, { ...row(20), side: 'both' }]) })).toEqual(rows);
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
    const horizontal = { ...row(5), reference: 'horizontal' as const };
    expect(readMeasurements({ getItem: () => JSON.stringify([vertical, horizontal, rotation, { ...row(12), reference: 'bad' }]) })).toEqual([vertical, horizontal]);
  });
});
