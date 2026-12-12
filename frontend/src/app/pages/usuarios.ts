import { Avatar } from '../shared/avatar';
import { Icono } from '../shared/icono';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Usuario } from '../core/models';
import { Modal } from '../shared/modal';

@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, Modal, Icono, Avatar],
  template: `
    <header class="pagina-cab"><div><h1>Usuarios y perfiles</h1><p class="muted">Quién puede entrar al sistema y qué puede hacer</p></div><button class="btn btn-primary" type="button" (click)="abrir()"><app-icono nombre="user-plus" [tamano]="18" />Nuevo usuario</button></header>
    <div class="card">
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            @for (u of usuarios(); track u.id) {
              <tr>
                <td><div class="persona"><app-avatar [nombre]="u.nombre" [tamano]="34" />{{ u.nombre }}</div></td><td class="celda-email">{{ u.email }}</td><td><span class="badge" [class.naranja]="u.rol === 'admin'" [class.verde]="u.rol === 'recepcion'" [class.gris]="u.rol === 'entrenador'">{{ etiqueta(u.rol) }}</span></td>
                <td>@if (u.activo) { <span class="badge verde">Activo</span> } @else { <span class="badge gris">Inactivo</span> }</td>
                <td><button class="btn btn-sm" type="button" (click)="abrir(u)"><app-icono nombre="pencil" [tamano]="14" />Editar</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (modal()) {
      <app-modal [titulo]="f.id ? 'Editar usuario' : 'Nuevo usuario'" (cerrar)="modal.set(false)">
        <div class="form-grid">
          <label>Nombre *<input name="nombre" [(ngModel)]="f.nombre" /></label>
          <label>Correo *<input name="email" type="email" [(ngModel)]="f.email" [disabled]="!!f.id" /></label>
          <label>Rol *
            <select name="rol" [(ngModel)]="f.rol">
              <option value="admin">Administrador</option><option value="recepcion">Recepción</option><option value="entrenador">Entrenador</option>
            </select>
          </label>
          <label>{{ f.id ? 'Nueva contraseña (opcional)' : 'Contraseña *' }}<input name="password" type="password" [(ngModel)]="f.password" autocomplete="new-password" /></label>
          @if (f.id) {
            <label>Estado
              <select name="activo" [(ngModel)]="f.activo"><option [ngValue]="1">Activo</option><option [ngValue]="0">Inactivo</option></select>
            </label>
          }
        </div>
        <p class="hint">La contraseña debe tener al menos 8 caracteres.</p>
        <div class="acciones">
          <button class="btn" type="button" (click)="modal.set(false)">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="guardar()"><app-icono nombre="check" [tamano]="18" />Guardar</button>
        </div>
      </app-modal>
    }`,
})
export class Usuarios implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private yo = inject(AuthService).usuario;
  usuarios = signal<Usuario[]>([]);
  modal = signal(false);
  f: { id?: number; nombre?: string; email?: string; rol?: string; password?: string; activo?: number } = {};

  ngOnInit() { this.cargar(); }
  cargar() { this.api.usuarios().subscribe({ next: (r) => this.usuarios.set(r), error: (e) => this.toast.error(e) }); }
  etiqueta(r: string) { return ({ admin: 'Administrador', recepcion: 'Recepción', entrenador: 'Entrenador' } as Record<string, string>)[r] ?? r; }
  abrir(u?: Usuario) { this.f = u ? { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, activo: u.activo } : { rol: 'recepcion' }; this.modal.set(true); }
  guardar() {
    const datos: Record<string, unknown> = { nombre: this.f.nombre, rol: this.f.rol };
    if (this.f.password) datos['password'] = this.f.password;
    const obs = this.f.id
      ? this.api.editarUsuario(this.f.id, { ...datos, activo: this.f.activo === 1 })
      : this.api.crearUsuario({ ...datos, email: this.f.email });
    obs.subscribe({ next: () => { this.toast.ok('Usuario guardado.'); this.modal.set(false); this.cargar(); }, error: (e) => this.toast.error(e) });
  }
}
