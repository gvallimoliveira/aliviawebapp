import type { ReactNode } from 'react';
import logoAlivia from '@/assets/logo-alivia.png';
import { useLanguage } from '@/contexts/LanguageContext';

/** Result card shared by the public views: translucent brand mark and signature travel with any screenshot. */
export default function SignedCard({ testId, children }: { testId: string; children: ReactNode }) {
  const { t } = useLanguage();
  return <div data-testid={testId} className="relative mt-1 overflow-hidden rounded-lg border border-border bg-card p-3">
    <img src={logoAlivia} alt="" aria-hidden draggable={false} className="pointer-events-none absolute -right-5 bottom-0 h-40 w-auto select-none object-contain opacity-[0.07]" />
    <div className="relative">
      {children}
      <p data-testid="measured-via" className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">{t('inclinometer.measured_via')} <span className="font-medium text-primary">Aliv.iA</span> · aliviawebapp.com.br</p>
    </div>
  </div>;
}
