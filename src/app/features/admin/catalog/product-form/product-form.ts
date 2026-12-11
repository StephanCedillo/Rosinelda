
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Product, ProductCategory } from '../../../../core/models/product.model';
import { ProductService } from '../../../../core/services/product';
import { centsToUsd, usdToCents } from '../../../../core/utils/money';
@Component({
  selector: 'app-product-form',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './product-form.html',
  styleUrl: './product-form.scss',
})
export class ProductForm implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly productService = inject(ProductService);

  @Input() categories: ProductCategory[] = [];
  @Input() product: Product | null = null;
  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  saving = signal(false);
  uploading = signal(false);

  form = this.fb.group({
    name: ['', Validators.required],
    categoryId: [null as number | null, Validators.required],
    priceDollars: [0, [Validators.required, Validators.min(0)]],
    description: [''],
    imageUrl: [null as string | null],
    active: [true],
  });

  ngOnChanges(): void {
    if (this.product) {
      this.form.patchValue({
        name: this.product.name,
        categoryId: this.product.categoryId,
        priceDollars: centsToUsd(this.product.priceCents),
        description: this.product.description ?? '',
        imageUrl: this.product.imageUrl,
        active: this.product.active,
      });
    } else {
      this.form.reset({
        name: '',
        categoryId: this.categories[0]?.id ?? null,
        priceDollars: 0,
        description: '',
        imageUrl: null,
        active: true,
      });
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploading.set(true);
    this.productService.uploadImage(file).subscribe({
      next: (res) => {
        this.form.patchValue({ imageUrl: res.url });
        this.uploading.set(false);
      },
      error: () => this.uploading.set(false),
    });
  }

  submit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const payload = {
      name: raw.name!.trim(),
      categoryId: Number(raw.categoryId),
      priceCents: usdToCents(Number(raw.priceDollars)),
      description: raw.description?.trim() || null,
      imageUrl: raw.imageUrl,
      active: Boolean(raw.active),
    };

    this.saving.set(true);
    const request$ = this.product
      ? this.productService.updateProduct(this.product.id, payload)
      : this.productService.createProduct(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.emit();
      },
      error: () => this.saving.set(false),
    });
  }
}
