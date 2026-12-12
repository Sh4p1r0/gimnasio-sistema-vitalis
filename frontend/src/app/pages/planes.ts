import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Plan } from '../core/models';
import { Icono } from '../shared/icono';
import { Modal } from '../shared/modal';
import { SolesPipe } from '../shared/pipes';

@Component({
  selector: 'app-planes',
  imports: [FormsModule, Modal, SolesPipe, Icono],
  template: `
    <header class="pagina-cab">
      <div><h1>Planes de membresía</h1><p class="muted">Precios y duración de cada plan</p></div>
      @if (esAdmin) { <button class="btn btn-primary" type="button" (click)="abrir()"><app-icono nombre="plus" [tamano]="18" />Nuevo plan</button> }
    </header>
    <div class="planes-grid">
      @for (p of planes(); track p.id) {
        <article class="plan" [class.inactivo]="!p.activo">
          <div class="plan-nombre"><span>{{ p.nombre }}</span>
            @if (p.activo) { <span class="badge verde">Activo</span> } @else { <span class="badge gris">Inactivo</span> }
          </div>
          <div class="plan-precio">{{ p.precio | soles }}</div>
          <div class="plan-dias"><app-icono nombre="calendar-clock" [tamano]="16" />{{ p.duracion_dias }} días de acceso</div>
          @if (esAdmin) { <button class="btn btn-sm" type="button" (click)="abrir(p)"><app-icono nombre="pencil" [tamano]="14" />Editar</button> }
        </article>
      }
    </div>

    @if (modal()) {
      <app-modal [titulo]="f.id ? 'Editar plan' : 'Nuevo plan'" (cerrar)="modal.set(false)">
        <div class="form-grid">
          <label>Nombre *<input name="nombre" [(ngModel)]="f.nombre" /></label>
          <label>Duración (días) *<input name="dias" type="number" min="1" [(ngModel)]="f.duracion_dias" /></label>
          <label>Precio (S/) *<input name="precio" type="number" min="0" step="0.01" [(ngModel)]="f.precio" /></label>
          @if (f.id) {
            <label>Estado
              <select name="activo" [(ngModel)]="f.activo"><option [ngValue]="1">Activo</option><option [ngValue]="0">Inactivo</option></select>
            </label>
          }
        </div>
        <div class="acciones">
          <button class="btn" type="button" (click)="modal.set(false)">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="guardar()"><app-icono nombre="check" [tamano]="18" />Guardar</button>
        </div>
      </app-modal>
    }`,
})
export class Planes implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  esAdmin = inject(AuthService).tieneRol('admin');
  planes = signal<Plan[]>([]);
  modal = signal(false);
  f: Partial<Plan> = {};

  ngOnInit() { this.cargar(); }
  cargar() { this.api.planes(true).subscribe({ next: (r) => this.planes.set(r), error: (e) => this.toast.error(e) }); }
  abrir(p?: Plan) { this.f = p ? { ...p } : { activo: 1 }; this.modal.set(true); }
  guardar() {
    const obs = this.f.id ? this.api.editarPlan(this.f.id, this.f) : this.api.crearPlan(this.f);
    obs.subscribe({ next: () => { this.toast.ok('Plan guardado.'); this.modal.set(false); this.cargar(); }, error: (e) => this.toast.error(e) });
  }
}
