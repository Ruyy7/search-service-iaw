import { httpResource } from '@angular/common/http';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CrawlDoc, docTitle, Site } from '../api';
import { Icon } from '../icon';

@Component({
  imports: [Icon, RouterLink],
  template: `
    @if (doc(); as d) {
      <header class="page-header">
        <div class="crumbs">
          <a routerLink="/sitios">‹ Sitios</a><span>/</span>
          <a [routerLink]="['/sitios', id()]">{{ siteName() }}</a><span>/</span>
          <a [routerLink]="['/sitios', id(), 'corridas', snap()]">Documentos</a><span>/</span>
          <span class="truncate">{{ title(d) }}</span>
        </div>
        <h1>{{ title(d) }}</h1>
      </header>

      <div class="split">
        <section class="scroll padded">
          <h2 class="section-title">Campos extraídos</h2>
          <dl class="kv">
            @for (field of fields(); track field.key) {
              <dt>{{ field.key }}</dt>
              <dd>{{ field.value }}</dd>
            }
          </dl>
          <h2 class="section-title">Crawling</h2>
          <dl class="kv">
            <dt>Página</dt><dd><a class="mono" [href]="d.url" target="_blank" rel="noreferrer">{{ d.url }}</a></dd>
            <dt>Nivel</dt><dd><span class="node mono" [class.home]="!d.depth">{{ d.depth || 'H' }}</span></dd>
            <dt>Enlazada desde</dt><dd class="mono">{{ d.parentUrl ?? '—' }}</dd>
          </dl>
        </section>

        <aside class="panel right">
          <h2 class="section-title">Árbol de crawling</h2>
          @for (other of list(); track other._id) {
            <a class="tree-item" [class.active]="other._id === d._id" [routerLink]="['/sitios', id(), 'corridas', snap(), 'docs', other._id]">
              <span class="node mono" [class.home]="!other.depth">{{ other.depth || 'H' }}</span>
              <span>{{ title(other) }}<small class="mono">{{ other.url }}</small></span>
            </a>
          }
        </aside>
      </div>
    } @else {
      @if (docs.isLoading()) {
        <div class="empty" role="status"><app-icon name="progress" class="spin" /> Cargando…</div>
      } @else {
        <div class="empty">Documento no encontrado.</div>
      }
    }
  `,
})
export class DocDetail {
  readonly id = input.required<string>();
  readonly snap = input.required<string>();
  readonly docId = input.required<string>();

  private readonly site = httpResource<Site>(() => `/api/sites/${this.id()}`);
  protected readonly docs = httpResource<CrawlDoc[]>(() => `/api/sites/${this.id()}/snapshots/${this.snap()}/docs`);

  protected readonly siteName = computed(() => (this.site.hasValue() ? this.site.value()!.name : '…'));
  protected readonly list = computed(() => (this.docs.hasValue() ? this.docs.value()! : []));
  protected readonly doc = computed(() => this.list().find((d) => d._id === this.docId()));
  protected readonly fields = computed(() =>
    Object.entries(this.doc()?.data ?? {}).map(([key, value]) => ({
      key,
      value: value && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '—'),
    })),
  );
  protected readonly title = docTitle;
}
