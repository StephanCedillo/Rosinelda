export type SupplyUnit = 'g' | 'ml' | 'unidad';
export type StockMovementType = 'restock' | 'sale' | 'adjustment' | 'waste';

export interface Supply {
  id: number;
  name: string;
  unit: SupplyUnit;
  stock: number;
  minStock: number;
  active: boolean;
}

export interface Recipe {
  id?: number;
  productId?: number;
  supplyId: number;
  supplyName?: string;
  unit?: SupplyUnit;
  quantity: number;
}

export interface StockMovement {
  id: number;
  supplyId: number;
  supplyName?: string;
  unit?: SupplyUnit;
  type: StockMovementType;
  quantityDelta: number;
  note: string | null;
  createdAt: string;
}

export interface RestockPayload {
  supplyId: number;
  quantity: number;
  note?: string;
}