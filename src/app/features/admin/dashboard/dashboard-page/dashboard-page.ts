
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';


export interface DashboardTopProduct {
  productId: number;
  productName: string;
  unitsSold: number;
  revenueCents: number;
}

export interface DashboardLowStockSupply {
  id: number;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
}

export interface DashboardPaymentTotal {
  method: string;
  txCount: number;
  totalCents: number;
}

export interface DashboardStatsResponse {
  today: {
    salesCount: number;
    salesCents: number;
    subtotalCents: number;
    taxCents: number;
    averageTicketCents: number;
  };
  topProducts: DashboardTopProduct[];
  lowStockSupplies: DashboardLowStockSupply[];
  paymentsByMethod: DashboardPaymentTotal[];
  todayPaymentsByMethod: DashboardPaymentTotal[];
}


@Component({
  selector: 'app-dashboard-page',
  imports: [CommonModule],
  templateUrl: './dashboard-page.html',
  styleUrl: './dashboard-page.scss',
})

export class DashboardPage implements OnInit {
  private readonly http = inject(HttpClient);

  readonly stats = signal<DashboardStatsResponse | null>(null);
  readonly loading = signal<boolean>(false);
  readonly errorMsg = signal<string | null>(null);

  ngOnInit(): void {
    this.loadStats();
  }

  loadStats(): void {
    this.loading.set(true);
    this.errorMsg.set(null);

    this.http.get<DashboardStatsResponse>('/api/dashboard/stats').subscribe({
      next: (res) => {
        this.stats.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.errorMsg.set('No se pudieron cargar las estadísticas del dashboard.');
        this.loading.set(false);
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