import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { frequencyLabel, relative, Site } from '../api';
import { Depth } from '../depth';
import { Favicon } from '../favicon';
import { Icon } from '../icon';

@Component({
  imports: [Icon, RouterLink, Depth, Favicon],
  template: `
    <header class="page-header">
      <div class="title-row">
        <div class="inline-title">
          <h1>Sitios</h1>
          @if (sites.hasValue()) {
            <p>{{ list().length }} {{ list().length === 1 ? 'sitio configurado' : 'sitios configurados' }}</p>
          }
        </div>
        <a class="btn" routerLink="/sitios/nuevo"><app-icon name="plus" /> Nuevo sitio</a>
      </div>
    </header>

    <div class="scroll">
      @if (sites.error()) {
        <div class="empty" role="alert">No se pudieron cargar los sitios.</div>
      } @else if (sites.isLoading()) {
        <div class="empty" role="status"><app-icon name="progress" class="spin" /> Cargando…</div>
      } @else if (!list().length) {
        <div class="empty">
          <strong>Sin sitios aún</strong>
          <span>Agregá un sitio para comenzar a crawlear e indexar su contenido.</span>
          <a class="btn" routerLink="/sitios/nuevo">Nuevo sitio</a>
        </div>
      } @else {
        <table class="data">
          <thead>
            <tr><th>Sitio</th><th>Profundidad</th><th>Frecuencia</th><th>Última corrida</th><th class="right">Docs</th><th></th></tr>
          </thead>
          <tbody>
            @for (site of list(); track site._id) {
              <tr class="clickable" (click)="open(site)">
                <td>
                  <div class="site">
                    <app-favicon [site]="site" />
                    <div>
                      <a class="row-title" [routerLink]="['/sitios', site._id]">{{ site.name }}</a>
                      <div class="mono muted small">{{ site.url }}</div>
                    </div>
                  </div>
                </td>
                <td><app-depth [levels]="site.depth" /> <span class="muted small">{{ site.depth }}</span></td>
                <td>{{ frequencyLabel(site.frequencyMinutes) }}</td>
                <td>{{ relative(site.lastRunAt) }}</td>
                <td class="right mono">{{ site.docCount || '—' }}</td>
                <td class="chevron">›</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
  `,
})
export class SitesList {
  private readonly router = inject(Router);
  protected readonly sites = httpResource<Site[]>(() => '/api/sites');
  protected readonly list = computed(() => (this.sites.hasValue() ? this.sites.value()! : []));
  protected readonly relative = relative;
  protected readonly frequencyLabel = frequencyLabel;

  protected open(site: Site) {
    this.router.navigate(['/sitios', site._id]);
  }
}
