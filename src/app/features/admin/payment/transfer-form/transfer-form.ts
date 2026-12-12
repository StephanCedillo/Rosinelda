import { CommonModule } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';
export interface TransferFormValue {
  reference: string | null;
  simulateDecline: boolean;
}
@Component({
  selector: 'app-transfer-form',
  imports: [CommonModule],
  templateUrl: './transfer-form.html',
  styleUrl: './transfer-form.scss',
})

export class TransferForm {
  readonly amountCents = input.required<number>();
  readonly valueChange = output<TransferFormValue>();

  readonly reference = signal<string>('');
  readonly simulateDecline = signal<boolean>(false);

  constructor() {
    effect(() => {
      this.amountCents();
      this.emitCurrent();
    });
  }

   emitCurrent(): void {
    const cleanRef = this.reference().trim();
    this.valueChange.emit({
      reference: cleanRef ? cleanRef : null,
      simulateDecline: this.simulateDecline(),
    });
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}