
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { catchError, throwError } from 'rxjs';
import { ApiService } from './api';
import {
  LoginCredentials,
  LoginResponse,
  MeResponse,
  User,
  UserRole,
} from '../models/user.model';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly TOKEN_KEY = 'rosinelda_token';

  private readonly currentUserSignal = signal<User | null>(null);

  readonly currentUser = this.currentUserSignal.asReadonly();

  readonly isAuthenticated = computed(
    () => this.currentUserSignal() !== null,
  );

  readonly userRole = computed(
    () => this.currentUserSignal()?.role ?? null,
  );

  login(credentials: LoginCredentials): Observable<LoginResponse> {
    return this.api.post<LoginResponse>(
      '/auth/login',
      credentials,
    ).pipe(
      tap((response) => {
        localStorage.setItem(this.TOKEN_KEY, response.token);
        this.currentUserSignal.set(response.user);
      }),
    );
  }

  loadSession(): Observable<MeResponse> {
  return this.api.get<MeResponse>('/auth/me').pipe(
    tap((response) => {
      this.currentUserSignal.set(response.user);
    }),
    catchError((err) => {
      this.clearSession();
      return throwError(() => err);
    }),
  );
}

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    this.currentUserSignal.set(null);
    void this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  hasRole(roles: UserRole[]): boolean {
    const user = this.currentUserSignal();

    return user !== null && roles.includes(user.role);
  }

  clearSession(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    this.currentUserSignal.set(null);
  }
}
