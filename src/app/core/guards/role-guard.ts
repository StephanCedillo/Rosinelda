import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, take } from 'rxjs';

import { AuthService } from '../services/auth';
import { UserRole } from '../models/user.model';

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const allowedRoles = route.data['roles'] as UserRole[] | undefined;

  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }

  if (auth.currentUser()) {
    return auth.hasRole(allowedRoles)
      ? true
      : router.createUrlTree(['/acceso-denegado']);
  }

  if (!auth.getToken()) {
    return router.createUrlTree(['/login']);
  }

  return auth.loadSession().pipe(
    take(1),
    map(() =>
      auth.hasRole(allowedRoles)
        ? true
        : router.createUrlTree(['/acceso-denegado']),
    ),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
  
};