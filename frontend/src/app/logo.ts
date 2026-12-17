import { Component } from '@angular/core';

/** Lupa con árbol: la lupa usa el color del texto y el árbol, el azul (.logo-tree). */
@Component({
  selector: 'app-logo',
  template: `
    <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
      <circle cx="13.5" cy="13.5" r="9.5" fill="none" stroke="currentColor" stroke-width="2.6" />
      <path d="M20.6 20.6 L28 28" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" />
      <g class="logo-tree">
        <path d="M13.5 9.6 L10 16.4 M13.5 9.6 L17 16.4" fill="none" stroke="currentColor" stroke-width="1.8" />
        <circle cx="13.5" cy="9.6" r="2.4" /><circle cx="10" cy="16.4" r="2.4" /><circle cx="17" cy="16.4" r="2.4" />
      </g>
    </svg>
  `,
  host: { style: 'display: inline-flex' },
})
export class Logo {}
