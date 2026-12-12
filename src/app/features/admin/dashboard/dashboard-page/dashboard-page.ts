import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';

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

export interface DashboardHourlySale {
  hour: string;
  salesCount: number;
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
  hourlySales?: DashboardHourlySale[];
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

  readonly hourlySeries = computed<DashboardHourlySale[]>(() => {
    const raw = this.stats()?.hourlySales ?? [];
    return [...raw]
      .filter((item) => item.totalCents > 0 || item.salesCount > 0)
      .sort((a, b) => a.hour.localeCompare(b.hour));
  });

  readonly maxHourlyCents = computed<number>(() => {
    const series = this.hourlySeries();
    if (series.length === 0) return 0;
    return Math.max(...series.map((item) => item.totalCents));
  });

  readonly peakHours = computed<string[]>(() => {
    const maxCents = this.maxHourlyCents();
    if (maxCents <= 0) return [];
    return this.hourlySeries()
      .filter((item) => item.totalCents === maxCents)
      .map((item) => this.formatHourLabel(item.hour));
  });

  readonly topFiveProducts = computed<DashboardTopProduct[]>(() => {
    const list = this.stats()?.topProducts ?? [];
    return [...list]
      .filter((prod) => prod.unitsSold > 0)
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueCents - a.revenueCents)
      .slice(0, 5);
  });

  readonly maxTopUnits = computed<number>(() => {
    const list = this.topFiveProducts();
    if (list.length === 0) return 0;
    return Math.max(...list.map((prod) => prod.unitsSold));
  });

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

  isPeakHour(hour: string): boolean {
    const maxCents = this.maxHourlyCents();
    if (maxCents <= 0) return false;
    const found = this.hourlySeries().find((item) => item.hour === hour);
    return found ? found.totalCents === maxCents : false;
  }

  formatHourLabel(hour: string): string {
    const h = Number(hour);
    if (Number.isNaN(h)) return hour;
    return `${String(h).padStart(2, '0')}:00`;
  }

  getBarHeightPercent(totalCents: number): number {
    const max = this.maxHourlyCents();
    if (max <= 0 || totalCents <= 0) return 0;
    return Math.max(8, Math.round((totalCents / max) * 100));
  }

  getHorizontalBarPercent(unitsSold: number): number {
    const max = this.maxTopUnits();
    if (max <= 0 || unitsSold <= 0) return 0;
    return Math.max(8, Math.round((unitsSold / max) * 100));
  }

  getMissingStock(stock: number, minStock: number): number {
    return Math.max(0, Number((minStock - stock).toFixed(2)));
  }

  peakSummaryText(): string {
    const peaks = this.peakHours();
    if (peaks.length === 0) return '';
    const maxCents = this.maxHourlyCents();
    const peakItems = this.hourlySeries().filter((item) => item.totalCents === maxCents);
    const totalPeakTx = peakItems.reduce((acc, item) => acc + item.salesCount, 0);
    return `${peaks.join(', ')} · ${this.formatCents(maxCents)} (${totalPeakTx} ${totalPeakTx === 1 ? 'venta' : 'ventas'})`;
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