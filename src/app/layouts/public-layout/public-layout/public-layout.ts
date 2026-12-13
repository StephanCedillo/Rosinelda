import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ThemeService } from '../../../core/services/theme';
import { Logo } from '../../../shared/components/logo/logo';
import { ContactPage } from '../../../features/public/contact-page/contact-page';

@Component({
  selector: 'app-public-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, Logo, ContactPage],
  templateUrl: './public-layout.html',
  styleUrl: './public-layout.scss',
})
export class PublicLayout {
  private readonly router = inject(Router);
  readonly theme = inject(ThemeService);

  scrollToSection(sectionId: string): void {
    this.theme.closeSideMenu();

    const scrollNow = () => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const currentPath = this.router.url.split('#')[0].split('?')[0];
    if (currentPath === '' || currentPath === '/') {
      scrollNow();
    } else {
      void this.router.navigate(['/']).then(() => {
        setTimeout(scrollNow, 80);
      });
    }
  }
}