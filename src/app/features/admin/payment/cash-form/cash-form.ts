
import { CommonModule } from '@angular/common';
import { Component, computed, effect, input, output, signal } from '@angular/core';
export interface CashFormValue {
  receivedCents: number;
  changeCents: number;
  reference?: string | null;
}

@Component({
  selector: 'app-cash-form',
  imports: [CommonModule],
  templateUrl: './cash-form.html',
  styleUrl: './cash-form.scss',
})


export class CashForm {
  readonly amountCents = input.required<number>();
  readonly valueChange = output<CashFormValue>();

  readonly receivedUsd = signal<string>('');

  readonly receivedCents = computed(() => {
    const parsed = Number.parseFloat(this.receivedUsd());
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.round(parsed * 100);
  });

  readonly isEnough = computed(() => this.receivedCents() >= this.amountCents());

  readonly changeCents = computed(() =>
    Math.max(0, this.receivedCents() - this.amountCents()),
  );

  readonly quickBillsCents = computed(() => {
    const total = this.amountCents();
    const candidates = [total, 500, 1000, 2000, 5000].filter((v) => v >= total);
    return Array.from(new Set(candidates)).slice(0, 4);
  });

  constructor() {
    effect(() => {
      const total = this.amountCents();
      if (total > 0 && this.receivedUsd() === '') {
        this.receivedUsd.set((total / 100).toFixed(2));
      }
      this.valueChange.emit({
        receivedCents: this.receivedCents(),
        changeCents: this.changeCents(),
      });
    });
  }

  onReceivedInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.receivedUsd.set(input.value);
    this.emitCurrent();
  }

  setReceivedCents(cents: number): void {
    this.receivedUsd.set((cents / 100).toFixed(2));
    this.emitCurrent();
  }

  private emitCurrent(): void {
    this.valueChange.emit({
      receivedCents: this.receivedCents(),
      changeCents: this.changeCents(),
    });
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}