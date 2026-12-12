import { Injectable, signal } from '@angular/core';

export type Tema = 'claro' | 'oscuro';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly tema = signal<Tema>(this.inicial());

  constructor() { this.aplicar(this.tema()); }

  private inicial(): Tema {
    const guardado = localStorage.getItem('tema');
    if (guardado === 'claro' || guardado === 'oscuro') return guardado;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
  }

  private aplicar(t: Tema) {
    document.documentElement.setAttribute('data-tema', t);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'oscuro' ? '#0f141b' : '#f4f5f7');
  }

  alternar() {
    const siguiente: Tema = this.tema() === 'oscuro' ? 'claro' : 'oscuro';
    const cambiar = () => { this.tema.set(siguiente); this.aplicar(siguiente); localStorage.setItem('tema', siguiente); };
    // Transición suave del navegador cuando está disponible; si no, se usan las transiciones de CSS
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (doc.startViewTransition && !reducir) doc.startViewTransition(cambiar); else cambiar();
  }
}
