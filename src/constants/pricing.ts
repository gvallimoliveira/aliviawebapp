// Premium Trimestral — assinatura B2C cobrada a cada 3 meses.
// Substitui o antigo Premium Mensal (R$ 79,90), retirado de venda.
// Os mesmos valores vivem no servidor em supabase/functions/_shared/premiumPlans.ts.
export const PREMIUM_QUARTERLY_PRICE = 197;
export const PREMIUM_QUARTERLY_PRICE_FORMATTED = "R$ 197/trimestre";
export const PREMIUM_QUARTERLY_ASSESSMENTS = 6;

export const PREMIUM_QUARTERLY_STRIPE = {
  product_id: "prod_VkIJur29ec3iPT",
  price_id: "price_1UinjE2HgVhVBE8UlnYsf7oO",
};

export type PremiumPaymentType = "quarterly" | "single";
export type PremiumSubscriptionType = PremiumPaymentType | "monthly" | null;

/** Assinatura do paciente; "monthly" cobre respostas antigas e uma assinatura mensal ainda ativa. */
export const isPremiumSubscriber = (type?: string | null): boolean => type === "quarterly" || type === "monthly";

/** Escolha de plano vinda de outra tela; qualquer valor que não seja avulso é a assinatura. */
export const toPremiumPaymentType = (value: unknown, fallback: PremiumPaymentType = "single"): PremiumPaymentType =>
  value === "single" ? "single" : value === "quarterly" || value === "monthly" ? "quarterly" : fallback;

// Premium Avulso — pagamento único R$109
export const PREMIUM_SINGLE_PRICE = 109;
export const PREMIUM_SINGLE_PRICE_FORMATTED = "R$ 109,00";

export const PREMIUM_SINGLE_STRIPE = {
  product_id: "prod_U9PZ5EOMytUZXX",
  price_id: "price_1TBkbt2HgVhVBE8Uu2a9zsjb",
};

// Pro Mensal — B2B
export const PRO_PLAN_PRICE = 97;
export const PRO_PLAN_PRICE_FORMATTED = "R$ 97/mês";

export const PRO_PLAN_STRIPE = {
  product_id: "prod_UHdISwfBcfWftS",
  price_id: "price_1TJ4252HgVhVBE8URcx5fMZB",
};

// Pro Anual — B2B (assinatura recorrente anual R$804)
export const PRO_PLAN_ANNUAL_PRICE = 67;
export const PRO_PLAN_ANNUAL_PRICE_FORMATTED = "R$ 67/mês";
export const PRO_PLAN_ANNUAL_TOTAL = 804;

export const PRO_PLAN_ANNUAL_STRIPE = {
  product_id: "prod_UA4lNoezZmPwvs",
  price_id: "price_1TJ42L2HgVhVBE8U2fhXuqYT",
};

// Pro Treatment avulso — R$29,90
export const PRO_TREATMENT_PRICE = 29.90;
export const PRO_TREATMENT_PRICE_FORMATTED = "R$ 29,90";
export const PRO_TREATMENT_STRIPE = {
  product_id: "prod_U6Hd8n833TWnrV",
  price_id: "price_1TBkbx2HgVhVBE8UKUTkPf6e",
};

// Pro Lifetime Treatment — vitalício
export const PRO_LIFETIME_TREATMENT_PRICE = 149.90;
export const PRO_LIFETIME_TREATMENT_ORIGINAL_PRICE = 249.90;
export const PRO_LIFETIME_TREATMENT_PRICE_FORMATTED = "R$ 149,90";
export const PRO_LIFETIME_TREATMENT_ORIGINAL_FORMATTED = "R$ 249,90";

export const PRO_LIFETIME_TREATMENT_STRIPE = {
  product_id: "prod_U6HdfkecpWCTyD",
  price_id: "price_1TBkbu2HgVhVBE8ULWxK4UgT",
};
