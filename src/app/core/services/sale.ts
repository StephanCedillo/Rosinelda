import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { CartService } from './cart';

export type SalePaymentMethod = 'cash' | 'card' | 'transfer';

export interface CreateSaleRequest {
  userId: number;
  items: Array<{ productId: number; quantity: number }>;
  paymentMethod: SalePaymentMethod;
  discountCents?: number;
  receivedCents?: number | null;
  reference?: string | null;
  customerName?: string;
  customerDoc?: string | null;
  cardToken?: string;
  simulateCardDecline?: boolean;
}

export interface SaleResult {
  saleId: number;
  paymentId: number;
  invoiceId: number;
  invoiceNumber: number;
  subtotalCents: number;
  discountCents: number;
  taxRateBp: number;
  taxCents: number;
  totalCents: number;
  receivedCents: number | null;
  changeCents: number | null;
  paymentMethod: SalePaymentMethod;
  reference: string | null;
}

@Injectable({
  providedIn: 'root',
})
export class SaleService {
  private readonly http = inject(HttpClient);
  private readonly cart = inject(CartService);

  readonly loading = signal(false);
  readonly lastSale = signal<SaleResult | null>(null);

  createSale(input: {
    userId: number;
    paymentMethod: SalePaymentMethod;
    customerName?: string;
    customerDoc?: string | null;
    receivedCents?: number | null;
    reference?: string | null;
    cardToken?: string;
    simulateCardDecline?: boolean;
    clearCartOnSuccess?: boolean;
  }) {
    const payload: CreateSaleRequest = {
      userId: input.userId,
      paymentMethod: input.paymentMethod,
      items: this.cart.lines().map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
      })),
      discountCents: this.cart.appliedDiscountCents(),
      receivedCents: input.receivedCents ?? null,
      reference: input.reference ?? null,
      customerName: input.customerName,
      customerDoc: input.customerDoc ?? null,
      cardToken: input.cardToken,
      simulateCardDecline: input.simulateCardDecline,
    };

    this.loading.set(true);

    return this.http.post<SaleResult>('/api/sales', payload).pipe(
      tap((res) => {
        this.lastSale.set(res);
        if (input.clearCartOnSuccess !== false) {
          this.cart.clear();
        }
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  clearLastSale(): void {
    this.lastSale.set(null);
  }
}