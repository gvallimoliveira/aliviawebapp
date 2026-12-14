import type { ReactNode } from "react";

/**
 * Área de Pacientes: no computador (a partir de 1024 px) a lista ocupa cerca de
 * 70% e os apoios (pendências, ferramentas, leitura) ficam numa coluna lateral;
 * abaixo disso, uma coluna só. Sem `side`, o conteúdo usa a largura toda (prontuário aberto).
 */
export default function PatientsWorkspace({ children, side }: { children: ReactNode; side?: ReactNode }) {
  if (!side) return <div className="min-w-0 space-y-4 md:space-y-6">{children}</div>;
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] lg:items-start lg:gap-6">
      <div className="min-w-0 space-y-4 lg:space-y-4">{children}</div>
      <aside className="hidden space-y-3 lg:block" data-testid="patients-side">{side}</aside>
    </div>
  );
}
