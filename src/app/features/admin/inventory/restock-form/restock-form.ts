import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Supply } from '../../../../core/models/inventory.model';
import { InventoryService } from '../../../../core/services/inventory';
import { ToastService } from '../../../../core/services/toast';
import { DOCUMENT } from '@angular/common';
import { AfterViewInit, ElementRef, OnDestroy, Renderer2 } from '@angular/core';
export type StockMovementMode = 'add' | 'remove';

@Component({
  selector: 'app-restock-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './restock-form.html',
  styleUrl: './restock-form.scss',
})
export class RestockForm implements OnChanges {
  private readonly fb = inject(FormBuilder);
  private readonly inventoryService = inject(InventoryService);
  private readonly toast = inject(ToastService);

  @Input() supplies: Supply[] = [];
  @Input() preselectedSupply: Supply | null = null;
  @Input() initialMode: StockMovementMode = 'add';
  @Output() restocked = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  readonly mode = signal<StockMovementMode>('add');
  readonly saving = signal(false);
  readonly errorMsg = signal<string | null>(null);
private readonly el = inject(ElementRef<HTMLElement>);
private readonly renderer = inject(Renderer2);
private readonly document = inject(DOCUMENT);

ngAfterViewInit(): void {
  this.renderer.appendChild(this.document.body, this.el.nativeElement);
}

ngOnDestroy(): void {
  this.el.nativeElement.remove();
}
  form = this.fb.group({
    supplyId: [null as number | null, [Validators.required, Validators.min(1)]],
    quantity: [1, [Validators.required, Validators.min(0.01)]],
    note: [''],
  });

  readonly selectedSupplyRecord = computed(() => {
    const id = Number(this.form.controls.supplyId.value);
    if (!Number.isInteger(id) || id <= 0) return null;
    return this.supplies.find((s) => Number(s.id) === id) ?? null;
  });

  readonly projectedStock = computed(() => {
    const current = Number(this.selectedSupplyRecord()?.stock ?? 0);
    const qty = Number(this.form.controls.quantity.value ?? 0);
    const cleanQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
    return this.mode() === 'add' ? current + cleanQty : current - cleanQty;
  });

  ngOnChanges(): void {
    this.mode.set(this.initialMode);
    this.errorMsg.set(null);

    const resolvedId =
      Number(this.preselectedSupply?.id) > 0
        ? Number(this.preselectedSupply?.id)
        : Number(this.supplies[0]?.id) > 0
          ? Number(this.supplies[0]?.id)
          : null;

    this.form.patchValue({
      supplyId: resolvedId,
      quantity: this.initialMode === 'add' ? 100 : 1,
      note: '',
    });
  }

  setMode(nextMode: StockMovementMode): void {
    this.mode.set(nextMode);
    this.errorMsg.set(null);
  }

  submit(): void {
    if (this.form.invalid) {
      this.errorMsg.set('Selecciona un insumo válido y una cantidad mayor a 0.');
      return;
    }

    const raw = this.form.getRawValue();
    const supplyId = Number(raw.supplyId);
    const qty = Number(raw.quantity);

    if (!Number.isInteger(supplyId) || supplyId <= 0) {
      this.errorMsg.set('Debes seleccionar un insumo válido.');
      return;
    }

    if (!Number.isFinite(qty) || qty <= 0) {
      this.errorMsg.set('Ingresa una cantidad mayor a 0.');
      return;
    }

    const current = this.selectedSupplyRecord();
    const isRemove = this.mode() === 'remove';

    if (isRemove && current && qty > Number(current.stock)) {
      this.errorMsg.set(
        `No puedes quitar ${qty} ${current.unit}; solo hay ${current.stock} ${current.unit}.`,
      );
      return;
    }

    this.errorMsg.set(null);
    this.saving.set(true);

    const noteText = raw.note?.trim() || undefined;
    const inv = this.inventoryService as any;

    const payload = {
      supplyId,
      supply_id: supplyId,
      quantity: qty,
      delta: isRemove ? -qty : qty,
      mode: this.mode(),
      type: isRemove ? 'out' : 'in',
      note: noteText,
    };

    const request$ =
      isRemove && typeof inv.removeSupply === 'function'
        ? inv.removeSupply(payload)
        : isRemove && typeof inv.adjustSupply === 'function'
          ? inv.adjustSupply(payload)
          : inv.restockSupply(payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(
          isRemove ? 'Salida de insumo registrada' : 'Stock repuesto correctamente',
        );
        this.restocked.emit();
      },
      error: (err: any) => {
        this.saving.set(false);
        this.errorMsg.set(
          err?.error?.error || 'No se pudo actualizar el stock del insumo.',
        );
      },
    });
  }
}