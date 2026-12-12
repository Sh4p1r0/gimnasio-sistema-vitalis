import { Directive, ElementRef, effect, inject, input } from '@angular/core';

// Anima un número desde 0 hasta su valor final. Con formato de soles si se indica.
@Directive({ selector: '[appContador]' })
export class Contador {
  private el = inject(ElementRef<HTMLElement>);
  valor = input.required<number | null | undefined>({ alias: 'appContador' });
  soles = input(false);
  private previo = 0;
  private raf = 0;

  constructor() {
    effect(() => {
      const fin = this.valor();
      const soles = this.soles();
      if (fin === null || fin === undefined) { this.el.nativeElement.textContent = '…'; return; }
      const dibujar = (n: number) => {
        this.el.nativeElement.textContent = soles
          ? 'S/ ' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
          : String(Math.round(n));
      };
      cancelAnimationFrame(this.raf);
      const ini = this.previo;
      this.previo = fin;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || ini === fin) { dibujar(fin); return; }
      const t0 = performance.now();
      const dur = 700;
      const paso = (t: number) => {
        const p = Math.min((t - t0) / dur, 1);
        const e = 1 - Math.pow(1 - p, 3); // desaceleración suave
        dibujar(ini + (fin - ini) * e);
        if (p < 1) this.raf = requestAnimationFrame(paso);
      };
      this.raf = requestAnimationFrame(paso);
    });
  }
}
