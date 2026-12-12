

import { CommonModule } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';

export interface AdminPromotionRecord {
  id: number;
  name: string;
  description: string;
  discountCents: number;
  discountBp: number;
  active: number;
  startsAt?: string | null;
  endsAt?: string | null;
  createdAt?: string | null;
}

export interface PromotionFormSubmitPayload {
  id?: number;
  name: string;
  description: string;
  discountCents: number;
  discountBp: number;
  active: number;
  startsAt: string | null;
  endsAt: string | null;
}

@Component({
  selector: 'app-promotion-form',
  imports: [CommonModule],
  templateUrl: './promotion-form.html',
  styleUrl: './promotion-form.scss',
})

export class PromotionForm {
  readonly promotion = input<AdminPromotionRecord | null>(null);
  readonly submitting = input<boolean>(false);

  readonly cancel = output<void>();
  readonly save = output<PromotionFormSubmitPayload>();

  readonly name = signal<string>('');
  readonly description = signal<string>('');
  readonly discountUsd = signal<string>('0');
  readonly discountPercent = signal<string>('0');
  readonly startsAt = signal<string>('');
  readonly endsAt = signal<string>('');
  readonly active = signal<boolean>(true);
  readonly errorMsg = signal<string | null>(null);

  constructor() {
    effect(() => {
      const current = this.promotion();
      this.errorMsg.set(null);
      if (current) {
        this.name.set(current.name);
        this.description.set(current.description ?? '');
        this.discountUsd.set(((current.discountCents ?? 0) / 100).toFixed(2).replace(/\.00$/, ''));
        this.discountPercent.set(((current.discountBp ?? 0) / 100).toFixed(2).replace(/\.00$/, ''));
        this.startsAt.set(current.startsAt ? current.startsAt.slice(0, 10) : '');
        this.endsAt.set(current.endsAt ? current.endsAt.slice(0, 10) : '');
        this.active.set(Boolean(current.active));
      } else {
        this.name.set('');
        this.description.set('');
        this.discountUsd.set('0');
        this.discountPercent.set('0');
        this.startsAt.set('');
        this.endsAt.set('');
        this.active.set(true);
      }
    });
  }

  submit(): void {
    const cleanName = this.name().trim();
    if (!cleanName) {
      this.errorMsg.set('Ingresa el nombre de la promoción.');
      return;
    }

    const usdNum = Number.parseFloat(this.discountUsd());
    const pctNum = Number.parseFloat(this.discountPercent());

    const discountCents = Number.isFinite(usdNum) && usdNum > 0 ? Math.round(usdNum * 100) : 0;
    const discountBp =
      Number.isFinite(pctNum) && pctNum > 0
        ? Math.max(0, Math.min(10000, Math.round(pctNum * 100)))
        : 0;

    if (discountCents <= 0 && discountBp <= 0) {
      this.errorMsg.set('Define un descuento mayor a 0 en USD o en porcentaje.');
      return;
    }

    this.save.emit({
      id: this.promotion()?.id,
      name: cleanName,
      description: this.description().trim(),
      discountCents,
      discountBp,
      active: this.active() ? 1 : 0,
      startsAt: this.startsAt().trim() || null,
      endsAt: this.endsAt().trim() || null,
    });
  }
}