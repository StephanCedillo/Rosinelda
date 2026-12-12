import { CommonModule } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { PaymentService } from '../../../../core/services/payment';
import { SalePaymentMethod } from '../../../../core/services/sale';
import { CardForm, CardFormValue } from '../card-form/card-form';
import { CashForm, CashFormValue } from '../cash-form/cash-form';
import { TransferForm, TransferFormValue } from '../transfer-form/transfer-form';
export interface PaymentConfirmPayload {
  method: SalePaymentMethod;
  customerName: string;
  customerDoc: string | null;
  receivedCents: number | null;
  reference: string | null;
  simulateDecline: boolean;
}
@Component({
  selector: 'app-payment-dialog',
  imports: [CommonModule, CashForm, CardForm, TransferForm],
  templateUrl: './payment-dialog.html',
  styleUrl: './payment-dialog.scss',
})

export class PaymentDialog {
  readonly paymentService = inject(PaymentService);

  readonly totalCents = input.required<number>();
  readonly submitting = input<boolean>(false);

  readonly cancel = output<void>();
  readonly confirmPayment = output<PaymentConfirmPayload>();

  readonly method = signal<SalePaymentMethod>('cash');
  readonly customCustomer = signal<boolean>(false);
  readonly customerName = signal<string>('Consumidor Final');
  readonly customerDoc = signal<string>('');

  readonly cashState = signal<CashFormValue>({ receivedCents: 0, changeCents: 0 });
  readonly cardState = signal<CardFormValue>({ reference: null, simulateDecline: false });
  readonly transferState = signal<TransferFormValue>({ reference: null, simulateDecline: false });

  readonly simMessage = signal<string | null>(null);
  readonly simRejected = signal<boolean>(false);

  readonly canConfirm = computed(() => {
    if (this.totalCents() <= 0) return false;
    if (this.method() === 'cash') {
      return this.cashState().receivedCents >= this.totalCents();
    }
    if (this.method() === 'transfer') {
      return !!this.transferState().reference;
    }
    return true;
  });

  useConsumidorFinal(): void {
    this.customCustomer.set(false);
    this.customerName.set('Consumidor Final');
    this.customerDoc.set('');
  }

  enableCustomCustomer(): void {
    this.customCustomer.set(true);
    if (this.customerName().trim() === 'Consumidor Final') {
      this.customerName.set('');
    }
  }

  runSimulation(): void {
    this.simMessage.set(null);
    this.simRejected.set(false);

    const currentMethod = this.method();
    const receivedCents = currentMethod === 'cash' ? this.cashState().receivedCents : null;
    const reference =
      currentMethod === 'card'
        ? this.cardState().reference
        : currentMethod === 'transfer'
          ? this.transferState().reference
          : null;
    const simulateDecline =
      currentMethod === 'card'
        ? this.cardState().simulateDecline
        : currentMethod === 'transfer'
          ? this.transferState().simulateDecline
          : false;

    this.paymentService
      .simulate({
        method: currentMethod,
        amountCents: this.totalCents(),
        receivedCents,
        reference,
        simulateDecline,
      })
      .subscribe({
        next: (res) => {
          this.simRejected.set(false);
          const changeText =
            res.changeCents && res.changeCents > 0
              ? ` · Vuelto: ${this.formatCents(res.changeCents)}`
              : '';
          this.simMessage.set(`Aprobado (${res.reference})${changeText}`);
        },
        error: (err) => {
          this.simRejected.set(true);
          this.simMessage.set(err?.error?.error || 'Pago rechazado en simulación.');
        },
      });
  }

  submit(): void {
    if (!this.canConfirm()) return;

    const currentMethod = this.method();
    const cleanDoc = this.customCustomer() ? this.customerDoc().trim() : '';
    const cleanName = this.customCustomer()
      ? this.customerName().trim() || 'Consumidor Final'
      : 'Consumidor Final';

    const payload: PaymentConfirmPayload = {
      method: currentMethod,
      customerName: cleanName,
      customerDoc: cleanDoc ? cleanDoc : null,
      receivedCents: currentMethod === 'cash' ? this.cashState().receivedCents : null,
      reference:
        currentMethod === 'card'
          ? this.cardState().reference
          : currentMethod === 'transfer'
            ? this.transferState().reference
            : null,
      simulateDecline:
        currentMethod === 'card'
          ? this.cardState().simulateDecline
          : currentMethod === 'transfer'
            ? this.transferState().simulateDecline
            : false,
    };

    this.confirmPayment.emit(payload);
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}