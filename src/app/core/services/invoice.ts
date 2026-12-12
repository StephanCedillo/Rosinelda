import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

export type InvoiceStatusFilter = 'issued' | 'voided' | '';

export interface InvoiceRecord {
  id: number;
  number: number;
  saleId: number;
  customerName: string;
  customerDoc: string | null;
  paymentMethod: string;
  status: 'issued' | 'voided' | string;
  voidReason: string | null;
  voidedAt: string | null;
  createdAt: string;
  subtotalCents: number;
  discountCents: number;
  taxRateBp: number;
  taxCents: number;
  totalCents: number;
  saleStatus: string;
  cashierName: string | null;
}

export interface InvoiceListResult {
  invoices: InvoiceRecord[];
  total: number;
  limit: number;
  offset: number;
}

export interface InvoiceDetailResult {
  invoice: InvoiceRecord;
  items: Array<{
    id: number;
    productId: number;
    productName: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
  }>;
  payments: Array<{
    id: number;
    method: string;
    status: string;
    amountCents: number;
    receivedCents: number | null;
    changeCents: number | null;
    reference: string | null;
    createdAt: string;
  }>;
}

export interface VoidInvoiceResult {
  invoiceId: number;
  invoiceNumber: number;
  saleId: number;
  status: 'voided';
  voidReason: string;
  returnedSupplies: Array<{
    supplyId: number;
    supplyName: string;
    returnedQuantity: number;
  }>;
}

@Injectable({
  providedIn: 'root',
})
export class InvoiceService {
  private readonly http = inject(HttpClient);

  readonly voiding = signal(false);

  list(query?: {
    status?: InvoiceStatusFilter;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    let params = new HttpParams();
    if (query?.status) {
      params = params.set('status', query.status);
    }
    if (query?.search?.trim()) {
      params = params.set('search', query.search.trim());
    }
    if (query?.limit !== undefined) {
      params = params.set('limit', String(query.limit));
    }
    if (query?.offset !== undefined) {
      params = params.set('offset', String(query.offset));
    }

    return this.http.get<InvoiceListResult>('/api/invoices', { params });
  }

  getById(id: number) {
    return this.http.get<InvoiceDetailResult>(`/api/invoices/${id}`);
  }

  voidById(id: number, payload?: { reason?: string; userId?: number }) {
    this.voiding.set(true);

    return this.http
      .post<VoidInvoiceResult>(`/api/invoices/${id}`, {
        reason: payload?.reason,
        userId: payload?.userId,
      })
      .pipe(finalize(() => this.voiding.set(false)));
  }
}