import { CommonModule } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';
export interface CardFormValue {
  reference: string | null;
  simulateDecline: boolean;
}
@Component({
  selector: 'app-card-form',
  imports: [CommonModule],
  templateUrl: './card-form.html',
  styleUrl: './card-form.scss',
})


export class CardForm {
  readonly amountCents = input.required<number>();
  readonly valueChange = output<CardFormValue>();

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