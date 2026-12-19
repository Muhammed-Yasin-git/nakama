import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { CartItem } from '../../../core/interfaces/cart-item.interface';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';

export const CartActions = createActionGroup({
  source: 'Cart',
  events: {
    'User Scope Loaded': props<{ userId: string | null; items: CartItem[] }>(),
    'Add Product Requested': props<{ product: MangaProduct; quantity?: number }>(),
    'Quantity Changed': props<{ productId: string; quantity: number; currentStock?: number }>(),
    'Item Removed': props<{ productId: string }>(),
    'Cart Cleared': emptyProps(),
    'Notice Cleared': emptyProps(),
    'Persistence Succeeded': emptyProps(),
    'Persistence Failed': emptyProps(),
  },
});
