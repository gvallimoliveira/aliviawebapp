import type { SpecQItem } from "@/data/specialtyQuestionnaires";

interface Props {
  item: SpecQItem;
  value: number | undefined;
  onChange: (value: number) => void;
  isPt: boolean;
  /** Smaller buttons for the dense professional panel. */
  compact?: boolean;
}

/** Anchored numeric scale (e.g. ACL-RSI 0–100): number buttons between two
 *  anchors, so a long item list stays short on a phone. */
const SpecialtyScaleInput = ({ item, value, onChange, isPt, compact }: Props) => {
  if (!item.scale || !item.options) return null;
  const min = isPt ? item.scale.min_pt : item.scale.min_en;
  const max = isPt ? item.scale.max_pt : item.scale.max_en;
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-6 sm:grid-cols-11 gap-1" role="radiogroup" aria-label={isPt ? item.text_pt : item.text_en}>
        {item.options.map((op) => {
          const active = value === op.value;
          return (
            <button
              key={op.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={String(op.value)}
              onClick={() => onChange(op.value)}
              className={`${compact ? "h-8 text-[11px]" : "h-10 text-sm"} rounded-md border tabular-nums transition-colors ${
                active ? "border-primary bg-primary text-primary-foreground font-semibold" : "border-border bg-background hover:bg-muted/60"
              }`}
            >
              {op.value}
            </button>
          );
        })}
      </div>
      <div className={`flex justify-between gap-3 text-muted-foreground ${compact ? "text-[10px]" : "text-xs"}`}>
        <span>0 = {min}</span>
        <span className="text-right">100 = {max}</span>
      </div>
    </div>
  );
};

export default SpecialtyScaleInput;
