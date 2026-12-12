import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { SettingsService } from '../../../../core/services/settings';

@Component({
  selector: 'app-settings-page',
  imports: [CommonModule],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})

export class SettingsPage implements OnInit {
  readonly settings = inject(SettingsService);

  readonly percentInput = signal<string>('15');
  readonly successMsg = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  readonly parsedPercent = computed(() => {
    const val = Number.parseFloat(this.percentInput());
    return Number.isFinite(val) ? val : NaN;
  });

  readonly isValidRate = computed(() => {
    const p = this.parsedPercent();
    return Number.isFinite(p) && p >= 0 && p <= 100;
  });

  readonly previewTaxRateBp = computed(() => {
    if (!this.isValidRate()) return 0;
    return Math.round(this.parsedPercent() * 100);
  });

  readonly sampleTaxCents = computed(() =>
    Math.round((1000 * this.previewTaxRateBp()) / 10000),
  );

  ngOnInit(): void {
    this.settings.loadTaxRate().subscribe({
      next: (res) => {
        if (typeof res?.taxRateBp === 'number') {
          this.percentInput.set((res.taxRateBp / 100).toFixed(2).replace(/\.00$/, ''));
        }
      },
      error: () => {
        this.errorMsg.set('No se pudo cargar la configuración actual del IVA.');
      },
    });
  }

  onPercentChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.percentInput.set(input.value);
    this.successMsg.set(null);
    this.errorMsg.set(null);
  }

  setPercent(value: number): void {
    this.percentInput.set(String(value));
    this.successMsg.set(null);
    this.errorMsg.set(null);
  }

  save(): void {
    if (!this.isValidRate()) {
      this.errorMsg.set('Ingresa un porcentaje de IVA válido entre 0 y 100.');
      return;
    }

    this.successMsg.set(null);
    this.errorMsg.set(null);

    this.settings.updateTaxRateBp(this.previewTaxRateBp()).subscribe({
      next: (res) => {
        const finalPercent = ((res.taxRateBp ?? this.previewTaxRateBp()) / 100)
          .toFixed(2)
          .replace(/\.00$/, '');
        this.percentInput.set(finalPercent);
        this.successMsg.set(`IVA actualizado correctamente al ${finalPercent}%.`);
      },
      error: (err) => {
        this.errorMsg.set(
          err?.error?.error || 'No se pudo actualizar el IVA en el servidor.',
        );
      },
    });
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}