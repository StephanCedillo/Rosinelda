import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  RestockPayload,
  StockMovement,
  Supply,
} from '../models/inventory.model';
import { ApiService } from './api';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly api = inject(ApiService);

  getSupplies(): Observable<Supply[]> {
    return this.api.get<Supply[]>('/inventory/supplies');
  }

  restockSupply(payload: RestockPayload): Observable<Supply> {
    return this.api.post<Supply>('/inventory/restock', payload);
  }

  getMovements(supplyId?: number): Observable<StockMovement[]> {
    const query = supplyId !== undefined ? `?supplyId=${supplyId}` : '';
    return this.api.get<StockMovement[]>(`/inventory/movements${query}`);
  }
}