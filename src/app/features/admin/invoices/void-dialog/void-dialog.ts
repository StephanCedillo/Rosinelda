import { CommonModule } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';
export interface VoidDialogConfirmPayload {
  invoiceId: number;
  reason: string;
}
@Component({
  selector: 'app-void-dialog',
  imports: [CommonModule],
  templateUrl: './void-dialog.html',
  styleUrl: './void-dialog.scss',
})

export class VoidDialog {
  readonly invoiceId = input.required<number>();
  readonly invoiceNumber = input.required<number>();
  readonly submitting = input<boolean>(false);

  readonly cancel = output<void>();
  readonly confirmVoid = output<VoidDialogConfirmPayload>();

  readonly reason = signal<string>('');
  readonly errorMsg = signal<string | null>(null);

  submit(): void {
    const cleanReason = this.reason().trim();
    if (!cleanReason) {
      this.errorMsg.set('Ingresa un motivo para anular la factura.');
      return;
    }

    this.errorMsg.set(null);
    this.confirmVoid.emit({
      invoiceId: this.invoiceId(),
      reason: cleanReason,
    });
  }
}