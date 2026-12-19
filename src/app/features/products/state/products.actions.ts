
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { MangaProduct } from '../../../core/interfaces/manga-product.interface';

export const ProductsActions = createActionGroup({
  source: 'Products',
  events: {
    'Load Products': emptyProps(),
    'Products Load Started': emptyProps(),
    'Products Load Succeeded': props<{ products: MangaProduct[] }>(),
    'Products Load Failed': props<{ message: string }>(),
    'Product Stock Updated': props<{
      productId: string;
      stock: number;
    }>(),
  },
});
