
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
    'Product Listing Change Requested': props<{ productIds: string[]; isListed: boolean }>(),
    'Product Listings Changed': props<{ products: MangaProduct[] }>(),
    'Product Listings Partially Changed': props<{ products: MangaProduct[]; failedProductIds: string[] }>(),
    'Product Listing Change Failed': props<{ message: string }>(),
    'Product Create Requested': props<{ product: MangaProduct }>(),
    'Product Created': props<{ product: MangaProduct }>(),
    'Product Create Failed': props<{ message: string }>(),
    'Product Update Requested': props<{ productId: string; changes: Partial<MangaProduct> }>(),
    'Product Updated': props<{ product: MangaProduct }>(),
    'Product Update Failed': props<{ message: string }>(),
  },
});
