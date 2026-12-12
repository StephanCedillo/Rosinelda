
import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type VibeMode = 'clasico' | 'fresco';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly vibeMode = signal<VibeMode>('clasico');
  readonly sideMenuOpen = signal(false);

  readonly isFreshVibe = computed(() => this.vibeMode() === 'fresco');

  constructor() {
    effect(() => {
      const mode = this.vibeMode();
      this.document.documentElement.dataset['vibeMode'] = mode;
    });
  }

  toggleVibeMode(): void {
    this.vibeMode.update((mode) => (mode === 'clasico' ? 'fresco' : 'clasico'));
  }

  toggleSideMenu(): void {
    this.sideMenuOpen.update((open) => !open);
  }

  closeSideMenu(): void {
    this.sideMenuOpen.set(false);
  }
}
