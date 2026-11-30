import type { ContactEdge, MeasurementMode } from '@/lib/inclinometer';

export type TemporaryMeasurement = { degrees: number; mode: MeasurementMode; edge: ContactEdge; at: number };
export const TEMPORARY_MEASUREMENTS_KEY = 'alivia:inclinometer:tab-measurements:v1';
export function appendMeasurement(rows: TemporaryMeasurement[], row: TemporaryMeasurement): TemporaryMeasurement[] {
  return [row, ...rows].slice(0, 3);
}
export function readMeasurements(storage: Pick<Storage, 'getItem'>): TemporaryMeasurement[] {
  try {
    const rows: unknown = JSON.parse(storage.getItem(TEMPORARY_MEASUREMENTS_KEY) ?? '[]');
    if (!Array.isArray(rows)) return [];
    return rows.filter((row): row is TemporaryMeasurement => row != null && typeof row === 'object' &&
      typeof row.degrees === 'number' && Number.isFinite(row.degrees) && row.degrees >= 0 && row.degrees <= 180 &&
      (row.mode === 'inclination' || row.mode === 'rotation') && (row.edge === 'long' || row.edge === 'short') &&
      typeof row.at === 'number' && Number.isFinite(row.at) && row.at > 0).slice(0, 3);
  } catch { return []; }
}