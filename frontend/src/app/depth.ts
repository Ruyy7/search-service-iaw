import { Component, computed, input } from '@angular/core';

/** Cadena de puntos: un nodo por nivel; el primero es el home. */
@Component({
  selector: 'app-depth',
  template: `<span class="depth" aria-hidden="true">@for (node of nodes(); track node) {<i></i>}</span>`,
})
export class Depth {
  readonly levels = input.required<number>();
  protected readonly nodes = computed(() => Array.from({ length: this.levels() }, (_, i) => i));
}
