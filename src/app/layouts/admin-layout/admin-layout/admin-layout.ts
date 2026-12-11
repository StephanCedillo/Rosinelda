import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
})
export class AdminLayout implements OnInit {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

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