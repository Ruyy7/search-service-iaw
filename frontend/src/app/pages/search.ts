import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorMessage, Site } from '../api';

type Result = Record<string, unknown> & { url: string };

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

@Component({
  imports: [FormsModule],
  template: `
    <header class="page-header"><h1>Búsqueda</h1></header>

    <div class="scroll padded">
      <div class="search">
        <label class="overline" for="site">Sitio</label>
        <select id="site" class="input" [ngModel]="siteId()" (ngModelChange)="pick($event)">
          @for (s of list(); track s._id) {
            <option [value]="s._id">{{ s.name }}</option>
          }
        </select>

        <label class="overline" for="query">Consulta</label>
        <form class="inline nowrap" (ngSubmit)="search()">
          <input id="query" name="query" class="input grow" placeholder="ej. build output deployment" [ngModel]="query()" (ngModelChange)="query.set($event)" />
          <button class="btn" [disabled]="!query().trim() || !site() || loading()">{{ loading() ? 'Buscando…' : 'Buscar' }}</button>
        </form>

        <span class="overline">Request HTTP</span>
        <pre class="code">{{ request() }}</pre>

        @if (error()) {
          <div class="alert" role="alert">{{ error() }}</div>
        }
        @if (results(); as found) {
          <div class="title-row">
            <span class="overline">Resultados</span>
            <span class="mono muted small">{{ found.length }} {{ found.length === 1 ? 'resultado' : 'resultados' }}</span>
          </div>
          @for (result of found; track $index) {
            <article class="result">
              <span class="mono muted small">{{ $index + 1 }}</span>
              <div>
                <h3>@for (p of parts(result['name'] || result['title'] || result.url); track $index) {@if (p.hit) {<mark>{{ p.text }}</mark>} @else {<span>{{ p.text }}</span>}}</h3>
                <a class="mono small" [href]="result.url" target="_blank" rel="noreferrer">{{ result.url }}</a>
                <p>@for (p of parts(result['description']); track $index) {@if (p.hit) {<mark>{{ p.text }}</mark>} @else {<span>{{ p.text }}</span>}}</p>
              </div>
            </article>
          } @empty {
            <div class="empty boxed">
              <strong>Sin resultados para “{{ submitted() }}”</strong>
              <span>Probá con otras palabras o revisá que el sitio tenga una corrida completada.</span>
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
  protected readonly siteId = linkedSignal(() => this.list()[0]?._id ?? '');
  protected readonly site = computed(() => this.list().find((s) => s._id === this.siteId()));

  protected readonly query = signal('');
  protected readonly submitted = signal('');
  protected readonly results = signal<Result[] | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly request = computed(
    () =>
      `GET /search?q=${encodeURIComponent(this.query().trim() || 'palabra1 palabra2').replace(/%20/g, '+')} HTTP/1.1\n` +
      `Host: ${window.location.host}\n` +
      `Authorization: ${this.site()?.apiKey ?? '<API_KEY>'}`,
  );

  protected parts(text: unknown) {
    return split(text, this.submitted());
  }

  protected pick(id: string) {
    this.siteId.set(id);
    this.results.set(null);
  }

  /** Usa el mismo endpoint público que consumiría una app externa. */
  protected search() {
    const site = this.site();
    const q = this.query().trim();
    if (!site || !q) return;
    this.loading.set(true);
    this.error.set('');
    this.http.get<Result[]>('/search', { params: { q }, headers: { Authorization: site.apiKey } }).subscribe({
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
