import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useLanguage } from '@/contexts/LanguageContext';
import Inclinometer from './Inclinometer';
import { sensorPresetForName } from './comparisonTests';
export default function InclinometerDialog({ open, onOpenChange, targetLabel, onApply }: {
  open: boolean; onOpenChange: (open: boolean) => void; targetLabel: string; onApply: (degrees: number) => void;
}) {
  const { t } = useLanguage();
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent data-inclinometer-modal className="w-[calc(100%-1rem)] max-h-[94dvh] overflow-y-auto p-4 sm:p-6" onPointerDownOutside={e => e.preventDefault()} onInteractOutside={e => e.preventDefault()}>
      <DialogTitle>{t('inclinometer.title')}</DialogTitle>
      <DialogDescription className="sr-only">{t('inclinometer.caution')}</DialogDescription>
      {open && <Inclinometer targetLabel={targetLabel} onApply={onApply} preset={sensorPresetForName(targetLabel)} />}
    </DialogContent>
  </Dialog>;
}
