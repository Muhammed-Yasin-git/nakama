import type { MangaProduct } from '../../../../core/interfaces/manga-product.interface';

/** New products receive a timestamp; edits preserve the persisted value, even when a legacy record has none. */
export function productCreatedAt(existing: Pick<MangaProduct, 'createdAt'> | null, now = new Date()): string | undefined {
  return existing ? existing.createdAt : now.toISOString();
}
