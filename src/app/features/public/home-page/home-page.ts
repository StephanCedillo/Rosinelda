import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ApiProduct, CatalogPage } from '../catalog-page/catalog-page';
import { PromotionsPage, ApiPromotion } from '../promotions-page/promotions-page';
import { ContactPage, ApiContactInfo } from '../contact-page/contact-page';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CatalogPage, PromotionsPage, ContactPage],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage implements OnInit {
  private readonly http = inject(HttpClient);

  readonly products = signal<ApiProduct[]>([]);
  readonly promotions = signal<ApiPromotion[]>([]);
  readonly contactInfo = signal<ApiContactInfo | null>(null);
  readonly loading = signal<boolean>(true);

  ngOnInit(): void {
    forkJoin({
      products: this.http
        .get<ApiProduct[] | { data?: ApiProduct[]; products?: ApiProduct[] }>('/api/products')
        .pipe(catchError(() => of([]))),
      promotions: this.http
        .get<ApiPromotion[] | { data?: ApiPromotion[]; promotions?: ApiPromotion[] }>('/api/promotions')
        .pipe(catchError(() => of([]))),
      settings: this.http
        .get<ApiContactInfo & { data?: ApiContactInfo }>('/api/settings/tax')
        .pipe(catchError(() => of(null))),
    }).subscribe(({ products, promotions, settings }) => {
      const prodList = Array.isArray(products) ? products : (products?.products ?? products?.data ?? []);
      const promoList = Array.isArray(promotions)
        ? promotions
        : (promotions?.promotions ?? promotions?.data ?? []);

      this.products.set(prodList);
      this.promotions.set(promoList);
      this.contactInfo.set(settings ? (settings.data ?? settings) : null);
      this.loading.set(false);
    });
  }

  scrollTo(sectionId: string): void {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onShowcaseImgError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.closest('.showcase-card')?.classList.add('is-fallback');
      img.style.display = 'none';
    }
  }
}