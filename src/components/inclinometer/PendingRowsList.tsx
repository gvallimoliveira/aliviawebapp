import type { PendingRow } from './pendingImport';

// At most MAX_PENDING_ROWS lines, so the list never needs its own scroll.
export default function PendingRowsList({ rows, nameOf, leftShort, rightShort }: { rows: PendingRow[]; nameOf: (row: PendingRow) => string; leftShort: string; rightShort: string }) {
  const value = (degrees?: number) => degrees != null ? `${degrees}°` : '—';
  return <ul data-testid="pending-rows" className="divide-y divide-border rounded-md border border-border text-sm">
    {rows.map((row, index) => <li key={index} className="flex items-center justify-between gap-3 px-3 py-2">
      <span className="min-w-0 break-words">{nameOf(row)}</span>
      <span className="shrink-0 font-mono tabular-nums text-xs">{row.single != null ? value(row.single) : <>{leftShort} {value(row.left)} · {rightShort} {value(row.right)}</>}</span>
    </li>)}
  </ul>;
}
