import { Injectable } from '@angular/core';
import * as QRCode from 'qrcode';

export interface ReceiptItem {
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface ReceiptData {
  businessName: string;
  invoiceNumber: number | string;
  saleId: number | string;
  createdAt?: string;
  customerName: string;
  customerDoc?: string | null;
  paymentMethod: string;
  reference?: string | null;
  subtotalCents: number;
  discountCents?: number;
  taxCents: number;
  totalCents: number;
  receivedCents?: number | null;
  changeCents?: number | null;
  items: ReceiptItem[];
}

@Injectable({
  providedIn: 'root',
})
export class Receipt {
  buildOrderQrPayload(data: ReceiptData): string {
    return JSON.stringify({
      brand: data.businessName,
      invoice: data.invoiceNumber,
      saleId: data.saleId,
      totalCents: data.totalCents,
      method: data.paymentMethod,
      customer: data.customerName,
      items: data.items.map((i) => ({
        name: i.name,
        qty: i.quantity,
        totalCents: i.lineTotalCents,
      })),
    });
  }

  async generateQrDataUrl(data: ReceiptData): Promise<string> {
    const payload = this.buildOrderQrPayload(data);
    return QRCode.toDataURL(payload, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
    });
  }

  async openPrintablePdfReceipt(data: ReceiptData): Promise<void> {
    const qrUrl = await this.generateQrDataUrl(data);
    const fmt = (cents: number) => `$${((cents ?? 0) / 100).toFixed(2)}`;

    const rowsHtml = data.items
      .map(
        (item) => `
          <tr>
            <td>${this.escapeHtml(item.name)}</td>
            <td style="text-align:center;">${item.quantity}</td>
            <td style="text-align:right;">${fmt(item.lineTotalCents)}</td>
          </tr>
        `,
      )
      .join('');

    const html = `
      <!doctype html>
      <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Comprobante #${this.escapeHtml(String(data.invoiceNumber))}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #1f1a1d;
            max-width: 340px;
            margin: 16px auto;
            padding: 12px;
          }
          h1 {
            font-size: 18px;
            margin: 0 0 4px;
            text-align: center;
          }
          .sub {
            text-align: center;
            font-size: 12px;
            color: #5c5358;
            margin-bottom: 12px;
          }
          .meta {
            font-size: 12px;
            border-top: 1px dashed #ccc;
            border-bottom: 1px dashed #ccc;
            padding: 8px 0;
            margin-bottom: 10px;
          }
          .meta div {
            margin: 3px 0;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 12px;
            margin-bottom: 10px;
          }
          th, td {
            padding: 4px 2px;
          }
          th {
            border-bottom: 1px solid #ddd;
            text-align: left;
          }
          .totals {
            font-size: 13px;
            border-top: 1px solid #ddd;
            padding-top: 8px;
          }
          .totals .row {
            display: flex;
            justify-content: space-between;
            margin: 3px 0;
          }
          .totals .grand {
            font-size: 15px;
            font-weight: bold;
            margin-top: 6px;
          }
          .qr-box {
            margin-top: 14px;
            text-align: center;
          }
          .qr-box img {
            width: 150px;
            height: 150px;
          }
          .qr-box small {
            display: block;
            font-size: 11px;
            color: #5c5358;
            margin-top: 4px;
          }
          @media print {
            body { margin: 0; }
          }
        </style>
      </head>
      <body>
        <h1>${this.escapeHtml(data.businessName)}</h1>
        <div class="sub">Comprobante de Venta · Pedido #${this.escapeHtml(String(data.saleId))}</div>

        <div class="meta">
          <div><strong>Factura:</strong> #${this.escapeHtml(String(data.invoiceNumber))}</div>
          <div><strong>Cliente:</strong> ${this.escapeHtml(data.customerName)}</div>
          ${data.customerDoc ? `<div><strong>Doc:</strong> ${this.escapeHtml(data.customerDoc)}</div>` : ''}
          <div><strong>Método:</strong> ${this.escapeHtml(data.paymentMethod)}</div>
          ${data.reference ? `<div><strong>Ref:</strong> ${this.escapeHtml(data.reference)}</div>` : ''}
        </div>

        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th style="text-align:center;">Cant.</th>
              <th style="text-align:right;">Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div class="totals">
          <div class="row"><span>Subtotal</span><span>${fmt(data.subtotalCents)}</span></div>
          ${
            data.discountCents && data.discountCents > 0
              ? `<div class="row"><span>Descuento</span><span>-${fmt(data.discountCents)}</span></div>`
              : ''
          }
          <div class="row"><span>IVA</span><span>${fmt(data.taxCents)}</span></div>
          <div class="row grand"><span>Total</span><span>${fmt(data.totalCents)}</span></div>
          ${
            data.receivedCents != null
              ? `<div class="row"><span>Recibido</span><span>${fmt(data.receivedCents)}</span></div>`
              : ''
          }
          ${
            data.changeCents != null && data.changeCents > 0
              ? `<div class="row"><span>Vuelto</span><span>${fmt(data.changeCents)}</span></div>`
              : ''
          }
        </div>

        <div class="qr-box">
          <img src="${qrUrl}" alt="QR del pedido #${this.escapeHtml(String(data.saleId))}" />
          <small>Escanea para ver el resumen del pedido</small>
        </div>

        <script>
          window.onload = () => {
            setTimeout(() => {
              window.print();
            }, 150);
          };
        </script>
      </body>
      </html>
    `;

    const win = window.open('', '_blank', 'width=420,height=680');
    if (!win) return;
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}