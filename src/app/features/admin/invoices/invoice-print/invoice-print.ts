import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { jsPDF } from 'jspdf';
import * as QRCode from 'qrcode';
import { InvoiceDetailResult } from '../../../../core/services/invoice';

@Component({
  selector: 'app-invoice-print',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './invoice-print.html',
  styleUrl: './invoice-print.scss',
})
export class InvoicePrint {
  readonly detail = input<InvoiceDetailResult | null>(null);
  readonly close = output<void>();

  readonly qrDataUrl = signal<string | null>(null);

  readonly taxPercent = computed(() => {
    const bp = this.detail()?.invoice.taxRateBp ?? 0;
    return (bp / 100).toFixed(2).replace(/\.00$/, '');
  });

  readonly qrPayload = computed(() => {
    const current = this.detail();
    if (!current) return null;

    const { invoice, items } = current;
    return JSON.stringify({
      brand: 'La Rosinelda',
      invoiceNumber: invoice.number,
      saleId: invoice.saleId,
      totalCents: invoice.totalCents,
      paymentMethod: invoice.paymentMethod,
      customerName: invoice.customerName,
      items: items.map((item) => ({
        productId: item.productId,
        name: item.productName,
        qty: item.quantity,
        totalCents: item.lineTotalCents,
      })),
    });
  });

  constructor() {
    effect(() => {
      const payload = this.qrPayload();
      if (!payload) {
        this.qrDataUrl.set(null);
        return;
      }

      void QRCode.toDataURL(payload, {
        width: 176,
        margin: 1,
        errorCorrectionLevel: 'M',
      })
        .then((url) => this.qrDataUrl.set(url))
        .catch(() => this.qrDataUrl.set(null));
    });
  }

  async printNow(): Promise<void> {
    const current = this.detail();
    if (!current) return;

    const { invoice, items, payments } = current;

    let qr = this.qrDataUrl();
    if (!qr && this.qrPayload()) {
      qr = await QRCode.toDataURL(this.qrPayload()!, {
        width: 176,
        margin: 1,
        errorCorrectionLevel: 'M',
      });
    }

    const left = 5;
    const right = 75;
    const center = 40;

    // Calculamos el alto aproximado según cantidad de ítems y pagos para que no sobre espacio ni se corte
    const estimatedHeight = Math.max(
      135,
      95 + items.length * 6 + payments.length * 8 + (qr ? 38 : 0),
    );

    const doc = new jsPDF({
      unit: 'mm',
      format: [80, estimatedHeight],
    });

    let y = 8;

    const lineSep = () => {
      doc.setDrawColor(0, 0, 0);
      doc.setLineDashPattern([1, 1], 0);
      doc.line(left, y, right, y);
      doc.setLineDashPattern([], 0);
      y += 4;
    };

    // Encabezado B/N
    doc.setTextColor(0, 0, 0);
    doc.setFont('courier', 'bold');
    doc.setFontSize(12);
    doc.text('LA ROSINELDA', center, y, { align: 'center' });
    y += 4.5;

    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.text('COMPROBANTE DE VENTA', center, y, { align: 'center' });
    y += 4;

    doc.setFont('courier', 'bold');
    doc.text(`Factura #${invoice.number}`, center, y, { align: 'center' });
    y += 3.8;

    if (invoice.createdAt) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      doc.text(String(invoice.createdAt), center, y, { align: 'center' });
      y += 4;
    }

    if (invoice.status === 'voided') {
      doc.setFont('courier', 'bold');
      doc.setFontSize(9);
      doc.text('*** ANULADA ***', center, y, { align: 'center' });
      y += 4.5;
    }

    lineSep();

    // Cliente y cajero
    doc.setFontSize(8);
    doc.setFont('courier', 'bold');
    doc.text('Cliente:', left, y);
    doc.setFont('courier', 'normal');
    const clientLines = doc.splitTextToSize(
      String(invoice.customerName || 'Consumidor Final'),
      48,
    );
    doc.text(clientLines, left + 16, y);
    y += clientLines.length * 3.6 + 0.5;

    if (invoice.customerDoc) {
      doc.setFont('courier', 'bold');
      doc.text('CI/RUC:', left, y);
      doc.setFont('courier', 'normal');
      doc.text(String(invoice.customerDoc), left + 16, y);
      y += 4;
    }

    if (invoice.cashierName) {
      doc.setFont('courier', 'bold');
      doc.text('Cajero:', left, y);
      doc.setFont('courier', 'normal');
      doc.text(String(invoice.cashierName), left + 16, y);
      y += 4;
    }

    lineSep();

    // Tabla de ítems
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.text('CANT.', left, y);
    doc.text('PRODUCTO', left + 11, y);
    doc.text('TOTAL', right, y, { align: 'right' });
    y += 3.5;

    doc.setLineWidth(0.2);
    doc.line(left, y, right, y);
    y += 3.8;

    doc.setFont('courier', 'normal');
    for (const item of items) {
      const qtyText = String(item.quantity);
      const totalText = this.formatCents(item.lineTotalCents);
      const nameLines = doc.splitTextToSize(String(item.productName), 38);

      doc.text(qtyText, left, y);
      doc.text(nameLines, left + 11, y);
      doc.text(totalText, right, y, { align: 'right' });

      y += nameLines.length * 3.6 + 1;
    }

    lineSep();

    // Totales
    const addTotalRow = (label: string, value: string, bold = false) => {
      doc.setFont('courier', bold ? 'bold' : 'normal');
      doc.setFontSize(bold ? 9.5 : 8);
      doc.text(label, left, y);
      doc.text(value, right, y, { align: 'right' });
      y += bold ? 4.8 : 3.8;
    };

    addTotalRow('Subtotal', this.formatCents(invoice.subtotalCents));
    if (invoice.discountCents > 0) {
      addTotalRow('Descuento', `-${this.formatCents(invoice.discountCents)}`);
    }
    addTotalRow(`IVA (${this.taxPercent()}%)`, this.formatCents(invoice.taxCents));
    addTotalRow('TOTAL', this.formatCents(invoice.totalCents), true);

    lineSep();

    // Pagos
    doc.setFontSize(7.8);
    for (const pay of payments) {
      const paySummary = `Pago: ${this.formatMethod(pay.method)} - ${this.formatCents(pay.amountCents)}`;
      const payLines = doc.splitTextToSize(paySummary, right - left);
      doc.setFont('courier', 'bold');
      doc.text(payLines, left, y);
      y += payLines.length * 3.5;

      if (pay.reference) {
        doc.setFont('courier', 'normal');
        doc.text(`Ref: ${pay.reference}`, left, y);
        y += 3.5;
      }

      if (pay.changeCents !== null && pay.changeCents > 0) {
        doc.setFont('courier', 'normal');
        doc.text(`Vuelto: ${this.formatCents(pay.changeCents)}`, left, y);
        y += 3.5;
      }
    }

    if (invoice.status === 'voided' && invoice.voidReason) {
      y += 1;
      const voidLines = doc.splitTextToSize(
        `Motivo anulacion: ${invoice.voidReason}`,
        right - left,
      );
      doc.setFont('courier', 'normal');
      doc.text(voidLines, left, y);
      y += voidLines.length * 3.5;
    }

    // QR del pedido
    if (qr) {
      y += 2;
      const qrSize = 28;
      const qrX = center - qrSize / 2;
      doc.addImage(qr, 'PNG', qrX, y, qrSize, qrSize);
      y += qrSize + 3.5;

      doc.setFont('courier', 'normal');
      doc.setFontSize(7.5);
      doc.text('QR del pedido', center, y, { align: 'center' });
      y += 4;
    }

    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.text('Gracias por su compra', center, y + 1, { align: 'center' });

    doc.save(`factura-${invoice.number}.pdf`);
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