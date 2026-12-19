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
  sagaId: string;
  sagaSlug: string;
}

