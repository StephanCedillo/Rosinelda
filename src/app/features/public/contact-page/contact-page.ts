import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface ApiContactInfo {
  businessName?: string | null;
  business_name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  hours?: string | null;
  opening_hours?: string | null;
}

@Component({
  selector: 'app-contact-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './contact-page.html',
  styleUrl: './contact-page.scss',
})
export class ContactPage {
  private readonly http = inject(HttpClient);

  readonly initialContact = input<ApiContactInfo | null>(null);

  readonly contactInfo = signal<ApiContactInfo | null>(null);
  readonly loading = signal<boolean>(false);
  readonly error = signal<string | null>(null);

  name = '';
  email = '';
  message = '';
  readonly sending = signal<boolean>(false);
  readonly submitStatus = signal<string | null>(null);
  readonly submitSuccess = signal<boolean | null>(null);

  constructor() {
    effect(() => {
      const provided = this.initialContact();
      if (provided !== null) {
        this.contactInfo.set(provided);
        this.loading.set(false);
        this.error.set(null);
      } else {
        this.fetchContactInfo();
      }
    });
  }

  getBusinessName(info: ApiContactInfo | null): string | null {
    const val = (info?.businessName ?? info?.business_name)?.trim();
    return val ? val : null;
  }

  getAddress(info: ApiContactInfo | null): string | null {
    const val = info?.address?.trim();
    return val ? val : null;
  }

  getPhone(info: ApiContactInfo | null): string | null {
    const val = info?.phone?.trim();
    return val ? val : null;
  }

  getEmail(info: ApiContactInfo | null): string | null {
    const val = info?.email?.trim();
    return val ? val : null;
  }

  getHours(info: ApiContactInfo | null): string | null {
    const val = (info?.hours ?? info?.opening_hours)?.trim();
    return val ? val : null;
  }

  hasAnyContactDetail(info: ApiContactInfo | null): boolean {
    if (!info) return false;
    return Boolean(
      this.getBusinessName(info) ||
        this.getAddress(info) ||
        this.getPhone(info) ||
        this.getEmail(info) ||
        this.getHours(info),
    );
  }

  fetchContactInfo(): void {
    this.loading.set(true);
    this.error.set(null);

    this.http.get<ApiContactInfo & { data?: ApiContactInfo }>('/api/settings/tax').subscribe({
      next: (res) => {
        this.contactInfo.set(res.data ?? res);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No se pudo obtener la información de contacto desde la API.');
        this.loading.set(false);
      },
    });
  }

  sendMessage(): void {
    if (!this.name.trim() || !this.message.trim()) return;
    this.sending.set(true);
    this.submitStatus.set(null);
    this.submitSuccess.set(null);

    this.http
      .post('/api/contact', {
        name: this.name.trim(),
        email: this.email.trim(),
        message: this.message.trim(),
      })
      .subscribe({
        next: () => {
          this.sending.set(false);
          this.submitSuccess.set(true);
          this.submitStatus.set('Mensaje enviado correctamente.');
          this.name = '';
          this.email = '';
          this.message = '';
        },
        error: () => {
          this.sending.set(false);
          this.submitSuccess.set(false);
          this.submitStatus.set('No se pudo enviar el mensaje.');
        },
      });
  }
}