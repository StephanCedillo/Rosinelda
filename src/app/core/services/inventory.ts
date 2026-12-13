import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  RestockPayload,
  StockMovement,
  Supply,
} from '../models/inventory.model';
import { ApiService } from './api';

export interface StockAdjustPayload extends RestockPayload {
  supply_id?: number;
  mode?: 'add' | 'remove';
  delta?: number;
  type?: 'in' | 'out';
}

export interface CreateSupplyPayload {
  name: string;
  unit: 'g' | 'ml' | 'unidad';
  stock?: number;
  min_stock?: number;
  minStock?: number;
}

export interface UpdateSupplyPayload {
  id: number;
  name?: string;
  unit?: 'g' | 'ml' | 'unidad';
  min_stock?: number;
  minStock?: number;
  active?: boolean | number;
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly api = inject(ApiService);

  getSupplies(): Observable<Supply[]> {
    return this.api.get<Supply[]>('/inventory/supplies');
  }

  createSupply(payload: CreateSupplyPayload): Observable<Supply> {
    const min = Number(payload.min_stock ?? payload.minStock ?? 0);
    const stock = Number(payload.stock ?? 0);
    return this.api.post<Supply>('/inventory/supplies', {
      name: payload.name.trim(),
      unit: payload.unit,
      stock,
      min_stock: min,
      minStock: min,
    });
  }

  updateSupply(payload: UpdateSupplyPayload): Observable<Supply> {
    const min =
      payload.min_stock !== undefined || payload.minStock !== undefined
        ? Number(payload.min_stock ?? payload.minStock ?? 0)
        : undefined;

    return this.api.patch<Supply>('/inventory/supplies', {
      ...payload,
      ...(min !== undefined ? { min_stock: min, minStock: min } : {}),
    });
  }

  restockSupply(payload: StockAdjustPayload): Observable<Supply> {
    const cleanId = Number(payload.supply_id ?? payload.supplyId);
    return this.api.post<Supply>('/inventory/restock', {
      ...payload,
      supplyId: cleanId,
      supply_id: cleanId,
    });
  }

  adjustSupply(payload: StockAdjustPayload): Observable<Supply> {
    const cleanId = Number(payload.supply_id ?? payload.supplyId);
    const qty = Math.abs(Number(payload.quantity));
    const isRemove =
      payload.mode === 'remove' ||
      payload.type === 'out' ||
      (payload.delta ?? 0) < 0;

    return this.api.post<Supply>('/inventory/restock', {
      ...payload,
      supplyId: cleanId,
      supply_id: cleanId,
      quantity: qty,
      mode: isRemove ? 'remove' : 'add',
      type: isRemove ? 'out' : 'in',
      delta: isRemove ? -qty : qty,
    });
  }

  getMovements(supplyId?: number): Observable<StockMovement[]> {
    const query = supplyId !== undefined ? `?supplyId=${supplyId}` : '';
    return this.api.get<StockMovement[]>(`/inventory/movements${query}`);
  }
}