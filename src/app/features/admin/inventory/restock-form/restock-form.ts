import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Supply } from '../../../../core/models/inventory.model';
import { InventoryService } from '../../../../core/services/inventory';
import { ToastService } from '../../../../core/services/toast';
@Component({
  selector: 'app-restock-form',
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
  @Output() restocked = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  saving = signal(false);

  form = this.fb.group({
    supplyId: [null as number | null, Validators.required],
    quantity: [100, [Validators.required, Validators.min(0.01)]],
    note: [''],
  });

  ngOnChanges(): void {
    this.form.patchValue({
      supplyId: this.preselectedSupply?.id ?? this.supplies[0]?.id ?? null,
      quantity: 100,
      note: '',
    });
  }

  submit(): void {
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    this.saving.set(true);

    this.inventoryService
      .restockSupply({
        supplyId: Number(raw.supplyId),
        quantity: Number(raw.quantity),
        note: raw.note?.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Stock repuesto correctamente');
          this.restocked.emit();
        },
        error: () => this.saving.set(false),
      });
  }
}
