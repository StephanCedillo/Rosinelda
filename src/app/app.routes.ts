

import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth-guard';
import { roleGuard } from './core/guards/role-guard';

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
  children: []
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
