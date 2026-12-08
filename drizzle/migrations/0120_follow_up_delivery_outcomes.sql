ALTER TABLE public.follow_up_emails ADD COLUMN IF NOT EXISTS failure_reason TEXT;
ALTER TABLE public.follow_up_emails DROP CONSTRAINT IF EXISTS follow_up_emails_status_check;
ALTER TABLE public.follow_up_emails ADD CONSTRAINT follow_up_emails_status_check CHECK (status IN ('pending', 'sent', 'failed', 'suppressed'));
COMMENT ON COLUMN public.follow_up_emails.failure_reason IS 'Resumo técnico da última falha de processamento; sem conteúdo clínico ou credenciais.';