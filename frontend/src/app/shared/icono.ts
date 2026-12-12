import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ICONOS } from './iconos';

// Muestra un icono vectorial por su nombre. Hereda el color del texto (currentColor).
@Component({
  selector: 'app-icono',
  template: `<svg xmlns="http://www.w3.org/2000/svg" [attr.width]="tamano()" [attr.height]="tamano()" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" [attr.stroke-width]="grosor()" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" [innerHTML]="markup()"></svg>`,
  styles: `:host { display: inline-flex; flex: none; line-height: 0; }`,
})
export class Icono {
  private san = inject(DomSanitizer);
  nombre = input.required<string>();
  tamano = input(20);
  grosor = input(2);
  // El contenido proviene de una lista fija del propio proyecto, por eso es seguro marcarlo como confiable
  markup = computed(() => this.san.bypassSecurityTrustHtml(ICONOS[this.nombre()] ?? ''));
}
