import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule,RouterLink],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  email = '';
  password = '';
  loading = false;
  errorMessage = '';

  onSubmit(): void {
    if (this.loading) return;

    this.errorMessage = '';
    this.loading = true;

    this.auth
      .login({
        email: this.email.trim(),
        password: this.password,
      })
      .subscribe({
        next: (response) => {
          this.loading = false;
          const targetRoute =
            response.user.role === 'admin' ? ['/admin'] : ['/admin/pos'];
          void this.router.navigate(targetRoute);
        },
        error: (error: HttpErrorResponse) => {
          this.loading = false;
          this.errorMessage =
            error.error?.error ?? 'No se pudo iniciar sesión. Inténtalo nuevamente.';
        },
      });
  }
}