import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';

export interface ApiContactInfo {
  businessName?: string | null;
  business_name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  hours?: string | null;
  opening_hours?: string | null;
  instagram?: string | null;
  mapsUrl?: string | null;
  maps_url?: string | null;
}

export interface ResolvedContact {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  instagram: string;
  mapsUrl: string;
}

// Datos reales del local: se usan cuando la API no trae el campo.
const DEFAULT_CONTACT: ResolvedContact = {
  businessName: 'La Rosinelda',
  address: 'Bartolomé García 345 y Av. Teodoro Gómez, Ibarra, Ecuador',
  phone: '(06) 264-0108',
  email: 'artisanrosinelda@gmail.com',
  hours: 'Todos los días · 9:00 a. m. – 7:00 p. m.',
  instagram: 'rosinelda_ec',
  mapsUrl:
    'https://www.google.com/maps/place/rosinelda/data=!4m2!3m1!1s0x8e2a3ccf40c97e49:0xdd119ac7229ec005',
};

// Horario usado solo para la pastilla "Abierto ahora" (todos los días).
const OPEN_HOUR = 9;
const CLOSE_HOUR = 19;

@Component({
  selector: 'app-contact-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  templateUrl: './contact-page.html',
  styleUrl: './contact-page.scss',
})
export class ContactPage {
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);

  readonly initialContact = input<ApiContactInfo | null>(null);

  readonly contactInfo = signal<ApiContactInfo | null>(null);

  // API manda; si falta un campo, se usa el dato real del local.
  readonly info = computed<ResolvedContact>(() => {
    const raw = this.contactInfo();
    const d = DEFAULT_CONTACT;
    return {
      businessName:
        this.clean(raw?.businessName) ?? this.clean(raw?.business_name) ?? d.businessName,
      address: this.clean(raw?.address) ?? d.address,
      phone: this.clean(raw?.phone) ?? d.phone,
      email: this.clean(raw?.email) ?? d.email,
      hours: this.clean(raw?.hours) ?? this.clean(raw?.opening_hours) ?? d.hours,
      instagram: (this.clean(raw?.instagram) ?? d.instagram).replace(/^@/, ''),
      mapsUrl: this.clean(raw?.mapsUrl) ?? this.clean(raw?.maps_url) ?? d.mapsUrl,
    };
  });

  // (06) 264-0108  ->  +59362640108
  readonly phoneHref = computed(() => {
    const digits = this.info().phone.replace(/\D/g, '');
    return digits.startsWith('0') ? `+593${digits.slice(1)}` : digits;
  });

  readonly mapEmbedUrl = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${encodeURIComponent(this.info().address)}&z=16&output=embed`,
    ),
  );

  readonly openNow = signal<boolean>(this.computeOpenNow());

  // Formulario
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
      } else {
        this.fetchContactInfo();
      }
    });
  }

  private clean(value?: string | null): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private computeOpenNow(): boolean {
    const hourPart = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Guayaquil',
      hour: 'numeric',
      hour12: false,
    })
      .formatToParts(new Date())
      .find((p) => p.type === 'hour');
    const hour = Number(hourPart?.value);
    return hour >= OPEN_HOUR && hour < CLOSE_HOUR;
  }

  fetchContactInfo(): void {
    this.http.get<ApiContactInfo & { data?: ApiContactInfo }>('/api/settings/tax').subscribe({
      next: (res) => this.contactInfo.set(res.data ?? res),
      error: () => {
        // Silencioso: se muestran los datos del local por defecto.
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
  readonly year = new Date().getFullYear();

scrollTo(sectionId: string): void {
  document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
}