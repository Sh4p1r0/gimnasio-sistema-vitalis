import { Component, computed, input } from '@angular/core';

// Círculo con las iniciales del nombre; el color depende del texto para que cada persona tenga el suyo
@Component({
  selector: 'app-avatar',
  template: `<span class="avatar" [style.--h]="tono()" [style.width.px]="tamano()" [style.height.px]="tamano()" [style.font-size.px]="tamano() * 0.4">{{ iniciales() }}</span>`,
  styles: `
    .avatar { display: inline-grid; place-items: center; border-radius: 50%; font-weight: 700; letter-spacing: .02em;
      background: hsl(var(--h) 70% 50% / .16); color: hsl(var(--h) 65% 42%); }
    :host-context([data-tema='oscuro']) .avatar { color: hsl(var(--h) 80% 72%); background: hsl(var(--h) 70% 55% / .2); }`,
})
export class Avatar {
  nombre = input.required<string>();
  tamano = input(36);
  iniciales = computed(() => this.nombre().trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join(''));
  tono = computed(() => { let h = 0; for (const c of this.nombre()) h = (h * 31 + c.charCodeAt(0)) % 360; return h; });
}
