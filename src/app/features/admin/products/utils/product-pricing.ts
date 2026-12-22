export interface ProductPriceCalculation {
  valid: boolean;
  sellingPrice: number | null;
  savings: number | null;
}

/** Existing product prices are whole INR amounts; round to the nearest rupee. */
export function calculateDiscountedPrice(originalPrice: number, discountPercent: number): ProductPriceCalculation {
  if (!Number.isFinite(originalPrice) || originalPrice <= 0 || !Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    return { valid: false, sellingPrice: null, savings: null };
  }
  const sellingPrice = Math.round(originalPrice * (1 - discountPercent / 100));
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) return { valid: false, sellingPrice: null, savings: null };
  return { valid: true, sellingPrice, savings: Math.round(originalPrice) - sellingPrice };
}

export function validPositivePrice(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}
