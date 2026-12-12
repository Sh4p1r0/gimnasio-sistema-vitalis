import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/toast.service';

import { Icono } from './shared/icono';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Icono],
  template: `
    <router-outlet />
    <div class="toasts" aria-live="polite">
      @for (t of toast.toasts(); track t.id) { <div class="toast" [class.toast-error]="t.tipo === 'error'"><app-icono [nombre]="t.tipo === 'error' ? 'circle-alert' : 'circle-check'" [tamano]="20" /><span>{{ t.texto }}</span></div> }
    </div>`,
})
export class App {
  toast = inject(ToastService);
}
