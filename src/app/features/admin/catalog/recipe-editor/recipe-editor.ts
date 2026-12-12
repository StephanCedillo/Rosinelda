import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
  OnDestroy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Recipe, Supply } from '../../../../core/models/inventory.model';
import { Product } from '../../../../core/models/product.model';
import { InventoryService } from '../../../../core/services/inventory';
import { ProductService } from '../../../../core/services/product';
import { ToastService } from '../../../../core/services/toast';
import { HostListener } from '@angular/core';
import { DOCUMENT } from '@angular/common';


@Component({
  selector: 'app-recipe-editor',
  imports: [CommonModule, FormsModule],
  templateUrl: './recipe-editor.html',
  styleUrl: './recipe-editor.scss',
})
export class RecipeEditor implements OnInit, OnChanges {
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly toast = inject(ToastService);
  private readonly doc = inject(DOCUMENT);
private previousOverflow = '';


ngOnDestroy(): void {
  this.doc.body.style.overflow = this.previousOverflow;
}
  @Input({ required: true }) product!: Product;
  @Output() closed = new EventEmitter<void>();
  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.saving()) {
      this.closed.emit();
    }
  }
  supplies = signal<Supply[]>([]);
  items = signal<Recipe[]>([]);
  loading = signal(false);
  saving = signal(false);

  newSupplyId: number | null = null;
  newQuantity = 1;

  ngOnInit(): void {
     this.previousOverflow = this.doc.body.style.overflow;
  this.doc.body.style.overflow = 'hidden';

  
    this.loadSupplies();
    if (this.product?.id) {
      this.loadRecipe(this.product.id);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['product'] && !changes['product'].firstChange && this.product?.id) {
      this.loadRecipe(this.product.id);
    }
  }

  private loadSupplies(): void {
    this.inventoryService.getSupplies().subscribe({
      next: (res: unknown) => {
        const list = Array.isArray(res)
          ? res
          : ((res as { items?: Supply[]; data?: Supply[]; supplies?: Supply[] })?.items ??
            (res as { data?: Supply[] })?.data ??
            (res as { supplies?: Supply[] })?.supplies ??
            []);
        this.supplies.set(list);
      },
      error: (err) => {
        console.error('Error cargando insumos:', err);
        this.toast.show?.('No se pudieron cargar los insumos');
      },
    });
  }

  private loadRecipe(productId: number): void {
    this.loading.set(true);
    this.productService.getRecipe(productId).subscribe({
      next: (res: unknown) => {
        const rawList = Array.isArray(res)
          ? res
          : ((res as { items?: unknown[]; recipe?: unknown[]; data?: unknown[] })?.items ??
            (res as { recipe?: unknown[] })?.recipe ??
            (res as { data?: unknown[] })?.data ??
            []);

        const normalized: Recipe[] = rawList.map((row) => {
          const r = row as Record<string, unknown>;
          return {
            productId: Number(r['productId'] ?? r['product_id'] ?? productId),
            supplyId: Number(r['supplyId'] ?? r['supply_id']),
            quantity: Number(r['quantity'] ?? 0),
          };
        });

        this.items.set(normalized);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Error cargando receta:', err);
        this.loading.set(false);
        this.toast.show?.('No se pudo cargar la receta del producto');
      },
    });
  }

  addItem(): void {
    const supplyId = Number(this.newSupplyId);
    const qty = Number(this.newQuantity);
    if (!supplyId || !Number.isFinite(qty) || qty <= 0) return;

    const current = [...this.items()];
    const existingIdx = current.findIndex((x) => x.supplyId === supplyId);

    if (existingIdx >= 0) {
      current[existingIdx] = {
        ...current[existingIdx],
        quantity: current[existingIdx].quantity + qty,
      };
    } else {
      current.push({
        productId: this.product.id,
        supplyId,
        quantity: qty,
      });
    }

    this.items.set(current);
    this.newQuantity = 1;
  }

  removeItem(index: number): void {
    const copy = [...this.items()];
    copy.splice(index, 1);
    this.items.set(copy);
  }

  getSupplyLabel(supplyId: number): string {
    return this.supplies().find((s) => s.id === supplyId)?.name ?? `Insumo #${supplyId}`;
  }

  getSupplyUnit(supplyId: number): string {
    return this.supplies().find((s) => s.id === supplyId)?.unit ?? '';
  }

  save(): void {
    this.saving.set(true);
    this.productService.saveRecipe(this.product.id, this.items()).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.show?.('Receta guardada');
        this.closed.emit();
      },
      error: (err) => {
        console.error('Error guardando receta:', err);
        this.saving.set(false);
        this.toast.show?.('Error al guardar la receta');
      },
    });
  }
}