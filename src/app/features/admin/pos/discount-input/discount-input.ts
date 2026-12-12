
import { CommonModule } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { CartService } from '../../../../core/services/cart';
@Component({
  selector: 'app-discount-input',
  imports: [CommonModule],
  templateUrl: './discount-input.html',
  styleUrl: './discount-input.scss',
})

export class DiscountInput {
  readonly cart = inject(CartService);

  readonly amountUsd = signal<string>('');

  constructor() {
    effect(() => {
      const cents = this.cart.appliedDiscountCents();
      if (cents === 0 && this.amountUsd() !== '') {
        this.amountUsd.set('');
      }
    });
  }

  onAmountChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const raw = input.value;
    this.amountUsd.set(raw);

    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      this.cart.setDiscountCents(0);
      return;
    }

    const cents = Math.round(parsed * 100);
    this.cart.setDiscountCents(cents);
  }

  clearDiscount(): void {
    this.amountUsd.set('');
    this.cart.setDiscountCents(0);
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}