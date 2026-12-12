import { Avatar } from '../shared/avatar';
import { Icono } from '../shared/icono';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Socio } from '../core/models';
import { Modal } from '../shared/modal';
import { FechaPipe } from '../shared/pipes';

@Component({
  selector: 'app-socios',
  imports: [FormsModule, RouterLink, Modal, FechaPipe, Icono, Avatar],
  template: `
    <header class="pagina-cab">
      <h1>Socios</h1>
      @if (puedeEditar) { <button class="btn btn-primary" type="button" (click)="nuevo()"><app-icono nombre="user-plus" [tamano]="18" />Nuevo socio</button> }
    </header>

    <div class="card">
      <div class="filtros">
        <span class="campo buscar"><app-icono nombre="search" [tamano]="18" /><input name="q" [(ngModel)]="q" (ngModelChange)="buscar()" placeholder="Buscar por DNI, nombre o código" /></span>
        <select name="estado" [(ngModel)]="estado" (ngModelChange)="cargar()">
          <option value="">Todos</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option>
        </select>
        <span class="muted">{{ socios().length }} socio(s)</span>
      </div>
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Código</th><th>DNI</th><th>Socio</th><th>Teléfono</th><th>Membresía</th><th></th></tr></thead>
          <tbody>
            @for (s of socios(); track s.id) {
              <tr>
                <td>{{ s.codigo }}</td><td>{{ s.dni }}</td>
                <td><div class="persona"><app-avatar [nombre]="s.nombres + ' ' + s.apellidos" [tamano]="34" /><span>{{ s.apellidos }}, {{ s.nombres }}<small>{{ s.email || 'Sin correo' }}</small></span></div></td><td>{{ s.telefono || '—' }}</td>
                <td>
                  @if (s.estado === 'inactivo') { <span class="badge gris">Inactivo</span> }
                  @else if (s.membresia_vigente) { <span class="badge verde">Vigente hasta {{ s.vigente_hasta | fecha }}</span> }
                  @else { <span class="badge rojo">Sin membresía vigente</span> }
                </td>
                <td><a class="link" [routerLink]="['/socios', s.id]">Ver detalle</a></td>
              </tr>
            } @empty { <tr><td colspan="6" class="vacio"><app-icono nombre="search" [tamano]="30" />No se encontraron socios.</td></tr> }
          </tbody>
        </table>
      </div>
    </div>

    @if (modal()) {
      <app-modal titulo="Nuevo socio" (cerrar)="modal.set(false)">
        <div class="form-grid">
          <label>DNI *<input name="dni" [(ngModel)]="f.dni" maxlength="8" inputmode="numeric" /></label>
          <label>Teléfono<input name="telefono" [(ngModel)]="f.telefono" maxlength="9" inputmode="numeric" /></label>
          <label>Nombres *<input name="nombres" [(ngModel)]="f.nombres" /></label>
          <label>Apellidos *<input name="apellidos" [(ngModel)]="f.apellidos" /></label>
          <label>Correo electrónico<input name="email" type="email" [(ngModel)]="f.email" /></label>
          <label>Fecha de nacimiento<input name="fn" type="date" [(ngModel)]="f.fecha_nacimiento" /></label>
        </div>
        <div class="acciones">
          <button class="btn" type="button" (click)="modal.set(false)">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="guardar()"><app-icono nombre="check" [tamano]="18" />Guardar</button>
        </div>
      </app-modal>
    }`,
})
export class Socios implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  puedeEditar = inject(AuthService).tieneRol('admin', 'recepcion');
  socios = signal<Socio[]>([]);
  modal = signal(false);
  q = '';
  estado = '';
  f: Partial<Socio> = {};
  private temporizador?: ReturnType<typeof setTimeout>;

  ngOnInit() { this.cargar(); }
  cargar() { this.api.socios(this.q, this.estado).subscribe({ next: (r) => this.socios.set(r), error: (e) => this.toast.error(e) }); }
  buscar() { clearTimeout(this.temporizador); this.temporizador = setTimeout(() => this.cargar(), 250); }
  nuevo() { this.f = {}; this.modal.set(true); }
  guardar() {
    this.api.crearSocio(this.f).subscribe({
      next: (s) => { this.toast.ok(`Socio registrado: ${s.codigo}`); this.modal.set(false); this.cargar(); },
      error: (e) => this.toast.error(e),
    });
  }
}
