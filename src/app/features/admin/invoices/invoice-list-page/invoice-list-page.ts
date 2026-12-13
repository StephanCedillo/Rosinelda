
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../../core/services/auth';
import {
  InvoiceDetailResult,
  InvoiceRecord,
  InvoiceService,
  InvoiceStatusFilter,
} from '../../../../core/services/invoice';
import { InvoiceDetail } from '../invoice-detail/invoice-detail';
import { InvoicePrint } from '../invoice-print/invoice-print';
import { VoidDialog, VoidDialogConfirmPayload } from '../void-dialog/void-dialog';

@Component({
  selector: 'app-invoice-list-page',
  imports: [CommonModule, InvoiceDetail, InvoicePrint, VoidDialog],
  templateUrl: './invoice-list-page.html',
  styleUrl: './invoice-list-page.scss',
})

export class InvoiceListPage implements OnInit {
  readonly invoiceService = inject(InvoiceService);
  private readonly auth = inject(AuthService);
  readonly canVoid = computed(() => this.auth.userRole() === 'admin');

  readonly invoices = signal<InvoiceRecord[]>([]);
  readonly total = signal<number>(0);
  readonly loadingList = signal<boolean>(false);
  readonly loadingDetail = signal<boolean>(false);

  readonly search = signal<string>('');
  readonly statusFilter = signal<InvoiceStatusFilter>('');

  readonly selectedDetail = signal<InvoiceDetailResult | null>(null);
  readonly voidTarget = signal<{ id: number; number: number } | null>(null);
  readonly printingDetail = signal<InvoiceDetailResult | null>(null);

  readonly feedbackMsg = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  ngOnInit(): void {
    this.loadInvoices();
  }

  loadInvoices(): void {
    this.loadingList.set(true);
    this.errorMsg.set(null);

    this.invoiceService
      .list({
        status: this.statusFilter(),
        search: this.search(),
        limit: 50,
        offset: 0,
      })
      .subscribe({
        next: (res) => {
          this.invoices.set(res.invoices ?? []);
          this.total.set(Number(res.total ?? 0));
          this.loadingList.set(false);
        },
        error: () => {
          this.errorMsg.set('No se pudieron cargar las facturas.');
          this.loadingList.set(false);
        },
      });
  }

  onSearchChange(value: string): void {
    this.search.set(value);
    this.loadInvoices();
  }

  onStatusChange(value: string): void {
    this.statusFilter.set((value as InvoiceStatusFilter) || '');
    this.loadInvoices();
  }

  selectInvoice(id: number): void {
    this.loadingDetail.set(true);
    this.errorMsg.set(null);

    this.invoiceService.getById(id).subscribe({
      next: (res) => {
        this.selectedDetail.set(res);
        this.loadingDetail.set(false);
      },
      error: () => {
        this.errorMsg.set('No se pudo cargar el detalle de la factura.');
        this.loadingDetail.set(false);
      },
    });
  }

  openVoidDialog(inv: InvoiceRecord): void {
    this.voidTarget.set({ id: inv.id, number: inv.number });
  }

  openVoidDialogById(id: number): void {
    const found = this.invoices().find((i) => i.id === id);
    if (found) {
      this.voidTarget.set({ id: found.id, number: found.number });
      return;
    }
    const current = this.selectedDetail()?.invoice;
    if (current && current.id === id) {
      this.voidTarget.set({ id: current.id, number: current.number });
    }
  }

  handleConfirmVoid(payload: VoidDialogConfirmPayload): void {
    this.errorMsg.set(null);
    this.feedbackMsg.set(null);

    this.invoiceService
      .voidById(payload.invoiceId, { reason: payload.reason })
      .subscribe({
        next: (res) => {
          this.voidTarget.set(null);
          const countReturned = res.returnedSupplies?.length ?? 0;
          this.feedbackMsg.set(
            `Factura #${res.invoiceNumber} anulada. Insumos devueltos al stock: ${countReturned}.`,
          );
          this.loadInvoices();
          if (this.selectedDetail()?.invoice.id === res.invoiceId) {
            this.selectInvoice(res.invoiceId);
          }
        },
        error: (err) => {
          this.errorMsg.set(
            err?.error?.error || 'No se pudo anular la factura.',
          );
        },
      });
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