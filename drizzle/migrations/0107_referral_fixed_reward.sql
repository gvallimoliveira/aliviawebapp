ALTER TABLE public.referral_rewards
  ADD COLUMN IF NOT EXISTS reward_cents integer NOT NULL DEFAULT 3000,
  ADD COLUMN IF NOT EXISTS source_session_id text,
  ADD COLUMN IF NOT EXISTS eligible_at timestamptz,
  ADD COLUMN IF NOT EXISTS applied_at timestamptz,
  ADD COLUMN IF NOT EXISTS applied_subscription_id text,
  ADD COLUMN IF NOT EXISTS used_at timestamptz;
ALTER TABLE public.referral_rewards ALTER COLUMN discount_percent SET DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS referral_rewards_referred_user_uidx ON public.referral_rewards (referred_user_id);
CREATE INDEX IF NOT EXISTS referral_rewards_referrer_status_idx ON public.referral_rewards (referrer_user_id, status);