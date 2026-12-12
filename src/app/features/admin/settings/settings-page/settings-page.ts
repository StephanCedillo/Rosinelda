import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ContactSettings, SettingsService } from '../../../../core/services/settings';

@Component({
  selector: 'app-settings-page',
  imports: [CommonModule, FormsModule],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage implements OnInit {
  readonly settings = inject(SettingsService);

  // --- Estado de IVA ---
  readonly percentInput = signal<string>('15');
  readonly successMsg = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  // --- Estado de Contacto ---
  businessName = '';
  address = '';
  phone = '';
  email = '';
  hours = '';
  readonly savingContact = signal<boolean>(false);
  readonly contactSuccessMsg = signal<string | null>(null);
  readonly contactErrorMsg = signal<string | null>(null);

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

    this.settings.loadContactInfo().subscribe({
      next: (info: ContactSettings) => {
        this.businessName = info?.businessName ?? '';
        this.address = info?.address ?? '';
        this.phone = info?.phone ?? '';
        this.email = info?.email ?? '';
        this.hours = info?.hours ?? '';
      },
      error: () => {
        this.contactErrorMsg.set('No se pudo cargar la información de contacto.');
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

  saveContact(): void {
    this.savingContact.set(true);
    this.contactSuccessMsg.set(null);
    this.contactErrorMsg.set(null);

    const payload: ContactSettings = {
      businessName: this.businessName.trim(),
      address: this.address.trim(),
      phone: this.phone.trim(),
      email: this.email.trim(),
      hours: this.hours.trim(),
    };

    this.settings.updateContactInfo(payload).subscribe({
      next: (res) => {
        this.businessName = res.businessName ?? payload.businessName;
        this.address = res.address ?? payload.address;
        this.phone = res.phone ?? payload.phone;
        this.email = res.email ?? payload.email;
        this.hours = res.hours ?? payload.hours;
        this.savingContact.set(false);
        this.contactSuccessMsg.set(
          res.message || 'Información de contacto actualizada correctamente.',
        );
      },
      error: (err) => {
        this.savingContact.set(false);
        this.contactErrorMsg.set(
          err?.error?.error || 'No se pudo guardar la información de contacto.',
        );
      },
    });
  }

  formatCents(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`;
  }
}