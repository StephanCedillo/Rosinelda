import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { tap } from 'rxjs';

export interface CartProductRef {
  id: number;
  name: string;
  priceCents: number;
  imageUrl?: string | null;
}

export interface CartLine {
  product: CartProductRef;
  quantity: number;
}

interface TaxResponse {
  taxRateBp: number;
  ivaRate?: number;
}

@Injectable({
  providedIn: 'root',
})
export class CartService {
  private readonly http = inject(HttpClient);

  private readonly _lines = signal<CartLine[]>([]);
  private readonly _discountCents = signal<number>(0);
  private readonly _taxRateBp = signal<number>(1500);

  readonly lines = this._lines.asReadonly();
  readonly discountCents = this._discountCents.asReadonly();
  readonly taxRateBp = this._taxRateBp.asReadonly();

  readonly totalUnits = computed(() =>
    this._lines().reduce((sum, line) => sum + line.quantity, 0),
  );

  readonly subtotalCents = computed(() =>
    this._lines().reduce(
      (sum, line) => sum + Math.round(line.product.priceCents) * line.quantity,
      0,
    ),
  );

  readonly appliedDiscountCents = computed(() => {
    const subtotal = this.subtotalCents();
    const discount = Math.max(0, Math.round(this._discountCents()));
    return Math.min(subtotal, discount);
  });

  readonly taxableCents = computed(() =>
    Math.max(0, this.subtotalCents() - this.appliedDiscountCents()),
  );

  readonly taxCents = computed(() =>
    Math.round((this.taxableCents() * this._taxRateBp()) / 10000),
  );

  readonly totalCents = computed(() => this.taxableCents() + this.taxCents());

  loadTaxRate(): void {
    this.http.get<TaxResponse>('/api/settings/tax').subscribe({
      next: (res) => {
        if (typeof res?.taxRateBp === 'number' && Number.isFinite(res.taxRateBp)) {
          this._taxRateBp.set(Math.round(res.taxRateBp));
        }
      },
      error: () => {
        // Conserva el valor actual si no hay respuesta
      },
    });
  }

  refreshTaxRate() {
    return this.http.get<TaxResponse>('/api/settings/tax').pipe(
      tap((res) => {
        if (typeof res?.taxRateBp === 'number' && Number.isFinite(res.taxRateBp)) {
          this._taxRateBp.set(Math.round(res.taxRateBp));
        }
      }),
    );
  }

  setTaxRateBp(taxRateBp: number): void {
    if (Number.isFinite(taxRateBp) && taxRateBp >= 0 && taxRateBp <= 10000) {
      this._taxRateBp.set(Math.round(taxRateBp));
    }
  }

  setDiscountCents(discountCents: number): void {
    if (!Number.isFinite(discountCents) || discountCents <= 0) {
      this._discountCents.set(0);
      return;
    }
    this._discountCents.set(Math.round(discountCents));
  }

  addProduct(product: CartProductRef, quantity = 1): void {
    const qty = Math.max(1, Math.round(quantity));
    const current = this._lines();
    const index = current.findIndex((l) => l.product.id === product.id);

    if (index >= 0) {
      const next = [...current];
      next[index] = {
        ...next[index],
        quantity: next[index].quantity + qty,
      };
      this._lines.set(next);
    } else {
      this._lines.set([...current, { product, quantity: qty }]);
    }
  }

  setQuantity(productId: number, quantity: number): void {
    const qty = Math.round(quantity);
    if (qty <= 0) {
      this.removeProduct(productId);
      return;
    }

    this._lines.set(
      this._lines().map((line) =>
        line.product.id === productId ? { ...line, quantity: qty } : line,
      ),
    );
  }

  increment(productId: number): void {
    const line = this._lines().find((l) => l.product.id === productId);
    if (line) {
      this.setQuantity(productId, line.quantity + 1);
    }
  }

  decrement(productId: number): void {
    const line = this._lines().find((l) => l.product.id === productId);
    if (line) {
      this.setQuantity(productId, line.quantity - 1);
    }
  }

  removeProduct(productId: number): void {
    this._lines.set(this._lines().filter((l) => l.product.id !== productId));
  }

  clear(): void {
    this._lines.set([]);
    this._discountCents.set(0);
  }
}