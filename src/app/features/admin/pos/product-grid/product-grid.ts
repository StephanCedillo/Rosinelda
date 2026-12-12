import { CommonModule } from '@angular/common';
import { Component, computed, input, output, signal } from '@angular/core';
import { CartProductRef } from '../../../../core/services/cart';

export interface PosCatalogProduct extends CartProductRef {
  category?: string | null;
  active?: boolean | number;
}

@Component({
  selector: 'app-product-grid',
  imports: [CommonModule],
  templateUrl: './product-grid.html',
  styleUrl: './product-grid.scss',
})
export class ProductGrid {
  readonly products = input<PosCatalogProduct[]>([]);
  readonly selectProduct = output<PosCatalogProduct>();

  readonly query = signal<string>('');

  readonly filteredProducts = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.products().filter((p) => {
      const isActive = p.active === undefined ? true : Boolean(p.active);
      if (!isActive) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q)
      );
    });
  });

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}