export interface AuthModalIntent {
  action: 'add-to-cart' | 'go-to-cart' | 'buy-now';
  productId: string;
  productTitle: string;
  quantity?: number;
}
