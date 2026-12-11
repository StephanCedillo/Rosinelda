import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Recipe, Supply } from '../../../../core/models/inventory.model';
import { Product } from '../../../../core/models/product.model';
import { InventoryService } from '../../../../core/services/inventory';
import { ProductService } from '../../../../core/services/product';
import { ToastService } from '../../../../core/services/toast';
@Component({
  selector: 'app-recipe-editor',
  imports: [CommonModule, FormsModule],
  templateUrl: './recipe-editor.html',
  styleUrl: './recipe-editor.scss',
})
export class RecipeEditor implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly inventoryService = inject(InventoryService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) product!: Product;
  @Output() closed = new EventEmitter<void>();

  supplies = signal<Supply[]>([]);
  items = signal<Recipe[]>([]);
  saving = signal(false);

  newSupplyId: number | null = null;
  newQuantity = 1;

  ngOnInit(): void {
    this.inventoryService.getSupplies().subscribe({
      next: (list) => this.supplies.set(list),
    });
    this.productService.getRecipe(this.product.id).subscribe({
      next: (recipe) => this.items.set(recipe),
    });
  }

  addItem(): void {
    if (!this.newSupplyId || this.newQuantity <= 0) return;
    const current = [...this.items()];
    const existingIdx = current.findIndex((x) => x.supplyId === this.newSupplyId);

    if (existingIdx >= 0) {
      current[existingIdx] = {
        ...current[existingIdx],
        quantity: current[existingIdx].quantity + Number(this.newQuantity),
      };
    } else {
      current.push({
        productId: this.product.id,
        supplyId: this.newSupplyId,
        quantity: Number(this.newQuantity),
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
      error: () => this.saving.set(false),
    });
  }
}