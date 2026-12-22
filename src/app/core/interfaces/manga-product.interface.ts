export interface MangaProduct {
  id: string;
  title: string;
  series: string;
  volume: number;
  edition: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number;
  coverImage: string | null;
  description: string;
  stock: number;
  rating: number;
  addedAt: string;
  /** Reliable catalogue creation time for newly created records; legacy rows may not have it. */
  createdAt?: string;
  sagaId: string;
  sagaSlug: string;
  /** Missing visibility keeps legacy catalogue records listed by default. */
  isListed?: boolean;
  imagePublicId?: string;
}

