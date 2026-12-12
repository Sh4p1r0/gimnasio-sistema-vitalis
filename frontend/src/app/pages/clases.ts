import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Clase, ReservaClase, FilaReservaClase } from '../core/models';
import { Icono } from '../shared/icono';
import { Modal } from '../shared/modal';

@Component({
  selector: 'app-clases',
  imports: [FormsModule, Icono, Modal, RouterLink],
  template: `
    <header class="pagina-cab">
      <div><h1>Clases grupales</h1><p class="muted">Consulta horarios, cupos disponibles y reservas de los socios.</p></div>
      <a class="btn" routerLink="/portal-clases"><app-icono nombre="id-card" [tamano]="17" />Portal del socio</a>
      @if (puedeGestionar) {
        <button class="btn btn-primary" type="button" (click)="abrirClase()"><app-icono nombre="plus" [tamano]="18" />Programar clase</button>
      }
    </header>

    <section class="clases-resumen">
      <article class="clases-kpi"><span class="clases-kpi-icono"><app-icono nombre="calendar-clock" [tamano]="20" /></span><div><strong>{{ clases().length }}</strong><small>Clases programadas</small></div></article>
      <article class="clases-kpi"><span class="clases-kpi-icono"><app-icono nombre="users" [tamano]="20" /></span><div><strong>{{ totalLibres() }}</strong><small>Cupos disponibles</small></div></article>
      <article class="clases-kpi"><span class="clases-kpi-icono"><app-icono nombre="circle-check" [tamano]="20" /></span><div><strong>{{ totalReservas() }}</strong><small>Reservas confirmadas</small></div></article>
    </section>

    <section class="card clases-filtros">
      <div><strong>Horario semanal</strong><p class="muted">Selecciona el inicio de la semana para consultar las clases de los siguientes siete días.</p></div>
      <label>Desde <input type="date" name="desde" [(ngModel)]="desde" (ngModelChange)="cambiarSemana()" /></label>
      <span class="clases-rango">{{ fechaLabel(desde) }} — {{ fechaLabel(hasta) }}</span>
      <button class="btn btn-sm" type="button" (click)="cargar()"><app-icono nombre="refresh-cw" [tamano]="15" />Actualizar</button>
    </section>

    <section class="clases-lista">
      @for (c of clases(); track c.id) {
        <article class="clase-card" [class.clase-llena]="c.llena" [class.clase-inactiva]="!c.activa">
          <div class="clase-hora"><strong>{{ c.hora }}</strong><small>{{ c.duracion_min }} min</small></div>
          <div class="clase-info">
            <div class="clase-titulo-linea"><h3>{{ c.nombre }}</h3>
              @if (!c.activa) { <span class="badge gris">Desactivada</span> }
              @else if (yaComenzo(c)) { <span class="badge gris">Finalizada</span> }
              @else if (c.llena) { <span class="badge rojo">Clase llena</span> }
              @else { <span class="badge verde">{{ c.cupos_disponibles }} lugares libres</span> }
            </div>
            <p>{{ fechaLabel(c.fecha) }} · {{ c.sala }} · {{ c.instructor || 'Instructor por asignar' }}</p>
            <div class="clase-progreso"><span [style.width.%]="porcentaje(c)"></span></div>
            <small class="muted">{{ c.reservados }} de {{ c.cupo }} lugares reservados</small>
          </div>
          <div class="clase-acciones">
            @if (c.activa && !c.llena && !yaComenzo(c)) { <button class="btn btn-primary btn-sm" type="button" (click)="abrirReserva(c)">Reservar</button> }
            @if (puedeGestionar) {
              <button class="btn btn-sm" type="button" (click)="verReservas(c)">Ver lista</button>
              <button class="btn btn-sm" type="button" (click)="abrirClase(c)" aria-label="Editar clase"><app-icono nombre="pencil" [tamano]="15" /></button>
            }
          </div>
        </article>
      } @empty {
        <div class="card clases-vacio"><app-icono nombre="calendar-clock" [tamano]="32" /><strong>No hay clases programadas en este rango.</strong><span>Prueba otra semana o programa una nueva clase.</span></div>
      }
    </section>

    <section class="card mis-reservas-card">
      <div class="mis-reservas-cab"><div><h2>Consultar mis reservas</h2><p class="muted">El socio puede validar sus reservas con el DNI y el código de su carné.</p></div><app-icono nombre="id-card" [tamano]="28" /></div>
      <div class="mis-reservas-form">
        <label>DNI<input name="dniConsulta" [(ngModel)]="dniConsulta" maxlength="8" inputmode="numeric" placeholder="8 dígitos" /></label>
        <label>Código de carné<input name="codigoConsulta" [(ngModel)]="codigoConsulta" placeholder="Ej. SOC-000001" /></label>
        <button class="btn btn-primary" type="button" (click)="consultarMisReservas()"><app-icono nombre="search" [tamano]="16" />Consultar</button>
      </div>
      @if (consultoReservas()) {
        <div class="tabla-scroll">
          <table><thead><tr><th>Clase</th><th>Fecha</th><th>Hora</th><th>Sala</th><th></th></tr></thead>
            <tbody>
              @for (r of misReservas(); track r.reserva_id) {
                <tr><td>{{ r.nombre }}</td><td>{{ fechaLabel(r.fecha) }}</td><td>{{ r.hora }}</td><td>{{ r.sala }}</td><td>@if (r.puede_cancelar) { <button class="btn btn-sm btn-peligro" type="button" (click)="cancelar(r)">Cancelar</button> } @else { <span class="badge gris">Fuera de plazo</span> }</td></tr>
              } @empty { <tr><td colspan="5" class="vacio">No tienes reservas futuras.</td></tr> }
            </tbody>
          </table>
        </div>
        <p class="muted clases-ayuda">Las cancelaciones deben realizarse al menos 2 horas antes del inicio de la clase.</p>
      }
    </section>

    @if (modalClase()) {
      <app-modal [titulo]="formClase.id ? 'Editar clase' : 'Programar nueva clase'" (cerrar)="modalClase.set(false)">
        <div class="form-grid">
          <label>Nombre de la clase *<input name="nombre" [(ngModel)]="formClase.nombre" placeholder="Ej. Spinning" /></label>
          <label>Tipo<input name="tipo" [(ngModel)]="formClase.tipo" placeholder="Ej. Cardio" /></label>
          <label>Fecha *<input name="fecha" type="date" [(ngModel)]="formClase.fecha" /></label>
          <label>Hora *<input name="hora" type="time" [(ngModel)]="formClase.hora" /></label>
          <label>Duración (minutos) *<input name="duracion" type="number" min="15" max="180" step="5" [(ngModel)]="formClase.duracion_min" /></label>
          <label>Sala *<select name="sala" [(ngModel)]="formClase.sala"><option value="Sala 1">Sala 1</option><option value="Sala 2">Sala 2</option></select></label>
          <label>Cupo (máximo 20) *<input name="cupo" type="number" min="1" max="20" [(ngModel)]="formClase.cupo" /></label>
          <label>Instructor<input name="instructor" [(ngModel)]="formClase.instructor" placeholder="Nombre del instructor" /></label>
          @if (formClase.id) { <label>Estado<select name="activa" [(ngModel)]="formClase.activa"><option [ngValue]="1">Activa</option><option [ngValue]="0">Desactivada</option></select></label> }
        </div>
        <p class="clases-ayuda">No se permiten cruces de horario en una misma sala. Cada sala admite hasta 20 personas.</p>
        <div class="acciones"><button class="btn" type="button" (click)="modalClase.set(false)">Cancelar</button><button class="btn btn-primary" type="button" (click)="guardarClase()"><app-icono nombre="check" [tamano]="17" />Guardar clase</button></div>
      </app-modal>
    }

    @if (modalReserva() && claseSeleccionada()) {
      <app-modal [titulo]="'Reservar: ' + claseSeleccionada()!.nombre" (cerrar)="modalReserva.set(false)">
        <p class="muted">{{ fechaLabel(claseSeleccionada()!.fecha) }} · {{ claseSeleccionada()!.hora }} · {{ claseSeleccionada()!.sala }}</p>
        <div class="form-grid">
          <label>DNI del socio *<input name="dniReserva" [(ngModel)]="formReserva.dni" maxlength="8" inputmode="numeric" /></label>
          <label>Código del carné *<input name="codigoReserva" [(ngModel)]="formReserva.codigo" placeholder="SOC-000001" /></label>
        </div>
        <p class="clases-ayuda">Solo se confirma la reserva si el socio tiene una membresía vigente y pagada en la fecha de la clase.</p>
        <div class="acciones"><button class="btn" type="button" (click)="modalReserva.set(false)">Volver</button><button class="btn btn-primary" type="button" (click)="reservar()"><app-icono nombre="check" [tamano]="17" />Confirmar reserva</button></div>
      </app-modal>
    }

    @if (modalLista()) {
      <app-modal [titulo]="'Reservas · ' + claseLista()?.nombre" (cerrar)="modalLista.set(false)">
        @if (listaReservas().length) {
          <div class="tabla-scroll"><table><thead><tr><th>Socio</th><th>DNI</th><th>Código</th></tr></thead><tbody>
            @for (r of listaReservas(); track r.id) { <tr><td>{{ r.apellidos }}, {{ r.nombres }}</td><td>{{ r.dni }}</td><td>{{ r.codigo }}</td></tr> }
          </tbody></table></div>
        } @else { <div class="clases-vacio compacto">Todavía no hay reservas para esta clase.</div> }
      </app-modal>
    }
  `,
})
export class Clases implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  readonly puedeGestionar = this.auth.tieneRol('admin', 'recepcion');
  clases = signal<Clase[]>([]);
  misReservas = signal<ReservaClase[]>([]);
  listaReservas = signal<FilaReservaClase[]>([]);
  modalClase = signal(false);
  modalReserva = signal(false);
  modalLista = signal(false);
  consultoReservas = signal(false);
  claseSeleccionada = signal<Clase | null>(null);
  claseLista = signal<Clase | null>(null);
  desde = this.hoy();
  hasta = this.sumarDias(this.desde, 6);
  dniConsulta = '';
  codigoConsulta = '';
  formReserva = { dni: '', codigo: '' };
  formClase: Partial<Clase> = {};

  ngOnInit() { this.cargar(); }

  cargar() {
    this.hasta = this.sumarDias(this.desde, 6);
    this.api.clases({ desde: this.desde, hasta: this.hasta, todos: this.puedeGestionar }).subscribe({
      next: (r) => this.clases.set(r), error: (e) => this.toast.error(e),
    });
  }
  cambiarSemana() { this.cargar(); }
  totalLibres() { return this.clases().filter((c) => c.activa).reduce((s, c) => s + c.cupos_disponibles, 0); }
  totalReservas() { return this.clases().reduce((s, c) => s + c.reservados, 0); }
  porcentaje(c: Clase) { return c.cupo ? Math.min(100, c.reservados * 100 / c.cupo) : 0; }
  yaComenzo(c: Clase) { return new Date(`${c.fecha}T${c.hora}:00-05:00`).getTime() <= Date.now(); }
  hoy() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  sumarDias(fecha: string, dias: number) {
    const [y, m, d] = fecha.split('-').map(Number);
    const dt = new Date(y, m - 1, d + dias);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }
  fechaLabel(fecha: string) {
    if (!fecha) return '';
    const [y, m, d] = fecha.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: 'short' });
  }

  abrirClase(c?: Clase) {
    this.formClase = c ? { ...c } : {
      nombre: '', tipo: '', fecha: this.desde, hora: '18:30', duracion_min: 45,
      sala: 'Sala 1', cupo: 20, instructor: '', activa: 1,
    };
    this.modalClase.set(true);
  }
  guardarClase() {
    const f = this.formClase;
    if (!f.nombre?.trim() || !f.fecha || !f.hora || !f.sala || !f.cupo || !f.duracion_min) {
      this.toast.error('Completa los campos obligatorios de la clase.'); return;
    }
    const req = f.id ? this.api.editarClase(f.id, f) : this.api.crearClase(f);
    req.subscribe({ next: () => { this.toast.ok('Clase guardada correctamente.'); this.modalClase.set(false); this.cargar(); }, error: (e) => this.toast.error(e) });
  }
  abrirReserva(c: Clase) { this.claseSeleccionada.set(c); this.formReserva = { dni: '', codigo: '' }; this.modalReserva.set(true); }
  reservar() {
    const c = this.claseSeleccionada();
    if (!c) return;
    if (!/^\d{8}$/.test(this.formReserva.dni) || !this.formReserva.codigo.trim()) { this.toast.error('Ingresa el DNI de 8 dígitos y el código de carné.'); return; }
    this.api.reservarClase(c.id, this.formReserva).subscribe({
      next: (r) => { this.toast.ok(r.mensaje); this.modalReserva.set(false); this.cargar(); if (this.dniConsulta && this.codigoConsulta) this.consultarMisReservas(); },
      error: (e) => this.toast.error(e),
    });
  }
  consultarMisReservas() {
    if (!/^\d{8}$/.test(this.dniConsulta) || !this.codigoConsulta.trim()) { this.toast.error('Ingresa un DNI válido y el código del carné.'); return; }
    this.api.misReservas(this.dniConsulta, this.codigoConsulta).subscribe({
      next: (r) => { this.misReservas.set(r); this.consultoReservas.set(true); }, error: (e) => { this.misReservas.set([]); this.consultoReservas.set(false); this.toast.error(e); },
    });
  }
  cancelar(r: ReservaClase) {
    const id = r.clase_id;
    this.api.cancelarReserva(id, { dni: this.dniConsulta, codigo: this.codigoConsulta }).subscribe({
      next: (v) => { this.toast.ok(v.mensaje); this.consultarMisReservas(); this.cargar(); }, error: (e) => this.toast.error(e),
    });
  }
  verReservas(c: Clase) {
    this.claseLista.set(c);
    this.api.reservasClase(c.id).subscribe({ next: (r) => { this.listaReservas.set(r); this.modalLista.set(true); }, error: (e) => this.toast.error(e) });
  }
}
