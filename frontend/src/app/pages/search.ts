import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorMessage, Site } from '../api';

type Result = Record<string, unknown> & { url: string; site: { _id: string; name: string } };

/** Parte el texto marcando las palabras buscadas (sin innerHTML). */
function split(text: unknown, query: string) {
  const terms = query
    .split(/\s+/)
    .map((t) => t.replace(/^-.*|"/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .filter(Boolean);
  const value = String(text ?? '').slice(0, 400);
  if (!terms.length) return [{ text: value, hit: false }];
  return value.split(new RegExp(`(${terms.join('|')})`, 'gi')).map((part, i) => ({ text: part, hit: i % 2 === 1 }));
}
import { Icon } from '../icon';

@Component({
  imports: [Icon, FormsModule],
  template: `
    <header class="page-header"><h1>Búsqueda</h1></header>

    <div class="scroll padded">
      <div class="search">
        <span class="overline">API key</span>
        <div class="key-box">
          @if (fresh()) {
            <div class="inline">
              <code class="key mono">{{ fresh() }}</code>
              <button type="button" class="btn ghost sm" (click)="copy()"><app-icon name="copy" /> Copiar</button>
              <span class="muted small" aria-live="polite">@if (copied(); as m) {<span class="flash">{{ m }}</span>}</span>
            </div>
            <p class="small"><strong>Guardala ahora:</strong> por seguridad no se vuelve a mostrar completa.</p>
          } @else if (keyInfo.isLoading()) {
            <span class="muted small" role="status"><app-icon name="progress" class="spin" /> Cargando…</span>
          } @else if (last4()) {
            <div class="inline">
              <span class="key mono"><span aria-hidden="true">••••••••</span>{{ last4() }}</span>
              <button type="button" class="btn ghost sm" (click)="generate()"><app-icon name="refresh" /> Generar otra</button>
            </div>
            <p class="muted small">Por seguridad solo se muestran los últimos 4 caracteres. Si la perdiste, generá otra.</p>
          } @else if (!keyInfo.error()) {
            <div class="inline">
              <button type="button" class="btn sm" (click)="generate()"><app-icon name="key" /> Generar API key</button>
              <span class="muted small">Todavía no tenés una.</span>
            </div>
          }
          @if (keyError() || keyInfo.error()) {
            <div class="alert" role="alert">{{ keyError() || 'No se pudo cargar la API key.' }}</div>
          }
          <p class="muted small">Sirve para buscar en todos tus sitios desde otras apps: <span class="mono">GET /search?q=palabra1+palabra2</span> con el header <span class="mono">Authorization: &lt;API key&gt;</span>.</p>
        </div>

        <label class="overline" for="site">Sitio</label>
        <select id="site" class="input" [ngModel]="siteId()" (ngModelChange)="pick($event)">
          <option value="">Todos los sitios</option>
          @for (s of list(); track s._id) {
            <option [value]="s._id">{{ s.name }}</option>
          }
        </select>

        <label class="overline" for="query">Consulta</label>
        <form class="inline nowrap" (ngSubmit)="search()">
          <input id="query" name="query" class="input grow" placeholder="ej. build output deployment" [ngModel]="query()" (ngModelChange)="query.set($event)" />
          <button class="btn" [disabled]="!query().trim() || loading()"><app-icon [name]="loading() ? 'progress' : 'search'" [class.spin]="loading()" /> {{ loading() ? 'Buscando…' : 'Buscar' }}</button>
        </form>

        @if (error()) {
          <div class="alert" role="alert">{{ error() }}</div>
        }
        @if (results(); as found) {
          <div class="title-row">
            <span class="overline">Resultados</span>
            <span class="mono muted small">{{ found.length }} {{ found.length === 1 ? 'resultado' : 'resultados' }}</span>
          </div>
          @for (result of found; track result) {
            <article class="result">
              <span class="mono muted small">{{ $index + 1 }}</span>
              <div>
                <h3>@for (p of parts(result['name'] || result['title'] || result.url); track $index) {@if (p.hit) {<mark>{{ p.text }}</mark>} @else {<span>{{ p.text }}</span>}}</h3>
                <span class="muted small">{{ result.site.name }} · </span><a class="mono small" [href]="result.url" target="_blank" rel="noreferrer">{{ result.url }}</a>
                <p>@for (p of parts(result['description']); track $index) {@if (p.hit) {<mark>{{ p.text }}</mark>} @else {<span>{{ p.text }}</span>}}</p>
              </div>
            </article>
          } @empty {
            <div class="empty boxed">
              <strong>Sin resultados para “{{ submitted() }}”</strong>
              <span>Probá con otras palabras o revisá que tus sitios tengan una corrida completada.</span>
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class Search {
  private readonly http = inject(HttpClient);
  private readonly sites = httpResource<Site[]>(() => '/api/sites');
  protected readonly list = computed(() => (this.sites.hasValue() ? this.sites.value()! : []));
  protected readonly siteId = signal(''); // '' = todos

  protected readonly keyInfo = httpResource<{ last4: string | null }>(() => '/api/api-key');
  protected readonly fresh = signal(''); // recién generada: única vez que se ve completa
  protected readonly last4 = computed(() => this.fresh().slice(-4) || (this.keyInfo.hasValue() ? this.keyInfo.value()!.last4 : null));
  protected readonly copied = signal('');
  protected readonly keyError = signal('');

  protected readonly query = signal('');
  protected readonly submitted = signal('');
  protected readonly results = signal<Result[] | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected parts(text: unknown) {
    return split(text, this.submitted());
  }

  protected pick(id: string) {
    this.siteId.set(id);
    this.results.set(null);
  }

  protected generate() {
    if (this.last4() && !confirm(`La API key actual (terminada en ${this.last4()}) deja de funcionar. ¿Generar una nueva?`)) return;
    this.keyError.set('');
    this.http.post<{ key: string }>('/api/api-key', {}).subscribe({
      next: ({ key }) => this.fresh.set(key),
      error: (error) => this.keyError.set(errorMessage(error)),
    });
  }

  protected copy() {
    navigator.clipboard.writeText(this.fresh()).then(
      () => this.copied.set('¡Copiada!'),
      () => this.copied.set('No se pudo copiar: seleccionala y copiala a mano'),
    );
    setTimeout(() => this.copied.set(''), 3000);
  }

  /** Misma búsqueda que /search, pero con el token de Auth0: la key completa no se guarda en ningún lado. */
  protected search() {
    const site = this.siteId();
    const q = this.query().trim();
    if (!q) return;
    this.loading.set(true);
    this.error.set('');
    this.http.get<Result[]>('/api/search', { params: site ? { q, site } : { q } }).subscribe({
      next: (results) => {
        this.submitted.set(q);
        this.results.set(results);
        this.loading.set(false);
      },
      error: (error) => {
        this.results.set(null);
        this.error.set(errorMessage(error));
        this.loading.set(false);
      },
    });
  }
}
