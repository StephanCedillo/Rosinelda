import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Supply } from '../../../../core/models/inventory.model';
import { InventoryService } from '../../../../core/services/inventory';
import { MovementHistory } from '../movement-history/movement-history';
import { RestockForm, StockMovementMode } from '../restock-form/restock-form';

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
  showStockForm = signal(false);
  stockFormMode = signal<StockMovementMode>('add');
  selectedSupply = signal<Supply | null>(null);
  historySupplyId = signal<number | undefined>(undefined);
  historySupplyName = signal<string | undefined>(undefined);
  movementsVersion = signal(0);

  searchTerm = '';
  onlyLowStock = false;

  filteredSupplies = computed(() => {
    const list = this.supplies();
    if (!Array.isArray(list)) return [];

    const term = this.searchTerm.trim().toLowerCase();
    return list.filter((s) => {
      const matchesTerm = !term || s.name.toLowerCase().includes(term);
      const matchesLow = !this.onlyLowStock || s.stock <= s.minStock;
      return matchesTerm && matchesLow;
    });
  });

  ngOnInit(): void {
    this.loadSupplies();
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

  loadSupplies(): void {
    this.loading.set(true);
    this.inventoryService
      .getSupplies()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.supplies.set(
            this.extractList<Supply>(res, ['supplies', 'data', 'items']),
          );
        },
        error: () => {
          this.supplies.set([]);
        },
      });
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