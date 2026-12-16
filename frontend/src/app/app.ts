import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@auth0/auth0-angular';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <aside class="sidebar">
      <div class="logo mono">search://svc</div>
      <nav>
        <a routerLink="/sitios" routerLinkActive="active">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <circle cx="3" cy="8" r="1.5" /><circle cx="8" cy="4" r="1.5" /><circle cx="8" cy="12" r="1.5" /><circle cx="13" cy="8" r="1.5" />
            <path d="M4.5 7.3 6.5 4.7M4.5 8.7l2 2.6M9.5 4.7l2 2.6M9.5 11.3l2-2.6" />
          </svg>
          Sitios
        </a>
        <a routerLink="/busqueda" routerLinkActive="active">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" /><path d="m10.2 10.2 3.3 3.3" />
          </svg>
          Búsqueda
        </a>
      </nav>
      @if (user(); as u) {
        <div class="user">
          <span [title]="u.email ?? ''">{{ u.name }}</span>
          <button type="button" class="btn ghost sm" (click)="logout()">Salir</button>
        </div>
      }
    </aside>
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
