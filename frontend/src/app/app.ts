import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@auth0/auth0-angular';
import { Icon } from './icon';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';

@Component({
  selector: 'app-root',
  imports: [Icon, Logo, ThemeToggle, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (user()) {
      <header class="topbar">
        <a class="logo" routerLink="/sitios">
          <app-logo />
          Search Service
        </a>
        <nav aria-label="Principal">
          <a routerLink="/sitios" routerLinkActive="active">
            <app-icon name="globe" />
            Sitios
            <span class="tab-indicator"></span>
          </a>
          <a routerLink="/busqueda" routerLinkActive="active">
            <app-icon name="search" />
            Búsqueda
            <span class="tab-indicator"></span>
          </a>
        </nav>
        <div class="user">
          <span [title]="user()?.email ?? ''">{{ user()?.name }}</span>
          <app-theme-toggle />
          <button type="button" class="icon-btn" (click)="logout()" title="Cerrar sesión" aria-label="Cerrar sesión">
            <app-icon name="logout" />
          </button>
        </div>
      </header>
    }
    <main>
      @if (error(); as e) {
        <div class="alert" role="alert">
          Error de autenticación: {{ e.message }}
          <button type="button" class="btn ghost sm" (click)="logout()">Volver a ingresar</button>
        </div>
      }
      <router-outlet />
    </main>
  `,
})
export class App {
  private readonly auth = inject(AuthService);
  protected readonly user = toSignal(this.auth.user$);
  protected readonly error = toSignal(this.auth.error$);

  protected logout() {
    this.auth.logout({ logoutParams: { returnTo: window.location.origin } });
  }
}
