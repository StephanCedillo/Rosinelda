import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Product, ProductCategory } from '../../../../core/models/product.model';
import { ProductService } from '../../../../core/services/product';
import { ToastService } from '../../../../core/services/toast';
import { MoneyPipe } from '../../../../shared/pipes/money-pipe';
import { ProductForm } from '../product-form/product-form';
import { RecipeEditor } from '../recipe-editor/recipe-editor';

@Component({
  selector: 'app-product-list-page',
  imports: [
    CommonModule,
    FormsModule,
    MoneyPipe,
    ProductForm,
    RecipeEditor,
  ],
  templateUrl: './product-list-page.html',
  styleUrl: './product-list-page.scss',
})
export class ProductListPage implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly toast = inject(ToastService);

  products = signal<Product[]>([]);
  categories = signal<ProductCategory[]>([]);
  loading = signal(false);
  showForm = signal(false);
  selectedProduct = signal<Product | null>(null);
  editingRecipeProduct = signal<Product | null>(null);

  searchTerm = '';
  selectedCategoryId: number | null = null;

  filteredProducts = computed(() => {
    const list = this.products();
    if (!Array.isArray(list)) return [];

    const term = this.searchTerm.trim().toLowerCase();
    const catId = this.selectedCategoryId;

    return list.filter((p) => {
      const matchesCat = catId === null || p.categoryId === catId;
      const matchesTerm =
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.description ?? '').toLowerCase().includes(term);
      return matchesCat && matchesTerm;
    });
  });

  ngOnInit(): void {
    this.loadData();
  }

  private extractList<T>(res: unknown, keys: string[]): T[] {
    if (Array.isArray(res)) return res as T[];
    if (res && typeof res === 'object') {
      const record = res as Record<string, unknown>;
      for (const key of keys) {
        if (Array.isArray(record[key])) {
          return record[key] as T[];
        }
      }
    }
    return [];
  }

  loadData(): void {
    this.loading.set(true);

    this.productService.getCategories().subscribe({
      next: (res) => {
        this.categories.set(
          this.extractList<ProductCategory>(res, ['categories', 'data', 'items']),
        );
      },
      error: () => this.categories.set([]),
    });

    this.productService
      .getProducts()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.products.set(
            this.extractList<Product>(res, ['products', 'data', 'items']),
          );
        },
        error: (err) => {
          console.error('Error cargando productos:', err);
          this.products.set([]);
          this.toast.error('No se pudieron cargar los productos');
        },
      });
  }

  openNewProduct(): void {
    this.selectedProduct.set(null);
    this.showForm.set(true);
  }

  editProduct(product: Product): void {
    this.selectedProduct.set(product);
    this.showForm.set(true);
  }

  closeForm(): void {
    this.showForm.set(false);
    this.selectedProduct.set(null);
  }

  onSaved(): void {
    this.closeForm();
    this.loadData();
    this.toast.success('Producto guardado');
  }

  removeProduct(product: Product): void {
    this.productService.deleteProduct(product.id).subscribe({
      next: () => {
        this.loadData();
        this.toast.success('Producto eliminado');
      },
    });
  }
}