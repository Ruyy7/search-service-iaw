import { Component, computed, input } from '@angular/core';
import check from '../../public/icons/check.svg' with { loader: 'text' };
import clock from '../../public/icons/clock.svg' with { loader: 'text' };
import copy from '../../public/icons/copy.svg' with { loader: 'text' };
import edit from '../../public/icons/edit.svg' with { loader: 'text' };
import error from '../../public/icons/error.svg' with { loader: 'text' };
import globe from '../../public/icons/globe.svg' with { loader: 'text' };
import key from '../../public/icons/key.svg' with { loader: 'text' };
import logout from '../../public/icons/logout.svg' with { loader: 'text' };
import moon from '../../public/icons/moon.svg' with { loader: 'text' };
import play from '../../public/icons/play.svg' with { loader: 'text' };
import plus from '../../public/icons/plus.svg' with { loader: 'text' };
import progress from '../../public/icons/progress.svg' with { loader: 'text' };
import refresh from '../../public/icons/refresh.svg' with { loader: 'text' };
import search from '../../public/icons/search.svg' with { loader: 'text' };
import sun from '../../public/icons/sun.svg' with { loader: 'text' };
import trash from '../../public/icons/trash.svg' with { loader: 'text' };

// Van dentro del bundle: si se pidieran al mostrarse, el ícono aparecería tarde.
const ICONS = { check, clock, copy, edit, error, globe, key, logout, moon, play, plus, progress, refresh, search, sun, trash };

/** Ícono de Lucide usado como máscara: toma el color del texto. */
@Component({
  selector: 'app-icon',
  template: '',
  host: { 'aria-hidden': 'true', '[style.mask-image]': 'url()' },
})
export class Icon {
  readonly name = input.required<string>();
  protected readonly url = computed(() => `url("data:image/svg+xml,${encodeURIComponent(ICONS[this.name() as keyof typeof ICONS])}")`);
}
