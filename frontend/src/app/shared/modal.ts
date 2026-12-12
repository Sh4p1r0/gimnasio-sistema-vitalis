import { Component, input, output } from '@angular/core';
import { Icono } from './icono';

@Component({
  selector: 'app-modal',
  imports: [Icono],
  template: `
    <div class="backdrop" (click)="cerrar.emit()">
      <div class="modal" role="dialog" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <h3>{{ titulo() }}</h3>
          <button type="button" class="icon-btn" aria-label="Cerrar" (click)="cerrar.emit()"><app-icono nombre="x" [tamano]="18" /></button>
        </div>
        <ng-content />
      </div>
    </div>`,
})
export class Modal {
  titulo = input.required<string>();
  cerrar = output<void>();
}
