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

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly api = inject(ApiService);

  getSupplies(): Observable<Supply[]> {
    return this.api.get<Supply[]>('/inventory/supplies');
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
    const isRemove = payload.mode === 'remove' || payload.type === 'out' || (payload.delta ?? 0) < 0;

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