import { Component, inject, input } from '@angular/core';
import { AuthService } from '@auth0/auth0-angular';
import { Logo } from '../logo';
import { ThemeToggle } from '../theme-toggle';

@Component({
  imports: [Logo, ThemeToggle],
  template: `
    <div class="login">
      <section class="login-art">
        <div class="logo"><app-logo /> Search Service</div>
        <!-- El árbol se recorre nivel por nivel, como el crawler. -->
        <svg class="tree" viewBox="0 0 260 170" aria-hidden="true">
          <g class="edges">
            <path class="l1" pathLength="1" d="M130 22 L65 85" /><path class="l1" pathLength="1" d="M130 22 L195 85" />
            <path class="l2" pathLength="1" d="M65 85 L30 148" /><path class="l2" pathLength="1" d="M65 85 L100 148" /><path class="l2" pathLength="1" d="M195 85 L230 148" />
          </g>
          <circle class="n0" cx="130" cy="22" r="9" />
          <circle class="n1" cx="65" cy="85" r="9" /><circle class="n1" cx="195" cy="85" r="9" />
          <circle class="n2" cx="30" cy="148" r="9" /><circle class="n2" cx="100" cy="148" r="9" /><circle class="n2" cx="230" cy="148" r="9" />
        </svg>
        <p class="login-claim">Crawling de sitios</p>
      </section>

      <section class="login-form">
        <app-theme-toggle class="login-theme" />
        <h1>Ingresar</h1>
        <p>Usá tu cuenta de Google para administrar tus sitios.</p>
        <button type="button" class="btn google" (click)="login()">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.89 2.68-6.62z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z" />
            <path fill="#FBBC05" d="M3.96 10.71a5.4 5.4 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33z" />
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z" />
          </svg>
          Continuar con Google
        </button>
      </section>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  /** ?volver=/ruta: a dónde ir después de ingresar. */
  readonly volver = input<string>();

  protected login() {
    // connection: va directo a Google, sin mostrar la pantalla de Auth0
    this.auth.loginWithRedirect({
      appState: { target: this.volver() || '/sitios' },
      authorizationParams: { connection: 'google-oauth2' },
    });
  }
}
