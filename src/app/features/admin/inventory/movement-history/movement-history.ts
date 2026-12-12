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

export interface MovementRowView {
  id: number;
  supplyId: number | null;
  supplyName: string;
  unit: string;
  type: string;
  delta: number;
  note: string | null;
  createdAt: string | null;
}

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

  movements = signal<MovementRowView[]>([]);
  loading = signal(false);

  ngOnInit(): void {
    this.loadMovements();
  }

  ngOnChanges(): void {
    this.loadMovements();
  }

  private extractList(res: unknown, keys: string[]): any[] {
    if (Array.isArray(res)) return res;
    if (res && typeof res === 'object') {
      const record = res as Record<string, unknown>;
      for (const key of keys) {
        if (Array.isArray(record[key])) {
          return record[key] as any[];
        }
      }
    }
    return [];
  }

  private normalizeMovement(raw: any): MovementRowView {
    const rawSupplyId = raw?.supplyId ?? raw?.supply_id;
    const parsedSupplyId =
      rawSupplyId !== null && rawSupplyId !== undefined && Number.isFinite(Number(rawSupplyId))
        ? Number(rawSupplyId)
        : null;

    const supplyName =
      raw?.supplyName ??
      raw?.supply_name ??
      (parsedSupplyId !== null ? `Insumo #${parsedSupplyId}` : 'Insumo');

    const type = String(raw?.type ?? 'adjust').toLowerCase();

    const explicitDelta = Number(raw?.quantityDelta ?? raw?.quantity_delta ?? raw?.delta);
    const rawQty = Number(raw?.quantity ?? 0);

    let delta = 0;
    if (Number.isFinite(explicitDelta) && explicitDelta !== 0) {
      delta = explicitDelta;
    } else if (Number.isFinite(rawQty)) {
      if (type === 'sale') {
        delta = -Math.abs(rawQty);
      } else if (type === 'in' || type === 'void_return') {
        delta = Math.abs(rawQty);
      } else {
        delta = rawQty;
      }
    }

    const createdAtRaw = raw?.createdAt ?? raw?.created_at ?? null;
    const normalizedDate =
      typeof createdAtRaw === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(createdAtRaw)
        ? createdAtRaw.replace(' ', 'T') + 'Z'
        : createdAtRaw;

    return {
      id: Number(raw?.id ?? 0),
      supplyId: parsedSupplyId,
      supplyName: String(supplyName),
      unit: String(raw?.unit ?? raw?.supply_unit ?? ''),
      type,
      delta,
      note: raw?.note ? String(raw.note) : null,
      createdAt: normalizedDate ? String(normalizedDate) : null,
    };
  }

  loadMovements(): void {
    this.loading.set(true);
    this.inventoryService
      .getMovements(this.supplyId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (res) => {
          const list = this.extractList(res, ['movements', 'data', 'items']);
          this.movements.set(list.map((item) => this.normalizeMovement(item)));
        },
        error: () => {
          this.movements.set([]);
        },
      });
  }
}