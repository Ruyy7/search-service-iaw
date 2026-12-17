import { Component, computed, input, linkedSignal } from '@angular/core';
import { Site } from './api';
import { Icon } from './icon';

/** Favicon del sitio; si no carga, un globo. */
@Component({
  selector: 'app-favicon',
  imports: [Icon],
  template: `
    @if (failed()) {
      <app-icon name="globe" class="favicon muted" />
    } @else {
      <img class="favicon" alt="" referrerpolicy="no-referrer" [src]="src()" (error)="failed.set(true)" />
    }
  `,
  host: { style: 'display: contents' },
})
export class Favicon {
  readonly site = input.required<Site>();
  protected readonly src = computed(() => this.site().favicon ?? new URL('/favicon.ico', this.site().url).href);
  protected readonly failed = linkedSignal({ source: this.src, computation: () => false });
}
