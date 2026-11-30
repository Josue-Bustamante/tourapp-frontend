import { Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';

interface NavLink {
  label: string;
  path: string;
  fragment?: string;
  activeOptions: IsActiveMatchOptions;
}

@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.css',
})
export class PublicLayoutComponent {
  protected readonly auth = inject(AuthService);

  protected readonly menuOpen = signal(false);
  protected readonly year = new Date().getFullYear();
  protected readonly navLinks: NavLink[] = [
    {
      label: 'Inicio',
      path: '/',
      activeOptions: {
        paths: 'exact',
        queryParams: 'ignored',
        matrixParams: 'ignored',
        fragment: 'exact',
      },
    },
    {
      label: 'Tours',
      path: '/tours',
      activeOptions: {
        paths: 'subset',
        queryParams: 'ignored',
        matrixParams: 'ignored',
        fragment: 'ignored',
      },
    },
    {
      label: 'Destinos',
      path: '/',
      fragment: 'destinos',
      activeOptions: {
        paths: 'exact',
        queryParams: 'ignored',
        matrixParams: 'ignored',
        fragment: 'exact',
      },
    },
    {
      label: 'Nosotros',
      path: '/',
      fragment: 'nosotros',
      activeOptions: {
        paths: 'exact',
        queryParams: 'ignored',
        matrixParams: 'ignored',
        fragment: 'exact',
      },
    },
  ];

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
