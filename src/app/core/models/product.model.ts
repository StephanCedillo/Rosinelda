export interface ProductCategory {
  id: number;
  name: string;
}

export interface Product {
  id: number;
  categoryId: number;
  categoryName?: string;
  name: string;
  description: string | null;
  priceCents: number;
  imageUrl: string | null;
  active: boolean;
}

export interface ProductPayload {
  categoryId: number;
  name: string;
  description?: string | null;
  priceCents: number;
  imageUrl?: string | null;
  active?: boolean;
}

export interface Promotion {
  id: number;
  name: string;
  discountPercent?: number;
  active: boolean;
}