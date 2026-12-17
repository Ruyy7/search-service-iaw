import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CrawlDoc, docTitle, Site, Snapshot } from '../api';
import { Icon } from '../icon';

@Component({
  imports: [Icon, DatePipe, RouterLink],
  template: `
    <header class="page-header">
      <div class="crumbs">
        <a routerLink="/sitios">‹ Sitios</a><span>/</span>
        <a [routerLink]="['/sitios', id()]">{{ siteName() }}</a><span>/</span>
        <span class="mono">{{ run()?.startedAt | date: 'yyyy-MM-dd HH:mm' }}</span>
      </div>
      <h1>Snapshot — {{ run()?.startedAt | date: 'yyyy-MM-dd HH:mm' }}</h1>
      <p>{{ list().length }} documentos extraídos</p>
    </header>

    <div class="scroll">
      @if (docs.error()) {
        <div class="empty" role="alert">No se pudieron cargar los documentos.</div>
      } @else if (docs.isLoading()) {
        <div class="empty" role="status"><app-icon name="progress" class="spin" /> Cargando…</div>
      } @else if (!list().length) {
        <div class="empty">
          <strong>Sin documentos en este snapshot</strong>
          <span>El extractor no devolvió resultados.</span>
        </div>
      } @else {
        <table class="data">
          <thead><tr><th>Nodo</th><th>Título</th><th>URL</th><th>Descripción</th><th></th></tr></thead>
          <tbody>
            @for (doc of list(); track doc._id) {
              <tr class="clickable" (click)="open(doc)">
                <td><span class="node mono" [class.home]="!doc.depth">{{ doc.depth || 'H' }}</span></td>
                <td class="ellipsis"><a class="row-title" [routerLink]="['docs', doc._id]">{{ title(doc) }}</a></td>
                <td class="ellipsis mono muted small">{{ doc.url }}</td>
                <td><div class="clamp">{{ doc.data['description'] }}</div></td>
                <td class="chevron">›</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </div>
  `,
})
export class SnapshotDocs {
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly snap = input.required<string>();

  private readonly site = httpResource<Site>(() => `/api/sites/${this.id()}`);
  private readonly snapshots = httpResource<Snapshot[]>(() => `/api/sites/${this.id()}/snapshots`);
  protected readonly docs = httpResource<CrawlDoc[]>(() => `/api/sites/${this.id()}/snapshots/${this.snap()}/docs`);

  protected readonly siteName = computed(() => (this.site.hasValue() ? this.site.value()!.name : '…'));
  protected readonly run = computed(() =>
    this.snapshots.hasValue() ? this.snapshots.value()!.find((s) => s._id === this.snap()) : undefined,
  );
  protected readonly list = computed(() => (this.docs.hasValue() ? this.docs.value()! : []));
  protected readonly title = docTitle;

  protected open(doc: CrawlDoc) {
    this.router.navigate(['/sitios', this.id(), 'corridas', this.snap(), 'docs', doc._id]);
  }
}
