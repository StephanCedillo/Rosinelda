import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  inject,
  signal,
} from '@angular/core';
import { finalize } from 'rxjs';
import { StockMovement } from '../../../../core/models/inventory.model';
import { InventoryService } from '../../../../core/services/inventory';

@Component({
  selector: 'app-movement-history',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './movement-history.html',
  styleUrl: './movement-history.scss',
})
export class MovementHistory implements OnInit, OnChanges {
  private readonly inventoryService = inject(InventoryService);

  @Input() supplyId?: number;
  @Input() supplyName?: string;
  @Input() refreshTrigger = 0;
  @Output() clearFilter = new EventEmitter<void>();

  movements = signal<StockMovement[]>([]);
  loading = signal(false);

  ngOnInit(): void {
    this.loadMovements();
  }

  ngOnChanges(): void {
    this.loadMovements();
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

  loadMovements(): void {
    this.loading.set(true);
    this.inventoryService
      .getMovements(this.supplyId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          this.movements.set(
            this.extractList<StockMovement>(res, ['movements', 'data', 'items']),
          );
        },
        error: () => {
          this.movements.set([]);
        },
      });
  }
}