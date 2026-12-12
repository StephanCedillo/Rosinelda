import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { AdminUserRecord, UserForm, UserFormSubmitPayload } from '../user-form/user-form';

@Component({
  selector: 'app-user-list-page',
  imports: [CommonModule, UserForm],
  templateUrl: './user-list-page.html',
  styleUrl: './user-list-page.scss',
})

export class UserListPage implements OnInit {
  private readonly http = inject(HttpClient);

  readonly users = signal<AdminUserRecord[]>([]);
  readonly loading = signal<boolean>(false);
  readonly saving = signal<boolean>(false);
  readonly formOpen = signal<boolean>(false);
  readonly editingUser = signal<AdminUserRecord | null>(null);
  readonly feedbackMsg = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.errorMsg.set(null);

    this.http.get<{ users: AdminUserRecord[] }>('/api/users').subscribe({
      next: (res) => {
        this.users.set(res.users ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.errorMsg.set('No se pudieron cargar los usuarios.');
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.editingUser.set(null);
    this.formOpen.set(true);
  }

  openEdit(user: AdminUserRecord): void {
    this.editingUser.set(user);
    this.formOpen.set(true);
  }

  closeForm(): void {
    if (this.saving()) return;
    this.formOpen.set(false);
    this.editingUser.set(null);
  }

  handleSave(payload: UserFormSubmitPayload): void {
    this.saving.set(true);
    this.errorMsg.set(null);
    this.feedbackMsg.set(null);

    const request$ = payload.id
      ? this.http.put(`/api/users/${payload.id}`, payload)
      : this.http.post('/api/users', payload);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.editingUser.set(null);
        this.feedbackMsg.set(
          payload.id ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.',
        );
        this.loadUsers();
      },
      error: (err) => {
        this.saving.set(false);
        this.errorMsg.set(err?.error?.error || 'No se pudo guardar el usuario.');
      },
    });
  }

  deactivateUser(user: AdminUserRecord): void {
    this.errorMsg.set(null);
    this.feedbackMsg.set(null);

    this.http.delete(`/api/users/${user.id}`).subscribe({
      next: () => {
        this.feedbackMsg.set(`Usuario "${user.name}" desactivado.`);
        this.loadUsers();
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.error || 'No se pudo desactivar el usuario.');
      },
    });
  }
}