import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, PercentPipe } from '@angular/common';

export interface ApiPromotion {
  id: number | string;
  title?: string;
  name?: string;
  description?: string | null;
  discountPercent?: number | null;
  discount_percent?: number | null;
  promoPrice?: number | null;
  promo_price?: number | null;
  promo_price_cents?: number | null;
  badge?: string | null;
  active?: boolean | number;
}

@Component({
  selector: 'app-promotions-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, PercentPipe],
  templateUrl: './promotions-page.html',
  styleUrl: './promotions-page.scss',
})
export class PromotionsPage {
  private readonly http = inject(HttpClient);

  readonly initialPromotions = input<ApiPromotion[] | null>(null);

  readonly promotions = signal<ApiPromotion[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const provided = this.initialPromotions();
      if (provided !== null) {
        this.promotions.set(provided);
        this.loading.set(false);
        this.error.set(null);
      } else {
        this.fetchPromotions();
      }
    });
  }

  getTitle(promo: ApiPromotion): string {
    return (promo.title ?? promo.name ?? 'Promoción especial').trim();
  }

  getDiscountRatio(promo: ApiPromotion): number | null {
    const raw = promo.discountPercent ?? promo.discount_percent;
    if (raw == null || Number(raw) <= 0) return null;
    return Number(raw) > 1 ? Number(raw) / 100 : Number(raw);
  }

  getPromoPriceDollars(promo: ApiPromotion): number | null {
    if (promo.promo_price_cents != null && Number(promo.promo_price_cents) > 0) {
      return Number(promo.promo_price_cents) / 100;
    }
    const raw = promo.promoPrice ?? promo.promo_price;
    if (raw == null || Number(raw) <= 0) return null;
    return Number(raw);
  }

  fetchPromotions(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http
      .get<ApiPromotion[] | { data?: ApiPromotion[]; promotions?: ApiPromotion[] }>('/api/promotions')
      .subscribe({
        next: (res) => {
          const list = Array.isArray(res) ? res : (res.promotions ?? res.data ?? []);
          this.promotions.set(list);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('No se pudieron cargar las promociones desde la API.');
          this.loading.set(false);
        },
      });
  }
}