import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { Clase, ReservaClase } from '../core/models';
import { Icono } from '../shared/icono';
import { Modal } from '../shared/modal';

@Component({
  selector: 'app-portal-socio',
  imports: [FormsModule, RouterLink, Icono, Modal],
  template: `
    <div class="portal-socio">
      <header class="portal-topbar">
        <a class="portal-marca" routerLink="/portal-clases" aria-label="Vitalis Fitness, inicio del portal">
          <span class="portal-logo"><app-icono nombre="dumbbell" [tamano]="22" /></span>
          <span><strong>VITALIS FITNESS</strong><small>Portal del socio · Reserva de clases</small></span>
        </a>
        <a class="portal-regresar" routerLink="/login"><app-icono nombre="arrow-left" [tamano]="16" /> Sistema principal</a>
      </header>

      <main class="portal-contenido">
        <section class="portal-hero">
          <span class="portal-eyebrow">CLASES GRUPALES</span>
          <h1>Reserva tu próxima clase</h1>
          <p>Revisa los horarios, consulta los cupos y reserva con los datos de tu carné.</p>
        </section>

        <section class="card clases-filtros portal-filtros">
          <div><strong>Horario disponible</strong><p class="muted">Elige el inicio del periodo de siete días.</p></div>
          <label>Desde <input type="date" name="desde" [(ngModel)]="desde" (ngModelChange)="cargar()" /></label>
          <span class="clases-rango">{{ fechaLabel(desde) }} — {{ fechaLabel(hasta) }}</span>
          <button class="btn btn-sm" type="button" (click)="cargar()"><app-icono nombre="refresh-cw" [tamano]="15" />Actualizar</button>
        </section>

        <section class="clases-lista portal-clases-lista" aria-live="polite">
          @if (cargando()) {
            <div class="card clases-vacio"><app-icono nombre="calendar-clock" [tamano]="28" /><strong>Cargando horarios…</strong></div>
          } @else {
            @for (c of clases(); track c.id) {
              <article class="clase-card" [class.clase-llena]="c.llena">
                <div class="clase-hora"><strong>{{ c.hora }}</strong><small>{{ c.duracion_min }} min</small></div>
                <div class="clase-info">
                  <div class="clase-titulo-linea"><h3>{{ c.nombre }}</h3>
                    @if (yaComenzo(c)) { <span class="badge gris">Finalizada</span> }
                    @else if (c.llena) { <span class="badge rojo">Clase llena</span> }
                    @else { <span class="badge verde">{{ c.cupos_disponibles }} lugares libres</span> }
                  </div>
                  <p>{{ fechaLabel(c.fecha) }} · {{ c.sala }} · {{ c.instructor || 'Instructor por asignar' }}</p>
                  <div class="clase-progreso"><span [style.width.%]="porcentaje(c)"></span></div>
                  <small class="muted">{{ c.reservados }} de {{ c.cupo }} lugares reservados</small>
                </div>
                <div class="clase-acciones">
                  @if (!c.llena && !yaComenzo(c)) {
                    <button class="btn btn-primary btn-sm" type="button" (click)="abrirReserva(c)">Reservar</button>
                  }
                </div>
              </article>
            } @empty {
              <div class="card clases-vacio"><app-icono nombre="calendar-clock" [tamano]="32" /><strong>No hay clases programadas en este periodo.</strong><span>Prueba otra semana más adelante.</span></div>
            }
          }
        </section>

        <section class="card mis-reservas-card portal-mis-reservas">
          <div class="mis-reservas-cab"><div><h2>Mis reservas</h2><p class="muted">Ingresa tu DNI y el código que aparece en tu carné para consultar o cancelar una reserva.</p></div><app-icono nombre="id-card" [tamano]="28" /></div>
          <div class="mis-reservas-form">
            <label>DNI<input name="dniConsulta" [(ngModel)]="dniConsulta" maxlength="8" inputmode="numeric" placeholder="8 dígitos" /></label>
            <label>Código de carné<input name="codigoConsulta" [(ngModel)]="codigoConsulta" placeholder="Ej. SOC-000001" /></label>
            <button class="btn btn-primary" type="button" (click)="consultarMisReservas()" [disabled]="consultando()"><app-icono nombre="search" [tamano]="16" />{{ consultando() ? 'Consultando…' : 'Consultar' }}</button>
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
          }
          <p class="clases-ayuda">Para liberar tu lugar a tiempo, cancela como mínimo dos horas antes del inicio de la clase. Debes tener una membresía vigente y pagada para reservar.</p>
        </section>
      </main>
    </div>

    @if (modalReserva() && claseSeleccionada()) {
      <app-modal [titulo]="'Reservar: ' + claseSeleccionada()!.nombre" (cerrar)="modalReserva.set(false)">
        <p class="muted">{{ fechaLabel(claseSeleccionada()!.fecha) }} · {{ claseSeleccionada()!.hora }} · {{ claseSeleccionada()!.sala }}</p>
        <div class="form-grid">
          <label>DNI del socio *<input name="dniReserva" [(ngModel)]="formReserva.dni" maxlength="8" inputmode="numeric" placeholder="8 dígitos" /></label>
          <label>Código del carné *<input name="codigoReserva" [(ngModel)]="formReserva.codigo" placeholder="Código de tu carné" /></label>
        </div>
        <p class="clases-ayuda">El sistema validará que tu membresía esté vigente y pagada en la fecha de la clase.</p>
        <div class="acciones"><button class="btn" type="button" (click)="modalReserva.set(false)">Volver</button><button class="btn btn-primary" type="button" (click)="reservar()" [disabled]="reservando()"><app-icono nombre="check" [tamano]="17" />{{ reservando() ? 'Confirmando…' : 'Confirmar reserva' }}</button></div>
      </app-modal>
    }
  `,
})
export class PortalSocio implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  clases = signal<Clase[]>([]);
  misReservas = signal<ReservaClase[]>([]);
  cargando = signal(false);
  consultando = signal(false);
  reservando = signal(false);
  modalReserva = signal(false);
  consultoReservas = signal(false);
  claseSeleccionada = signal<Clase | null>(null);
  desde = this.hoy();
  hasta = this.sumarDias(this.desde, 6);
  dniConsulta = '';
  codigoConsulta = '';
  formReserva = { dni: '', codigo: '' };

  ngOnInit() { this.cargar(); }

  cargar() {
    if (!this.desde) return;
    this.hasta = this.sumarDias(this.desde, 6);
    this.cargando.set(true);
    this.api.portalClases({ desde: this.desde, hasta: this.hasta }).subscribe({
      next: (r) => { this.clases.set(r); this.cargando.set(false); },
      error: (e) => { this.clases.set([]); this.cargando.set(false); this.toast.error(e); },
    });
  }

  abrirReserva(c: Clase) {
    this.claseSeleccionada.set(c);
    this.formReserva = { dni: this.dniConsulta, codigo: this.codigoConsulta };
    this.modalReserva.set(true);
  }

  reservar() {
    const c = this.claseSeleccionada();
    if (!c || this.reservando()) return;
    const dni = this.formReserva.dni.trim();
    const codigo = this.formReserva.codigo.trim();
    if (!/^\d{8}$/.test(dni) || !codigo) { this.toast.error('Ingresa un DNI de 8 dígitos y el código de tu carné.'); return; }
    this.reservando.set(true);
    this.api.portalReservarClase(c.id, { dni, codigo }).subscribe({
      next: (r) => {
        this.toast.ok(r.mensaje);
        this.dniConsulta = dni;
        this.codigoConsulta = codigo;
        this.modalReserva.set(false);
        this.reservando.set(false);
        this.cargar();
        this.consultarMisReservas();
      },
      error: (e) => { this.reservando.set(false); this.toast.error(e); },
    });
  }

  consultarMisReservas() {
    const dni = this.dniConsulta.trim();
    const codigo = this.codigoConsulta.trim();
    if (!/^\d{8}$/.test(dni) || !codigo) { this.toast.error('Ingresa un DNI válido y el código de tu carné.'); return; }
    if (this.consultando()) return;
    this.consultando.set(true);
    this.api.portalMisReservas(dni, codigo).subscribe({
      next: (r) => { this.misReservas.set(r); this.consultoReservas.set(true); this.consultando.set(false); },
      error: (e) => { this.misReservas.set([]); this.consultoReservas.set(false); this.consultando.set(false); this.toast.error(e); },
    });
  }

  cancelar(r: ReservaClase) {
    if (!r.clase_id || !window.confirm('¿Deseas cancelar esta reserva?')) return;
    this.api.portalCancelarReserva(r.clase_id, { dni: this.dniConsulta, codigo: this.codigoConsulta }).subscribe({
      next: (v) => { this.toast.ok(v.mensaje); this.consultarMisReservas(); this.cargar(); },
      error: (e) => this.toast.error(e),
    });
  }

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
}
