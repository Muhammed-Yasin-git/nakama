export const LOW_STOCK_THRESHOLD = 5;

export type StockClassification = 'out-of-stock' | 'low-stock' | 'in-stock';

/** Shared inventory rule: zero is empty, 1–5 is low, and above five is healthy. */
export function classifyStock(stock: number): StockClassification {
  if (!Number.isFinite(stock) || stock <= 0) return 'out-of-stock';
  return stock <= LOW_STOCK_THRESHOLD ? 'low-stock' : 'in-stock';
}
