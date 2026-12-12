import { CommonModule } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { InvoiceDetailResult } from '../../../../core/services/invoice';

@Component({
  selector: 'app-invoice-print',
  imports: [CommonModule],
  templateUrl: './invoice-print.html',
  styleUrl: './invoice-print.scss',
})


export class InvoicePrint {
  readonly detail = input<InvoiceDetailResult | null>(null);
  readonly close = output<void>();

  readonly taxPercent = computed(() => {
    const bp = this.detail()?.invoice.taxRateBp ?? 0;
    return (bp / 100).toFixed(2).replace(/\.00$/, '');
  });

  printNow(): void {
    window.print();
  }

  formatMethod(method: string): string {
    switch (method) {
      case 'cash':
        return 'Efectivo';
      case 'card':
        return 'Tarjeta';
      case 'transfer':
        return 'Transferencia';
      default:
        return method;
    }
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}