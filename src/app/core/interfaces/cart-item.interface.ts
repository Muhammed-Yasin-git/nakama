import type { MangaProduct } from './manga-product.interface';

export interface CartItem {
  product: MangaProduct;
  quantity: number;
}
