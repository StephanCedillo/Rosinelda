
import { Component, OnInit, computed, inject } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

type CurrentUser = NonNullable<ReturnType<AuthService['currentUser']>>;
type AppRole = CurrentUser['role'];

export interface AdminNavItem {
  label: string;
  path: string;
  roles: AppRole[];
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayout implements OnInit {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly navItems: AdminNavItem[] = [
    { label: 'Dashboard', path: '/admin/dashboard', roles: ['admin', 'cajero'] as AppRole[] },
    { label: 'POS', path: '/admin/pos', roles: ['admin', 'cajero'] as AppRole[] },
    { label: 'Facturas', path: '/admin/invoices', roles: ['admin', 'cajero'] as AppRole[] },
    { label: 'Catálogo', path: '/admin/catalog', roles: ['admin'] as AppRole[] },
    { label: 'Inventario', path: '/admin/inventory', roles: ['admin'] as AppRole[] },
    { label: 'Promociones', path: '/admin/promotions', roles: ['admin'] as AppRole[] },
    { label: 'Usuarios', path: '/admin/users', roles: ['admin'] as AppRole[] },
    { label: 'Configuración', path: '/admin/settings', roles: ['admin'] as AppRole[] },
  ];

  readonly visibleNavItems = computed(() => {
    const user = this.auth.currentUser();
    if (!user) return [];
    return this.navItems.filter((item) => item.roles.includes(user.role));
  });

  ngOnInit(): void {
    if (this.auth.currentUser()) {
      if (!this.auth.hasRole(['admin'])) {
        this.auth.logout();
      }
      return;
    }

    if (!this.auth.getToken()) {
      void this.router.navigate(['/login']);
      return;
    }

    this.auth.loadSession().subscribe({
      next: ({ user }) => {
        if (user.role !== 'admin') {
          this.auth.logout();
        }
      },
      error: () => {
        void this.router.navigate(['/login']);
      },
    });
  }

  logout(): void {
    this.auth.logout();
  }
}