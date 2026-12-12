
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { CartService } from '../../../../core/services/cart';
import { SalePaymentMethod, SaleService, SaleResult } from '../../../../core/services/sale';
import { PaymentConfirmPayload, PaymentDialog } from '../../payment/payment-dialog/payment-dialog';
import { CartPanel } from '../cart-panel/cart-panel';
import { PosCatalogProduct, ProductGrid } from '../product-grid/product-grid';

@Component({
  selector: 'app-pos-page',
  imports: [CommonModule, ProductGrid, CartPanel, PaymentDialog],
  templateUrl: './pos-page.html',
  styleUrl: './pos-page.scss',
})

export class PosPage implements OnInit {
  private readonly http = inject(HttpClient);
  readonly cart = inject(CartService);
  readonly saleService = inject(SaleService);

  readonly products = signal<PosCatalogProduct[]>([]);
  readonly loadingProducts = signal<boolean>(false);
  readonly paymentDialogOpen = signal<boolean>(false);
  readonly errorMsg = signal<string | null>(null);
  readonly lastCompletedSale = signal<SaleResult | null>(null);

  // Reemplaza por el id de sesión del cajero autenticado cuando conectes AuthService
  readonly activeUserId = signal<number>(1);
readonly mobileCartOpen = signal(false);

toggleMobileCart(): void {
  this.mobileCartOpen.update((open) => !open);
}

closeMobileCart(): void {
  this.mobileCartOpen.set(false);
}


  ngOnInit(): void {
    this.cart.loadTaxRate();
    this.loadProducts();
  }

  loadProducts(): void {
    this.loadingProducts.set(true);
    this.errorMsg.set(null);

    this.http.get<any>('/api/products').subscribe({
      next: (res) => {
        const list = Array.isArray(res) ? res : (res?.products ?? []);
        const mapped: PosCatalogProduct[] = list.map((p: any) => ({
          id: Number(p.id),
          name: String(p.name),
          priceCents: Number(p.priceCents ?? p.price_cents ?? 0),
          imageUrl: p.imageUrl ?? p.image_url ?? null,
          category: p.categoryName ?? p.category_name ?? p.category ?? null,
          active: p.active ?? 1,
        }));
        this.products.set(mapped);
        this.loadingProducts.set(false);
      },
      error: () => {
        this.errorMsg.set('No se pudieron cargar los productos.');
        this.loadingProducts.set(false);
      },
    });
  }

  onProductSelected(product: PosCatalogProduct): void {
    this.errorMsg.set(null);
    this.cart.addProduct(product, 1);
  }

  openPaymentDialog(): void {
    this.mobileCartOpen.set(false);
    if (this.cart.lines().length === 0 || this.cart.totalCents() <= 0) return;
    this.errorMsg.set(null);
    this.paymentDialogOpen.set(true);
  }

  closePaymentDialog(): void {
    if (this.saleService.loading()) return;
    this.paymentDialogOpen.set(false);
  }

  onConfirmPayment(payment: PaymentConfirmPayload): void {
    this.errorMsg.set(null);

    this.saleService
      .createSale({
        userId: this.activeUserId(),
        paymentMethod: payment.method as SalePaymentMethod,
        receivedCents: payment.receivedCents ?? null,
        reference: payment.reference ?? null,
        customerName: payment.customerName || 'Consumidor Final',
        customerDoc: payment.customerDoc ?? null,
        simulateCardDecline: payment.simulateDecline ?? false,
      })
      .subscribe({
        next: (saleRes) => {
          this.lastCompletedSale.set(saleRes);
          this.paymentDialogOpen.set(false);
        },
        error: (err) => {
          const serverError =
            err?.error?.error ||
            err?.message ||
            'No se pudo completar la venta.';
          this.errorMsg.set(serverError);
        },
      });
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}