import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Supply } from '../../../../core/models/inventory.model';
import { InventoryService } from '../../../../core/services/inventory';
import { MovementHistory } from '../movement-history/movement-history';
import { RestockForm, StockMovementMode } from '../restock-form/restock-form';

type SupplyUnit = 'g' | 'ml' | 'unidad';

@Component({
  selector: 'app-supply-list-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RestockForm, MovementHistory],
  templateUrl: './supply-list-page.html',
  styleUrl: './supply-list-page.scss',
})
export class SupplyListPage implements OnInit {
  private readonly inventoryService = inject(InventoryService);

  supplies = signal<Supply[]>([]);
  loading = signal(false);
  savingSupply = signal(false);
  formError = signal<string | null>(null);

  showStockForm = signal(false);
  stockFormMode = signal<StockMovementMode>('add');
  selectedSupply = signal<Supply | null>(null);

  // Modal / formulario para crear o editar insumo
  showSupplyModal = signal(false);
  editingSupply = signal<Supply | null>(null);
  supplyNameInput = '';
  supplyUnitInput: SupplyUnit = 'g';
  supplyInitialStockInput = 0;
  supplyMinStockInput = 0;

  historySupplyId = signal<number | undefined>(undefined);
  historySupplyName = signal<string | undefined>(undefined);
  movementsVersion = signal(0);

  searchTerm = signal('');
  onlyLowStock = signal(false);

  filteredSupplies = computed(() => {
    const list = this.supplies();
    if (!Array.isArray(list)) return [];

    const term = this.searchTerm().trim().toLowerCase();
    const lowOnly = this.onlyLowStock();

    return list.filter((s) => {
      const matchesTerm = !term || s.name.toLowerCase().includes(term);
      const matchesLow = !lowOnly || this.isLowStock(s);
      return matchesTerm && matchesLow;
    });
  });

  ngOnInit(): void {
    this.loadSupplies();
  }

  isLowStock(supply: Supply): boolean {
    const stock = Number(supply.stock) || 0;
    const minStock = Number(supply.minStock) || 0;
    return stock <= 0 || (minStock > 0 && stock <= minStock);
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
      if (record['supply'] && typeof record['supply'] === 'object') {
        return [record['supply']] as T[];
      }
    }
    return [];
  }

  private normalizeSupply(raw: Record<string, unknown>): Supply {
    const stockRaw = raw['stock'] ?? 0;
    const minRaw = raw['minStock'] ?? raw['min_stock'] ?? 0;

    return {
      ...(raw as unknown as Supply),
      stock: Number(stockRaw) || 0,
      minStock: Number(minRaw) || 0,
    };
  }

  loadSupplies(): void {
    this.loading.set(true);
    this.inventoryService
      .getSupplies()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          const items = this.extractList<Record<string, unknown>>(res, [
            'supplies',
            'data',
            'items',
          ]);
          this.supplies.set(items.map((item) => this.normalizeSupply(item)));
        },
        error: () => {
          this.supplies.set([]);
        },
      });
  }

  openCreateSupply(): void {
    this.editingSupply.set(null);
    this.supplyNameInput = '';
    this.supplyUnitInput = 'g';
    this.supplyInitialStockInput = 0;
    this.supplyMinStockInput = 0;
    this.formError.set(null);
    this.showSupplyModal.set(true);
  }

  openEditSupply(supply: Supply): void {
    this.editingSupply.set(supply);
    this.supplyNameInput = supply.name;
    this.supplyUnitInput = (['g', 'ml', 'unidad'].includes(supply.unit)
      ? supply.unit
      : 'g') as SupplyUnit;
    this.supplyInitialStockInput = Number(supply.stock) || 0;
    this.supplyMinStockInput = Number(supply.minStock) || 0;
    this.formError.set(null);
    this.showSupplyModal.set(true);
  }

  closeSupplyModal(): void {
    if (this.savingSupply()) return;
    this.showSupplyModal.set(false);
    this.editingSupply.set(null);
    this.formError.set(null);
  }

  saveSupply(): void {
    const name = this.supplyNameInput.trim();
    const minStock = Number(this.supplyMinStockInput);
    const initialStock = Number(this.supplyInitialStockInput);

    if (!name) {
      this.formError.set('Escribe el nombre del insumo.');
      return;
    }
    if (!Number.isInteger(minStock) || minStock < 0) {
      this.formError.set('El stock mínimo debe ser un número entero mayor o igual a 0.');
      return;
    }

    const currentEditing = this.editingSupply();
    this.savingSupply.set(true);
    this.formError.set(null);

    if (currentEditing) {
      this.inventoryService
        .updateSupply({
          id: currentEditing.id,
          name,
          unit: this.supplyUnitInput,
          min_stock: minStock,
          minStock,
        })
        .pipe(finalize(() => this.savingSupply.set(false)))
        .subscribe({
          next: () => {
            this.showSupplyModal.set(false);
            this.editingSupply.set(null);
            this.loadSupplies();
          },
          error: (err) => {
            this.formError.set(
              err?.error?.error || 'No se pudo actualizar el insumo.',
            );
          },
        });
    } else {
      if (!Number.isInteger(initialStock) || initialStock < 0) {
        this.savingSupply.set(false);
        this.formError.set('El stock inicial debe ser un número entero mayor o igual a 0.');
        return;
      }

      this.inventoryService
        .createSupply({
          name,
          unit: this.supplyUnitInput,
          stock: initialStock,
          min_stock: minStock,
          minStock,
        })
        .pipe(finalize(() => this.savingSupply.set(false)))
        .subscribe({
          next: () => {
            this.showSupplyModal.set(false);
            this.loadSupplies();
          },
          error: (err) => {
            this.formError.set(
              err?.error?.error || 'No se pudo crear el insumo.',
            );
          },
        });
    }
  }

  openStockForm(supply: Supply | null = null, mode: StockMovementMode = 'add'): void {
    this.selectedSupply.set(supply);
    this.stockFormMode.set(mode);
    this.showStockForm.set(true);
  }

  selectSupplyHistory(supply: Supply): void {
    if (this.historySupplyId() === supply.id) {
      this.clearHistoryFilter();
    } else {
      this.historySupplyId.set(supply.id);
      this.historySupplyName.set(supply.name);
    }
  }

  clearHistoryFilter(): void {
    this.historySupplyId.set(undefined);
    this.historySupplyName.set(undefined);
  }

  onRestocked(): void {
    this.showStockForm.set(false);
    this.loadSupplies();
    this.movementsVersion.update((v) => v + 1);
  }
}