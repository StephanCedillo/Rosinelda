import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CartService } from '../../../../core/services/cart';

export interface ActivePromotionOption {
  id: number;
  name: string;
  discountCents: number;
  discountBp: number;
  active: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

@Component({
  selector: 'app-discount-input',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './discount-input.html',
  styleUrl: './discount-input.scss',
})
export class DiscountInput implements OnInit {
  private readonly http = inject(HttpClient);
  readonly cart = inject(CartService);

  readonly amountUsd = signal<string>('');
  readonly availablePromotions = signal<ActivePromotionOption[]>([]);
  readonly selectedPromotionId = signal<number | null>(null);

  constructor() {
    effect(() => {
      const cents = this.cart.appliedDiscountCents();
      if (cents === 0) {
        if (this.amountUsd() !== '') {
          this.amountUsd.set('');
        }
        if (this.selectedPromotionId() !== null) {
          this.selectedPromotionId.set(null);
        }
      }
    });

    effect(() => {
      const subtotal = this.cart.subtotalCents();
      const promoId = this.selectedPromotionId();
      if (promoId !== null) {
        const promo = this.availablePromotions().find((p) => p.id === promoId);
        if (promo) {
          this.applyPromotionDiscount(promo, subtotal);
        }
      }
    });
  }

  ngOnInit(): void {
    this.loadActivePromotions();
  }

  loadActivePromotions(): void {
    this.http.get<any>('/api/promotions?active=1').subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : (res?.promotions ?? res?.data ?? []);
        const today = new Date().toISOString().slice(0, 10);

        const parsed: ActivePromotionOption[] = list
          .map((raw: any) => ({
            id: Number(raw?.id),
            name: String(raw?.name ?? raw?.title ?? 'Promoción').trim(),
            discountCents: Number(raw?.discountCents ?? raw?.discount_cents ?? 0),
            discountBp: Number(raw?.discountBp ?? raw?.discount_bp ?? 0),
            active: Number(raw?.active ?? raw?.is_active ?? 1),
            startsAt: (raw?.startsAt ?? raw?.starts_at ?? null) as string | null,
            endsAt: (raw?.endsAt ?? raw?.ends_at ?? null) as string | null,
          }))
          .filter((p: ActivePromotionOption) => {
            if (!p.active) return false;
            if (p.discountCents <= 0 && p.discountBp <= 0) return false;
            if (p.startsAt && p.startsAt.slice(0, 10) > today) return false;
            if (p.endsAt && p.endsAt.slice(0, 10) < today) return false;
            return true;
          });

        this.availablePromotions.set(parsed);
      },
      error: () => {
        this.availablePromotions.set([]);
      },
    });
  }

  private applyPromotionDiscount(promo: ActivePromotionOption, subtotalCents: number): void {
    if (subtotalCents <= 0) {
      this.amountUsd.set('0.00');
      this.cart.setDiscountCents(0);
      return;
    }

    const percentCents =
      promo.discountBp > 0 ? Math.round((subtotalCents * promo.discountBp) / 10000) : 0;
    const totalCents = Math.min(subtotalCents, promo.discountCents + percentCents);

    this.amountUsd.set((totalCents / 100).toFixed(2));
    this.cart.setDiscountCents(totalCents);
  }

  onSelectPromotion(event: Event): void {
    const rawVal = (event.target as HTMLSelectElement).value;
    if (!rawVal) {
      this.selectedPromotionId.set(null);
      this.clearDiscount();
      return;
    }

    const promoId = Number(rawVal);
    const promo = this.availablePromotions().find((p) => p.id === promoId);
    if (!promo) return;

    this.selectedPromotionId.set(promo.id);
    this.applyPromotionDiscount(promo, this.cart.subtotalCents());
  }

  formatPromotionBadge(promo: ActivePromotionOption): string {
    const parts: string[] = [];
    if (promo.discountCents > 0) {
      parts.push(`-$${(promo.discountCents / 100).toFixed(2)}`);
    }
    if (promo.discountBp > 0) {
      parts.push(`-${(promo.discountBp / 100).toFixed(2).replace(/\.00$/, '')}%`);
    }
    return parts.join(' + ');
  }

  onAmountChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const raw = input.value;
    this.amountUsd.set(raw);
    this.selectedPromotionId.set(null);

    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      this.cart.setDiscountCents(0);
      return;
    }

    const cents = Math.round(parsed * 100);
    this.cart.setDiscountCents(cents);
  }

  clearDiscount(): void {
    this.selectedPromotionId.set(null);
    this.amountUsd.set('');
    this.cart.setDiscountCents(0);
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}