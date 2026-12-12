import { CommonModule } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { InvoiceDetailResult } from '../../../../core/services/invoice';


@Component({
  selector: 'app-invoice-detail',
  imports: [CommonModule],
  templateUrl: './invoice-detail.html',
  styleUrl: './invoice-detail.scss',
})


export class InvoiceDetail {
  readonly detail = input<InvoiceDetailResult | null>(null);
  readonly loading = input<boolean>(false);

  readonly printInvoice = output<InvoiceDetailResult>();
  readonly requestVoid = output<number>();

  readonly taxPercent = computed(() => {
    const bp = this.detail()?.invoice.taxRateBp ?? 0;
    return (bp / 100).toFixed(2).replace(/\.00$/, '');
  });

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