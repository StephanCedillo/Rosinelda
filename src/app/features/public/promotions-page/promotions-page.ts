import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe, PercentPipe } from '@angular/common';

export interface ApiPromotion {
  id: number | string;
  name?: string;
  title?: string;
  description?: string | null;
  discountBp?: number | null;
  discount_bp?: number | null;
  discountPercent?: number | null;
  discount_percent?: number | null;
  discountCents?: number | null;
  discount_cents?: number | null;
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
      if (provided && provided.length > 0) {
        this.promotions.set(this.filterActive(provided));
        this.loading.set(false);
        this.error.set(null);
      } else {
        this.fetchPromotions();
      }
    });
  }

  private filterActive(list: ApiPromotion[]): ApiPromotion[] {
    return list.filter(
      (p) => p.active === undefined || p.active === true || Number(p.active) === 1
    );
  }

  getTitle(promo: ApiPromotion): string {
    return (promo.name ?? promo.title ?? 'Promoción especial').trim();
  }

  getDiscountRatio(promo: ApiPromotion): number | null {
    const bp = promo.discountBp ?? promo.discount_bp;
    if (bp != null && Number(bp) > 0) {
      return Math.min(1, Number(bp) / 10000);
    }

    const raw = promo.discountPercent ?? promo.discount_percent;
    if (raw == null || Number(raw) <= 0) return null;
    return Number(raw) > 1 ? Number(raw) / 100 : Number(raw);
  }

  getPromoPriceDollars(promo: ApiPromotion): number | null {
    if (promo.promo_price_cents != null && Number(promo.promo_price_cents) > 0) {
      return Number(promo.promo_price_cents) / 100;
    }
    const cents = promo.discountCents ?? promo.discount_cents;
    if (cents != null && Number(cents) > 0) {
      return Number(cents) / 100;
    }
    const raw = promo.promoPrice ?? promo.promo_price;
    if (raw == null || Number(raw) <= 0) return null;
    return Number(raw);
  }

  fetchPromotions(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http
      .get<
        | ApiPromotion[]
        | {
            data?: ApiPromotion[];
            promotions?: ApiPromotion[];
            items?: ApiPromotion[];
            rows?: ApiPromotion[];
          }
      >('/api/promotions?active=1')
      .subscribe({
        next: (res) => {
          const rawList = Array.isArray(res)
            ? res
            : (res.promotions ?? res.data ?? res.items ?? res.rows ?? []);
          this.promotions.set(this.filterActive(rawList));
          this.loading.set(false);
        },
        error: (err) => {
          const serverMsg =
            typeof err?.error === 'object' && err?.error?.error
              ? err.error.error
              : 'No se pudieron cargar las promociones desde la API.';
          this.error.set(serverMsg);
          this.loading.set(false);
        },
      });
  }
  getPromoAmountDollars(promo: ApiPromotion): number | null {
    if (promo.promo_price_cents != null && Number(promo.promo_price_cents) > 0) {
      return Number(promo.promo_price_cents) / 100;
    }
    const rawPrice = promo.promoPrice ?? promo.promo_price;
    if (rawPrice != null && Number(rawPrice) > 0) {
      return Number(rawPrice);
    }
    const cents = promo.discountCents ?? promo.discount_cents;
    if (cents != null && Number(cents) > 0) {
      return Number(cents) / 100;
    }
    return null;
  }

  getPromoAmountLabel(promo: ApiPromotion): string {
    const hasExplicitPromoPrice =
      (promo.promo_price_cents != null && Number(promo.promo_price_cents) > 0) ||
      (promo.promoPrice ?? promo.promo_price) != null;
    return hasExplicitPromoPrice ? 'Precio promo' : 'Descuento directo';
  }
}