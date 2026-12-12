import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Recipe } from '../models/inventory.model';
import { Product, ProductCategory, ProductPayload } from '../models/product.model';
import { ApiService } from './api';
import { UploadService } from './upload';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly api = inject(ApiService);
  private readonly uploadService = inject(UploadService);

  getCategories(): Observable<ProductCategory[]> {
    return this.api.get<ProductCategory[]>('/categories');
  }

  getProducts(includeInactive = false): Observable<Product[]> {
    return this.api.get<Product[]>(
      '/products',
      includeInactive ? { includeInactive: true } : undefined,
    );
  }

  createProduct(payload: ProductPayload): Observable<Product> {
    return this.api.post<Product>('/products', payload);
  }

  updateProduct(id: number, payload: Partial<ProductPayload>): Observable<Product> {
    return this.api.put<Product>(`/products/${id}`, payload);
  }

  deleteProduct(id: number): Observable<void> {
    return this.api.delete<void>(`/products/${id}`);
  }

  uploadImage(file: File): Observable<{ url: string }> {
    return this.uploadService.uploadImage(file);
  }

  getRecipe(productId: number): Observable<Recipe[]> {
    return this.api.get<Recipe[]>(`/recipes/${productId}`);
  }

  saveRecipe(productId: number, items: Recipe[]): Observable<Recipe[]> {
    return this.api.put<Recipe[]>(`/recipes/${productId}`, { items });
  }
}