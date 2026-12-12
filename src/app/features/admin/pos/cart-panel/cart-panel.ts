import { CommonModule } from '@angular/common';
import { Component, computed, inject, output } from '@angular/core';
import { CartService } from '../../../../core/services/cart';
import { DiscountInput } from '../discount-input/discount-input';

@Component({
  selector: 'app-cart-panel',
  imports: [CommonModule, DiscountInput],
  templateUrl: './cart-panel.html',
  styleUrl: './cart-panel.scss',
})

export class CartPanel {
  readonly cart = inject(CartService);
  readonly proceedToPayment = output<void>();

  readonly taxPercentLabel = computed(() =>
    (this.cart.taxRateBp() / 100).toFixed(2).replace(/\.00$/, ''),
  );

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}