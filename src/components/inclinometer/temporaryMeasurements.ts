import type { ContactEdge, MeasurementMode } from '@/lib/inclinometer';

// reference: absolute inclination against the vertical/horizontal; 'zero' (or absent, older rows) = change from a tare.
export type TemporaryMeasurement = { degrees: number; mode: MeasurementMode; edge: ContactEdge; at: number; reference?: 'zero' | 'vertical' | 'horizontal'; side?: MeasurementSide };
export type MeasurementSide = 'left' | 'right';
export const MAX_TEMPORARY_MEASUREMENTS = 4;
export const TEMPORARY_MEASUREMENTS_KEY = 'alivia:inclinometer:tab-measurements:v1';
export function appendMeasurement(rows: TemporaryMeasurement[], row: TemporaryMeasurement): TemporaryMeasurement[] {
  return [row, ...rows].slice(0, MAX_TEMPORARY_MEASUREMENTS);
}
export function readMeasurements(storage: Pick<Storage, 'getItem'>): TemporaryMeasurement[] {
  try {
    const rows: unknown = JSON.parse(storage.getItem(TEMPORARY_MEASUREMENTS_KEY) ?? '[]');
    if (!Array.isArray(rows)) return [];
    return rows.filter((row): row is TemporaryMeasurement => row != null && typeof row === 'object' &&
      typeof row.degrees === 'number' && Number.isFinite(row.degrees) && row.degrees >= 0 && row.degrees <= 180 &&
      (row.mode === 'inclination' || row.mode === 'rotation') && (row.edge === 'long' || row.edge === 'short') &&
      typeof row.at === 'number' && Number.isFinite(row.at) && row.at > 0 &&
      (row.reference === undefined || row.reference === 'zero' || ((row.reference === 'vertical' || row.reference === 'horizontal') && row.mode === 'inclination')) &&
      (row.side === undefined || row.side === 'left' || row.side === 'right')).slice(0, MAX_TEMPORARY_MEASUREMENTS);
  } catch { return []; }
}
// Tapping the side already chosen clears it, so a wrong tap is undone without a third control.
export function setMeasurementSide(rows: TemporaryMeasurement[], index: number, side: MeasurementSide): TemporaryMeasurement[] {
  return rows.map((row, i) => {
    if (i !== index) return row;
    const { side: current, ...rest } = row;
    return current === side ? rest : { ...rest, side };
  });
}
