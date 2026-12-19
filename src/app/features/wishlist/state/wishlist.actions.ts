
import { createActionGroup, emptyProps, props } from '@ngrx/store';

export const WishlistActions = createActionGroup({
  source: 'Wishlist',
  events: {
    'User Scope Loaded': props<{ userId: string | null; productIds: string[] }>(),
    'Product Toggled': props<{ productId: string }>(),
    'Product Removed': props<{ productId: string }>(),
    'All Products Cleared': emptyProps(),
    'Persistence Succeeded': emptyProps(),
    'Persistence Failed': emptyProps(),
  },
});
