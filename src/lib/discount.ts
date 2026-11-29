export type DiscountTier = {
  minDays: number;
  maxDays: number;
  percent: number;
};

export const defaultDiscountTiers: DiscountTier[] = [
  { minDays: 7, maxDays: Infinity, percent: 0 },
  { minDays: 5, maxDays: 6, percent: 20 },
  { minDays: 3, maxDays: 4, percent: 30 },
  { minDays: 1, maxDays: 2, percent: 50 },
];

export function recommendedDiscount(
  daysLeft: number,
  tiers: DiscountTier[] = defaultDiscountTiers
): number {
  if (daysLeft < 0) return 0;
  const tier = tiers.find(t => daysLeft >= t.minDays && daysLeft <= t.maxDays);
  return tier?.percent ?? 0;
}

export function discountedPrice(price: number, percent: number): number {
  return Math.round(price * (1 - percent / 100) * 100) / 100;
}
