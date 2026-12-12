import { inject } from '@angular/core';
import { RedirectCommand, Router, Routes } from '@angular/router';

import { authGuard } from './core/guards/auth-guard';
import { roleGuard } from './core/guards/role-guard';
import { AuthService } from './core/services/auth';

import { PublicLayout } from './layouts/public-layout/public-layout/public-layout';
import { AdminLayout } from './layouts/admin-layout/admin-layout/admin-layout';

import { LoginPage } from './features/auth/login-page/login-page';
import { AccessDenied } from './features/auth/access-denied/access-denied';

import { HomePage } from './features/public/home-page/home-page';
import { CatalogPage } from './features/public/catalog-page/catalog-page';
import { PromotionsPage } from './features/public/promotions-page/promotions-page';
import { ContactPage } from './features/public/contact-page/contact-page';

export const routes: Routes = [
  // Sitio público
  {
    path: '',
    component: PublicLayout,
    children: [
      {
        path: '',
        component: HomePage,
      },
      {
        path: 'catalogo',
        component: CatalogPage,
      },
      {
        path: 'promociones',
        component: PromotionsPage,
      },
      {
        path: 'contacto',
        component: ContactPage,
      },
    ],
  },

  // Inicio de sesión
  {
    path: 'login',
    component: LoginPage,
  },

  // Área administrativa
  {
    path: 'admin',
    component: AdminLayout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [
          () => {
            const auth = inject(AuthService);
            const router = inject(Router);
            const role = auth.currentUser()?.role;
            const target = role?.toLowerCase() === 'cashier' ? '/admin/pos' : '/admin/dashboard';
            return new RedirectCommand(router.parseUrl(target));
          },
        ],
        children: [],
      },
      {
        path: 'dashboard',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./features/admin/dashboard/dashboard-page/dashboard-page').then(
            (m) => m.DashboardPage,
          ),
      },
      {
        path: 'pos',
        canActivate: [roleGuard],
        data: { roles: ['admin', 'cashier'] },
        loadComponent: () =>
          import('./features/admin/pos/pos-page/pos-page').then((m) => m.PosPage),
      },
      {
        path: 'invoices',
        canActivate: [roleGuard],
        data: { roles: ['admin', 'cashier'] },
        loadComponent: () =>
          import('./features/admin/invoices/invoice-list-page/invoice-list-page').then(
            (m) => m.InvoiceListPage,
          ),
      },
      {
        path: 'catalog',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./features/admin/catalog/product-list-page/product-list-page').then(
            (m) => m.ProductListPage,
          ),
      },
      {
        path: 'inventory',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./features/admin/inventory/supply-list-page/supply-list-page').then(
            (m) => m.SupplyListPage,
          ),
      },
      {
        path: 'promotions',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./features/admin/promotions-admin/promotion-list-page/promotion-list-page').then(
            (m) => m.PromotionListPage,
          ),
      },
      {
        path: 'users',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./features/admin/users/user-list-page/user-list-page').then(
            (m) => m.UserListPage,
          ),
      },
      {
        path: 'settings',
        canActivate: [roleGuard],
        data: { roles: ['admin'] },
        loadComponent: () =>
          import('./features/admin/settings/settings-page/settings-page').then(
            (m) => m.SettingsPage,
          ),
      },
    ],
  },

  // Acceso denegado
  {
    path: 'acceso-denegado',
    component: AccessDenied,
  },

  // Ruta inexistente
  {
    path: '**',
    redirectTo: '',
  },
];