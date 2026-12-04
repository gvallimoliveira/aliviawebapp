import { useLanguage } from '@/contexts/LanguageContext';

/** Quarterly patient plan: renewal cancels at period end, no pro-rata refund, full refund within 7 days. */
export default function QuarterlyCancelNotice({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  return <p className={`text-xs text-muted-foreground leading-relaxed ${className}`} data-quarterly-cancel>{t('billing.quarterly_cancel.notice')}</p>;
}
