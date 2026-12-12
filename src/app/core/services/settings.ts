import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { CartService } from './cart';

export interface TaxSettingsResponse {
  taxRateBp: number;
  ivaRate?: number;
}
export interface ContactSettings {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
}



@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly cart = inject(CartService);

  private readonly _taxRateBp = signal<number>(1500);
  readonly taxRateBp = this._taxRateBp.asReadonly();

  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);

  readonly taxPercent = computed(() => Number((this._taxRateBp() / 100).toFixed(2)));

  loadTaxRate() {
    this.loading.set(true);

    return this.http.get<TaxSettingsResponse>('/api/settings/tax').pipe(
      tap((res) => {
        if (typeof res?.taxRateBp === 'number' && Number.isFinite(res.taxRateBp)) {
          const bp = Math.round(res.taxRateBp);
          this._taxRateBp.set(bp);
          this.cart.setTaxRateBp(bp);
        }
      }),
      finalize(() => this.loading.set(false)),
    );
  }

  updateTaxRateBp(taxRateBp: number) {
    const cleanBp = Math.max(0, Math.min(10000, Math.round(taxRateBp)));
    this.saving.set(true);

    return this.http
      .put<TaxSettingsResponse>('/api/settings/tax', { taxRateBp: cleanBp })
      .pipe(
        tap((res) => {
          const updatedBp =
            typeof res?.taxRateBp === 'number' && Number.isFinite(res.taxRateBp)
              ? Math.round(res.taxRateBp)
              : cleanBp;
          this._taxRateBp.set(updatedBp);
          this.cart.setTaxRateBp(updatedBp);
        }),
        finalize(() => this.saving.set(false)),
      );
  }
  loadContactInfo() {
    return this.http.get<ContactSettings>('/api/settings/contact');
  }

  updateContactInfo(payload: ContactSettings) {
    return this.http.put<ContactSettings & { message?: string }>('/api/settings/contact', payload);
  }
}