import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';

export interface ApiProduct {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  price_cents: number;
  image_url: string | null;
  active: number;
  category: string;
}

@Component({
  selector: 'app-catalog-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.scss',
})
export class CatalogPage {
  private readonly http = inject(HttpClient);

  readonly initialProducts = input<ApiProduct[] | null>(null);

  readonly products = signal<ApiProduct[]>([]);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);
  readonly selectedCategory = signal<string>('Todos');
  readonly searchQuery = signal<string>('');

  readonly categories = computed(() => {
    const set = new Set<string>(['Todos']);
    for (const item of this.products()) {
      if (item.category) {
        set.add(item.category);
      }
    }
    return Array.from(set);
  });

  getWhatsAppUrl(productName: string): string {
  const phone = '593964144015';
  const message = `Hola, quiero pedir: ${productName}`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

  readonly filteredProducts = computed(() => {
    const activeCat = this.selectedCategory();
    const query = this.searchQuery().trim().toLowerCase();

    return this.products().filter((p) => {
      const matchesCat = activeCat === 'Todos' || p.category === activeCat;
      if (!matchesCat) return false;
      if (!query) return true;

      const nameMatch = p.name.toLowerCase().includes(query);
      const descMatch = (p.description ?? '').toLowerCase().includes(query);
      const catMatch = (p.category ?? '').toLowerCase().includes(query);
      return nameMatch || descMatch || catMatch;
    });
  });

  constructor() {
    effect(() => {
      const provided = this.initialProducts();
      if (provided !== null) {
        this.products.set(provided);
        this.loading.set(false);
        this.error.set(null);
      } else {
        this.fetchCatalog();
      }
    });
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
  }

  onSearchInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement | null;
    this.searchQuery.set(inputEl?.value ?? '');
  }

  clearFilters(): void {
    this.selectedCategory.set('Todos');
    this.searchQuery.set('');
  }

  getPriceDollars(product: ApiProduct): number {
    return (product.price_cents ?? 0) / 100;
  }

  getImageUrl(product: ApiProduct): string | null {
    const url = product.image_url?.trim();
    return url ? url : null;
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.closest('.product-card__media')?.classList.add('is-no-image');
      img.remove();
    }
  }

  fetchCatalog(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http.get<ApiProduct[]>('/api/products').subscribe({
      next: (rows) => {
        this.products.set(Array.isArray(rows) ? rows : []);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el catálogo desde la API.');
        this.loading.set(false);
      },
    });
  }
}