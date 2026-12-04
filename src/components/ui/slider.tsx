import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";

import { cn } from "@/lib/utils";

type SliderProps = React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & {
  /** true = o valor só muda arrastando a bolinha; tocar ou arrastar na trilha não altera nada. */
  dragOnly?: boolean;
  /** Visual mais discreto, sem reduzir a área invisível de toque da bolinha. */
  compact?: boolean;
};

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, dragOnly, compact = false, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onValueChange, ...props }, ref) => {
  // Só fica true quando o dedo/mouse começou exatamente na bolinha.
  const draggingThumb = React.useRef(false);
  const pointerActive = React.useRef(false);

  const endDrag = () => {
    draggingThumb.current = false;
    pointerActive.current = false;
  };

  return (
    <SliderPrimitive.Root
      ref={ref}
      style={{ touchAction: "none" }}
      className={cn("relative flex w-full touch-none select-none items-center", compact ? "py-1.5" : "py-2", className)}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!dragOnly || event.defaultPrevented) return;
        pointerActive.current = true;
        const target = event.target as HTMLElement | null;
        draggingThumb.current = !!target?.closest('[role="slider"]');
        // Toque fora da bolinha: o Radix não inicia o arraste nem pula para o ponto.
        if (!draggingThumb.current) event.preventDefault();
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        // No toque, o navegador "prende" o dedo à trilha; bloqueia o movimento se não começou na bolinha.
        if (dragOnly && !draggingThumb.current) event.preventDefault();
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        endDrag();
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        endDrag();
      }}
      onValueChange={(value) => {
        // Rede de segurança: com ponteiro ativo, só aceita mudança vinda da bolinha (teclado continua livre).
        if (dragOnly && pointerActive.current && !draggingThumb.current) return;
        onValueChange?.(value);
      }}
      {...props}
    >
      <SliderPrimitive.Track className={cn("relative w-full grow overflow-hidden rounded-full bg-secondary", compact ? "h-1" : "h-2")}>
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb className={cn(
        "relative block rounded-full border-primary bg-background ring-offset-background transition-colors before:absolute before:rounded-full before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
        compact ? "h-4 w-4 border before:-inset-3" : "h-6 w-6 border-2 before:-inset-2.5",
      )} />
    </SliderPrimitive.Root>
  );
});
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
