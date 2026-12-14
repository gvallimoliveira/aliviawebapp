import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

interface Props {
  /** Nulo enquanto o profissional não informou a nota; 0 é "sem dor", escolhido de propósito. */
  value: number | null;
  onChange: (value: number) => void;
  disabled?: boolean;
  isPt: boolean;
  /** Linha por região: botões menores e a opção "Sem dor" no lugar da nota enquanto vazia. */
  compact?: boolean;
  label?: string;
}

/** Escala de dor 0 a 10 que começa vazia: nenhuma nota é gravada sem o profissional escolher. */
export default function PainScaleInput({ value, onChange, disabled, isPt, compact, label }: Props) {
  const empty = value == null;
  const noPain = isPt ? "Sem dor" : "No pain";
  const size = compact ? "h-8 w-8" : "h-9 w-9";
  const step = (delta: number) => onChange(Math.min(10, Math.max(0, (value ?? 0) + delta)));
  const noPainButton = (
    <Button
      type="button"
      size="sm"
      variant={value === 0 ? "default" : "outline"}
      className={cn("shrink-0 px-2 text-xs", compact ? "h-8" : "h-8")}
      disabled={disabled}
      aria-pressed={value === 0}
      aria-label={label ? `${noPain}: ${label}` : noPain}
      onClick={() => onChange(0)}
    >
      {noPain}
    </Button>
  );
  return (
    <div className="min-w-0 flex-1" data-testid="pain-scale" data-empty={empty ? "true" : "false"}>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon" className={cn(size, "shrink-0")} disabled={disabled || empty || value <= 0} onClick={() => step(-1)} aria-label="−1">−</Button>
        <Slider
          value={[value ?? 0]}
          onValueChange={(v) => onChange(v[0])}
          min={0}
          max={10}
          step={1}
          disabled={disabled}
          aria-label={label}
          className={cn("min-w-0 flex-1", empty && "opacity-40")}
        />
        <Button type="button" variant="outline" size="icon" className={cn(size, "shrink-0")} disabled={disabled || (!empty && value >= 10)} onClick={() => step(1)} aria-label="+1">+</Button>
        {compact && (empty ? noPainButton : <span className="w-8 shrink-0 text-right text-xs font-bold tabular-nums text-primary">{value}/10</span>)}
      </div>
      {!compact && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {noPainButton}
          {empty && (
            <span className="text-[11px] text-muted-foreground">
              {isPt ? "Ainda não informada: arraste a escala ou escolha \"Sem dor\"." : "Not recorded yet: drag the scale or choose \"No pain\"."}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
