import type { Dish, DishUpdate } from '@workspace/api-client-react';

// Same dated reference used by the website; estimates never change stored prices.
export const LEGACY_INR_REFERENCE = { rate: 95.78, date: '12 October 2026' };
type ExistingPrice = Pick<Dish, 'price' | 'currency'>;
export const isLegacyDish = (dish: ExistingPrice | undefined) => !!dish && (dish.currency ?? 'USD') === 'USD';

export function dishPricing(existing: ExistingPrice | undefined, price: string, reprice: boolean, confirmed: boolean): Pick<DishUpdate, 'price' | 'currency' | 'repriceReview'> & { price: number; currency: 'USD' | 'INR' } {
  if (existing && isLegacyDish(existing) && !reprice) {
    return { price: existing.price, currency: existing.currency ?? 'USD' };
  }
  const amount = Number(price);
  if (!price.trim() || !Number.isFinite(amount) || amount < 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) {
    throw new Error('Enter a rupee price with at most two decimal places.');
  }
  if (existing && isLegacyDish(existing)) {
    if (!confirmed) throw new Error('Review and confirm the final rupee price before saving.');
    return { price: amount, currency: 'INR', repriceReview: { confirmed: true, originalPrice: existing.price, originalCurrency: 'USD' } };
  }
  return { price: amount, currency: 'INR' };
}
