import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { SalePaymentMethod } from './sale';

export interface SimulatePaymentRequest {
  method: SalePaymentMethod;
  amountCents: number;
  receivedCents?: number | null;
  reference?: string | null;
  simulateDecline?: boolean;
}

export interface SimulatePaymentResult {
  status: 'approved' | 'rejected';
  method: SalePaymentMethod;
  amountCents: number;
  receivedCents: number | null;
  changeCents: number | null;
  reference: string;
  error?: string;
  code?: string;
}

@Injectable({
  providedIn: 'root',
})
export class PaymentService {
  private readonly http = inject(HttpClient);

  readonly loading = signal(false);
  readonly lastSimulation = signal<SimulatePaymentResult | null>(null);

  simulate(payload: SimulatePaymentRequest) {
    this.loading.set(true);

    return this.http
      .post<SimulatePaymentResult>('/api/payments/simulate', payload)
      .pipe(
        tap((res) => this.lastSimulation.set(res)),
        finalize(() => this.loading.set(false)),
      );
  }

  clear(): void {
    this.lastSimulation.set(null);
  }
}