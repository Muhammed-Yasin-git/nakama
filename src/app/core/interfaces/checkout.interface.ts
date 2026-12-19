export type CheckoutMode = 'cart' | 'direct';

/** Ephemeral Buy Now selection. This is never written to cart persistence. */
export interface DirectPurchaseIntent {
  productId: string;
  quantity: number;
}
