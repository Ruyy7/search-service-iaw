import { ChangeDetectorRef, Component, computed, inject, signal } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-theme-toggle',
  imports: [Icon],
  template: `
    <button type="button" class="icon-btn" (click)="toggleTheme($event)" [title]="themeLabel()" [attr.aria-label]="themeLabel()">
      <app-icon [name]="dark() ? 'sun' : 'moon'" />
    </button>
  `,
  host: { style: 'display: inline-flex' },
})
export class ThemeToggle {
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly dark = signal(document.documentElement.dataset['theme'] === 'dark');
  protected readonly themeLabel = computed(() => (this.dark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'));

  protected toggleTheme(event: MouseEvent) {
    const root = document.documentElement;
    const apply = () => {
      this.dark.update((dark) => !dark);
      const theme = this.dark() ? 'dark' : 'light';
      root.dataset['theme'] = theme;
      localStorage.setItem('theme', theme);
      this.cdr.detectChanges(); // el ícono nuevo tiene que estar en la foto de después
    };
    // Sin transiciones de color durante el cambio: si no, botones y menú llegan más tarde que el resto.
    root.classList.add('theme-changing');
    const done = () => root.classList.remove('theme-changing', 'theme-switch');
    if (!('startViewTransition' in document)) {
      apply();
      requestAnimationFrame(() => requestAnimationFrame(done));
      return;
    }

    // El tema nuevo se abre en círculo desde el botón; con "reducir movimiento", fundido simple.
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { left, top, width, height } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    if (!reduce) root.classList.add('theme-switch');
    const transition = document.startViewTransition(apply);
    if (!reduce) {
      transition.ready.then(() =>
        root.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 400, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', pseudoElement: '::view-transition-new(root)' },
        ),
      );
    }
    transition.finished.finally(done);
  }
}
