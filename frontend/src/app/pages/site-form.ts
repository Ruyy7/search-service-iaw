import { HttpClient, httpResource } from '@angular/common/http';
import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, FREQUENCIES, Site } from '../api';
import { Depth } from '../depth';

const DEFAULT_EXTRACTOR = `function extract(request, response) {
  let $ = response.$;
  return [{
    name: $('title').text(),
    url: request.url,
    description:
      $('meta[property="og:description"]').attr('content') ||
      $('meta[name="description"]').attr('content') ||
      $('p').text()
  }];
}`;

const RESOLVER_EXAMPLE = `Vacío = seguir todos los <a href>. Ejemplo:

function pageResolver(request, response) {
  let $ = response.$;
  var links = [];
  $('a').each(function () {
    links.push(this.href);
  });
  return links;
}`;

@Component({
  imports: [FormsModule, RouterLink, Depth],
  template: `
    <header class="page-header">
      <div class="crumbs">
        <a routerLink="/sitios">‹ Sitios</a><span>/</span>
        @if (id()) {
          <a [routerLink]="['/sitios', id()]">{{ form().name }}</a><span>/</span><span>Editar</span>
        } @else {
          <span>Nuevo sitio</span>
        }
      </div>
      <h1>{{ id() ? 'Editar sitio' : 'Nuevo sitio' }}</h1>
    </header>

    <div class="scroll padded">
      @if (site.error()) {
        <div class="empty" role="alert">No se pudo cargar el sitio.</div>
      } @else if (site.isLoading()) {
        <div class="empty">Cargando…</div>
      } @else {
        <form class="form" (ngSubmit)="save()">
          <h2 class="section-title">Información básica</h2>
          <div class="field">
            <label for="name">Nombre del sitio<small>Una etiqueta legible para identificarlo</small></label>
            <input id="name" name="name" class="input" required placeholder="ej. Vercel Docs" [(ngModel)]="form().name" />
          </div>
          <div class="field">
            <label for="url">URL</label>
            <input id="url" name="url" type="url" class="input mono" required placeholder="https://ejemplo.com/docs" [(ngModel)]="form().url" />
          </div>
          <div class="field">
            <span class="label">Profundidad de crawling<small>Niveles a visitar, incluyendo el home</small></span>
            <div class="inline">
              <div class="stepper">
                <button type="button" aria-label="Menos niveles" [disabled]="form().depth <= 1" (click)="form().depth = form().depth - 1">−</button>
                <output class="mono">{{ form().depth }}</output>
                <button type="button" aria-label="Más niveles" [disabled]="form().depth >= 5" (click)="form().depth = form().depth + 1">+</button>
              </div>
              <app-depth [levels]="form().depth" />
              <span class="muted small">{{ form().depth === 1 ? 'Solo el home' : 'Home + ' + (form().depth - 1) + (form().depth === 2 ? ' nivel' : ' niveles') + ' de links' }}</span>
            </div>
          </div>
          <div class="field">
            <span class="label">Frecuencia de crawling</span>
            <div class="chips" role="radiogroup" aria-label="Frecuencia de crawling">
              @for (f of frequencies; track f.minutes) {
                <label class="chip">
                  <input type="radio" name="frequency" [value]="f.minutes" [(ngModel)]="form().frequencyMinutes" />
                  {{ f.label }}
                </label>
              }
            </div>
          </div>

          <h2 class="section-title">Extractores</h2>
          <div class="field">
            <label for="extractor">Document extractor<small>JavaScript + cheerio (response.$). Devuelve un array de documentos</small></label>
            <textarea id="extractor" name="extractor" class="code" rows="13" required spellcheck="false" [(ngModel)]="form().extractor"></textarea>
          </div>
          <div class="field">
            <label for="resolver">Page resolver (opcional)<small>Devuelve los links a visitar</small></label>
            <textarea id="resolver" name="resolver" class="code" rows="12" spellcheck="false" [placeholder]="resolverExample" [(ngModel)]="form().resolver"></textarea>
          </div>

          <h2 class="section-title">Acceso por API</h2>
          <div class="field">
            <span class="label">API Key</span>
            @if (id()) {
              <div class="inline">
                <button type="button" class="key mono" title="Copiar" (click)="copy()">{{ apiKey() }}</button>
                <span class="muted small" aria-live="polite">{{ copied() ? '¡Copiado!' : 'Clic para copiar' }}</span>
                <button type="button" class="btn ghost sm" (click)="regenerate()">Regenerar</button>
              </div>
            } @else {
              <span class="muted small">Se genera automáticamente al crear el sitio.</span>
            }
          </div>

          @if (error()) {
            <div class="alert" role="alert">{{ error() }}</div>
          }
          <div class="actions">
            <button class="btn" [disabled]="saving()">{{ id() ? 'Guardar cambios' : 'Crear sitio' }}</button>
            <a class="btn ghost" [routerLink]="id() ? ['/sitios', id()] : ['/sitios']">Cancelar</a>
            @if (id()) {
              <button type="button" class="btn danger push" (click)="remove()">Eliminar sitio</button>
            }
          </div>
        </form>
      }
    </div>
  `,
})
export class SiteForm {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly id = input<string>(); // sin id = alta
  protected readonly site = httpResource<Site>(() => (this.id() ? `/api/sites/${this.id()}` : undefined));
  private readonly loaded = () => (this.site.hasValue() ? this.site.value() : undefined);

  protected readonly form = linkedSignal(() => {
    const s = this.loaded();
    return {
      name: s?.name ?? '',
      url: s?.url ?? '',
      depth: s?.depth ?? 2,
      frequencyMinutes: s?.frequencyMinutes ?? 1440,
      extractor: s?.extractor ?? DEFAULT_EXTRACTOR,
      resolver: s?.resolver ?? '',
    };
  });
  // aparte del form para que regenerar la key no pise cambios sin guardar
  protected readonly apiKey = linkedSignal(() => this.loaded()?.apiKey ?? '');

  protected readonly frequencies = FREQUENCIES;
  protected readonly resolverExample = RESOLVER_EXAMPLE;
  protected readonly error = signal('');
  protected readonly saving = signal(false);
  protected readonly copied = signal(false);

  protected save() {
    this.saving.set(true);
    this.error.set('');
    const request = this.id()
      ? this.http.put<Site>(`/api/sites/${this.id()}`, this.form())
      : this.http.post<Site>('/api/sites', this.form());
    request.subscribe({
      next: (site) => this.router.navigate(['/sitios', site._id]),
      error: (error) => this.fail(error),
    });
  }

  protected async copy() {
    await navigator.clipboard.writeText(this.apiKey());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1500);
  }

  protected regenerate() {
    if (!confirm('La API key actual deja de funcionar. ¿Generar una nueva?')) return;
    this.http.post<Site>(`/api/sites/${this.id()}/api-key`, {}).subscribe({
      next: (site) => this.apiKey.set(site.apiKey),
      error: (error) => this.fail(error),
    });
  }

  protected remove() {
    if (!confirm('¿Eliminar el sitio con todas sus corridas y documentos?')) return;
    this.http.delete(`/api/sites/${this.id()}`).subscribe({
      next: () => this.router.navigate(['/sitios']),
      error: (error) => this.fail(error),
    });
  }

  private fail(error: unknown) {
    this.saving.set(false);
    this.error.set(errorMessage(error));
  }
}
