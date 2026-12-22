import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';

export type ProductSortKey =
  | 'newest'
  | 'oldest'
  | 'volume-asc'
  | 'volume-desc'
  | 'original-asc'
  | 'original-desc'
  | 'discounted-asc'
  | 'discounted-desc'
  | 'stock-asc'
  | 'stock-desc';

/**
 * Admin catalogue date sorts treat legacy rows as predating timestamped rows.
 * They use catalogue insertion order for legacy rows and never invent dates.
 */
export function sortProducts(products: readonly MangaProduct[], key: ProductSortKey, stockAlertsOnly = false): MangaProduct[] {
  return products.map((product, index) => ({ product, index })).sort((a, b) => {
    if (stockAlertsOnly) return a.product.stock - b.product.stock || a.index - b.index;
    switch (key) {
      case 'newest': return compareCreatedAt(a.product, b.product, false, a.index, b.index);
      case 'oldest': return compareCreatedAt(a.product, b.product, true, a.index, b.index);
      case 'volume-asc': return compareVolume(a.product.volume, b.product.volume, true, a.index, b.index);
      case 'volume-desc': return compareVolume(a.product.volume, b.product.volume, false, a.index, b.index);
      case 'original-asc': return compareOptionalNumber(a.product.originalPrice, b.product.originalPrice, true, a.index, b.index);
      case 'original-desc': return compareOptionalNumber(a.product.originalPrice, b.product.originalPrice, false, a.index, b.index);
      case 'discounted-asc': return compareNumber(a.product.price, b.product.price, true, a.index, b.index);
      case 'discounted-desc': return compareNumber(a.product.price, b.product.price, false, a.index, b.index);
      case 'stock-asc': return compareNumber(a.product.stock, b.product.stock, true, a.index, b.index);
      case 'stock-desc': return compareNumber(a.product.stock, b.product.stock, false, a.index, b.index);
    }
  }).map(({ product }) => product);
}

function compareCreatedAt(first: MangaProduct, second: MangaProduct, ascending: boolean, firstIndex: number, secondIndex: number): number {
  const firstTime = validTimestamp(first.createdAt);
  const secondTime = validTimestamp(second.createdAt);
  if (firstTime === null || secondTime === null) {
    if ((firstTime === null) !== (secondTime === null)) {
      // Oldest places legacy products first; Newest places them after timestamped products.
      return firstTime === null ? (ascending ? -1 : 1) : (ascending ? 1 : -1);
    }
    // Oldest follows catalogue insertion order; Newest reverses that legacy order.
    return ascending ? firstIndex - secondIndex : secondIndex - firstIndex;
  }
  const difference = ascending ? firstTime - secondTime : secondTime - firstTime;
  return difference || firstIndex - secondIndex;
}

function validTimestamp(value: string | undefined): number | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function compareNumber(first: number, second: number, ascending: boolean, firstIndex: number, secondIndex: number): number {
  const firstValid = Number.isFinite(first);
  const secondValid = Number.isFinite(second);
  if (firstValid !== secondValid) return firstValid ? -1 : 1;
  if (!firstValid) return firstIndex - secondIndex;
  const difference = ascending ? first - second : second - first;
  return difference || firstIndex - secondIndex;
}

function compareVolume(first: number, second: number, ascending: boolean, firstIndex: number, secondIndex: number): number {
  const firstValid = Number.isFinite(first) && first > 0;
  const secondValid = Number.isFinite(second) && second > 0;
  if (firstValid !== secondValid) return firstValid ? -1 : 1;
  if (!firstValid) return firstIndex - secondIndex;
  const difference = ascending ? first - second : second - first;
  return difference || firstIndex - secondIndex;
}

function compareOptionalNumber(first: number | null, second: number | null, ascending: boolean, firstIndex: number, secondIndex: number): number {
  const firstValue = first !== null && Number.isFinite(first) ? first : null;
  const secondValue = second !== null && Number.isFinite(second) ? second : null;
  if (firstValue === null || secondValue === null) {
    if ((firstValue === null) !== (secondValue === null)) return firstValue === null ? 1 : -1;
    return firstIndex - secondIndex;
  }
  const difference = ascending ? firstValue - secondValue : secondValue - firstValue;
  return difference || firstIndex - secondIndex;
}
