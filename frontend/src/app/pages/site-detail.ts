import { DatePipe } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, frequencyLabel, nextRun, relative, Site, Snapshot, STATUS_LABELS } from '../api';
import { Favicon } from '../favicon';
import { Icon } from '../icon';

@Component({
  imports: [Favicon, Icon, DatePipe, RouterLink],
  template: `
    @if (site.hasValue()) {
      @let s = site.value()!;
      <header class="page-header">
        <div class="crumbs"><a routerLink="/sitios">‹ Sitios</a><span>/</span><span>{{ s.name }}</span></div>
        <div class="title-row">
          <div class="site">
            <app-favicon [site]="s" />
            <div>
              <h1>{{ s.name }}</h1>
              <p class="mono small">{{ s.url }}</p>
            </div>
          </div>
          <div class="inline">
            <span class="muted small" aria-live="polite">@if (message(); as m) {<span class="flash">{{ m }}</span>}</span>
            <a class="btn ghost" [routerLink]="['/sitios', s._id, 'editar']"><app-icon name="edit" /> Editar</a>
            <button type="button" class="btn secondary" (click)="runNow()"><app-icon name="play" /> Ejecutar ahora</button>
          </div>
        </div>
      </header>

      <div class="split">
        <aside class="panel left">
          <h2 class="section-title">Configuración</h2>
          <dl class="kv">
            <dt>URL</dt><dd class="mono">{{ s.url }}</dd>
            <dt>Profundidad</dt><dd>{{ s.depth }} {{ s.depth === 1 ? 'nivel' : 'niveles' }}</dd>
            <dt>Frecuencia</dt><dd>{{ frequencyLabel(s.frequencyMinutes) }}</dd>
            <dt>Última corrida</dt><dd>{{ relative(s.lastRunAt) }}</dd>
            <dt>Documentos</dt><dd class="mono">{{ s.docCount }}</dd>
          </dl>
        </aside>

        <section class="column">
          <div class="toolbar">
            <span><strong>Corridas</strong>&ngsp;<span class="muted">{{ runs().length }} en total</span></span>
            <span class="muted small"><app-icon name="clock" /> {{ nextRun(s.nextRunAt, running()) }}</span>
          </div>
          <div class="scroll">
            @if (!runs().length) {
              <div class="empty">Sin corridas aún. La primera arranca en unos segundos.</div>
            } @else {
              <table class="data">
                <thead><tr><th>Iniciada</th><th>Duración</th><th>Estado</th><th>Documentos</th><th></th></tr></thead>
                <tbody>
                  @for (run of runs(); track run._id) {
                    <tr [class.clickable]="run.status === 'completed'" (click)="open(run)">
                      <td class="mono">
                        @if (run.status === 'completed') {
                          <a [routerLink]="['/sitios', s._id, 'corridas', run._id]">{{ run.startedAt | date: 'yyyy-MM-dd HH:mm' }}</a>
                        } @else {
                          {{ run.startedAt | date: 'yyyy-MM-dd HH:mm' }}
                        }
                      </td>
                      <td class="mono">{{ duration(run) }}</td>
                      <td>
                        <span class="badge {{ run.status }}"><app-icon [name]="statusIcons[run.status]" /> {{ statusLabels[run.status] }}</span>
                        @if (run.error) {
                          <div class="error-text small">{{ run.error }}</div>
                        }
                      </td>
                      <td class="mono">{{ run.docCount || '—' }}</td>
                      <td class="chevron">{{ run.status === 'completed' ? '›' : '' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>
        </section>
      </div>
    } @else if (site.error()) {
      <div class="empty" role="alert">No se pudo cargar el sitio. <a routerLink="/sitios">Volver</a></div>
    } @else {
      <div class="empty" role="status"><app-icon name="progress" class="spin" /> Cargando…</div>
    }
  `,
})
export class SiteDetail {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  protected readonly site = httpResource<Site>(() => `/api/sites/${this.id()}`);
  private readonly snapshots = httpResource<Snapshot[]>(() => `/api/sites/${this.id()}/snapshots`);
  protected readonly runs = computed(() => (this.snapshots.hasValue() ? this.snapshots.value()! : []));
  protected readonly running = computed(() => this.runs().some((run) => run.status === 'running'));
  protected readonly message = signal('');

  protected readonly relative = relative;
  protected readonly nextRun = nextRun;
  protected readonly frequencyLabel = frequencyLabel;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly statusIcons = { running: 'progress', completed: 'check', error: 'error' };

  constructor() {
    // ponytail: polling; SSE/websockets si molesta el tráfico
    const timer = setInterval(() => this.reload(), 5000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private reload() {
    this.site.reload();
    this.snapshots.reload();
  }

  protected runNow() {
    this.http.post(`/api/sites/${this.id()}/run`, {}).subscribe({
      next: () => {
        this.message.set('En cola: arranca en menos de 15 s');
        setTimeout(() => this.message.set(''), 15_000);
      },
      error: (error) => this.message.set(errorMessage(error)),
    });
  }

  protected duration(run: Snapshot) {
    if (!run.finishedAt) return '—';
    const seconds = Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000);
    return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  }

  protected open(run: Snapshot) {
    if (run.status === 'completed') this.router.navigate(['/sitios', this.id(), 'corridas', run._id]);
  }
}
