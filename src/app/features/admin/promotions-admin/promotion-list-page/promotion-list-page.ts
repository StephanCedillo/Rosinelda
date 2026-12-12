import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AdminPromotionRecord,
  PromotionForm,
  PromotionFormSubmitPayload,
} from '../promotion-form/promotion-form';

@Component({
  selector: 'app-promotion-list-page',
  standalone: true,
  imports: [CommonModule, PromotionForm],
  templateUrl: './promotion-list-page.html',
  styleUrl: './promotion-list-page.scss',
})
export class PromotionListPage implements OnInit {
  private readonly http = inject(HttpClient);

  readonly promotions = signal<AdminPromotionRecord[]>([]);
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly formOpen = signal<boolean>(false);
  readonly editingPromo = signal<AdminPromotionRecord | null>(null);
  readonly feedbackMsg = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  ngOnInit(): void {
    this.loadPromotions();
  }

  private normalizePromotion(raw: any): AdminPromotionRecord {
    const cents = Number(raw?.discountCents ?? raw?.discount_cents ?? 0);
    const bp = Number(raw?.discountBp ?? raw?.discount_bp ?? 0);
    const activeVal = raw?.active ?? raw?.is_active ?? 1;

    return {
      id: Number(raw?.id),
      name: String(raw?.name ?? raw?.title ?? '').trim(),
      description: String(raw?.description ?? '').trim(),
      discountCents: Number.isFinite(cents) ? cents : 0,
      discountBp: Number.isFinite(bp) ? bp : 0,
      active: activeVal === false || Number(activeVal) === 0 ? 0 : 1,
      startsAt: (raw?.startsAt ?? raw?.starts_at ?? null) as string | null,
      endsAt: (raw?.endsAt ?? raw?.ends_at ?? null) as string | null,
      createdAt: (raw?.createdAt ?? raw?.created_at ?? null) as string | null,
    };
  }

  loadPromotions(): void {
    this.loading.set(true);
    this.errorMsg.set(null);

    this.http.get<any>('/api/promotions').subscribe({
      next: (res) => {
        const rawList = Array.isArray(res) ? res : (res?.promotions ?? res?.data ?? []);
        this.promotions.set(rawList.map((item: any) => this.normalizePromotion(item)));
        this.loading.set(false);
      },
      error: () => {
        this.errorMsg.set('No se pudieron cargar las promociones.');
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.editingPromo.set(null);
    this.formOpen.set(true);
  }

  openEdit(promo: AdminPromotionRecord): void {
    this.editingPromo.set(promo);
    this.formOpen.set(true);
  }

  closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.editingPromo.set(null);
  }

  handleSave(payload: PromotionFormSubmitPayload): void {
    this.saving.set(true);
    this.errorMsg.set(null);
    this.feedbackMsg.set(null);

    const body = {
      ...payload,
      discount_cents: payload.discountCents,
      discount_bp: payload.discountBp,
      starts_at: payload.startsAt,
      ends_at: payload.endsAt,
    };

    const request$ = payload.id
      ? this.http.put(`/api/promotions/${payload.id}`, body)
      : this.http.post('/api/promotions', body);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editingPromo.set(null);
        this.feedbackMsg.set(
          payload.id ? 'Promoción actualizada.' : 'Promoción creada.',
        );
        this.loadPromotions();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMsg.set(err?.error?.error || 'No se pudo guardar la promoción.');
      },
    });
  }

  deletePromo(promo: AdminPromotionRecord): void {
    this.errorMsg.set(null);
    this.feedbackMsg.set(null);

    this.http.delete(`/api/promotions/${promo.id}`).subscribe({
      next: () => {
        this.feedbackMsg.set(`Promoción "${promo.name}" eliminada.`);
        this.loadPromotions();
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.error || 'No se pudo eliminar la promoción.');
      },
    });
  }
}