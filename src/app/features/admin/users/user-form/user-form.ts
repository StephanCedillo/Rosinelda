import { CommonModule } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';



export interface AdminUserRecord {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'cashier';
  active: number;
  createdAt?: string | null;
}

export interface UserFormSubmitPayload {
  id?: number;
  name: string;
  email: string;
  role: 'admin' | 'cashier';
  active: number;
  password?: string;
}
@Component({
  selector: 'app-user-form',
  imports: [CommonModule],
  templateUrl: './user-form.html',
  styleUrl: './user-form.scss',
})

export class UserForm {
  readonly user = input<AdminUserRecord | null>(null);
  readonly submitting = input<boolean>(false);

  readonly cancel = output<void>();
  readonly save = output<UserFormSubmitPayload>();

  readonly name = signal<string>('');
  readonly email = signal<string>('');
  readonly role = signal<'admin' | 'cashier'>('cashier');
  readonly password = signal<string>('');
  readonly active = signal<boolean>(true);
  readonly errorMsg = signal<string | null>(null);

  constructor() {
    effect(() => {
      const current = this.user();
      this.errorMsg.set(null);
      this.password.set('');
      if (current) {
        this.name.set(current.name);
        this.email.set(current.email);
        this.role.set(current.role);
        this.active.set(Boolean(current.active));
      } else {
        this.name.set('');
        this.email.set('');
        this.role.set('cashier');
        this.active.set(true);
      }
    });
  }

  submit(): void {
    const cleanName = this.name().trim();
    const cleanEmail = this.email().trim();
    const rawPass = this.password();
    const isEditing = Boolean(this.user());

    if (!cleanName || !cleanEmail) {
      this.errorMsg.set('Completa nombre y correo.');
      return;
    }

    if (!isEditing && rawPass.length < 4) {
      this.errorMsg.set('Ingresa una contraseña de al menos 4 caracteres.');
      return;
    }

    if (isEditing && rawPass.length > 0 && rawPass.length < 4) {
      this.errorMsg.set('La nueva contraseña debe tener al menos 4 caracteres.');
      return;
    }

    const payload: UserFormSubmitPayload = {
      id: this.user()?.id,
      name: cleanName,
      email: cleanEmail,
      role: this.role(),
      active: this.active() ? 1 : 0,
    };

    if (rawPass) {
      payload.password = rawPass;
    }

    this.save.emit(payload);
  }
}