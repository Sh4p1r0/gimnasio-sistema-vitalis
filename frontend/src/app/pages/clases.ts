import { RouterLink } from '@angular/router';
import { Component, computed, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Clase, ReservaClase, FilaReservaClase } from '../core/models';
import { Icono } from '../shared/icono';
import { Modal } from '../shared/modal';

@Component({
  selector: 'app-clases',
  imports: [FormsModule, Icono, Modal, RouterLink],
  templateUrl: './clases.html',
  styleUrl: './clases.css',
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

  consulta = signal(false);
  cargando = signal(false);
  error = signal(false);
  dia = signal('');
  filtro = signal('proximas');
  private reloj = signal(Date.now());
  private peticion?: Subscription;
  dias = signal(this.semana());
  grupos = computed(() =>
    this.dias()
      .filter((d) => !this.dia() || d.fecha === this.dia())
      .map((d) => ({
        ...d,
        filas: this.clases().filter((c) => c.fecha === d.fecha && this.coincide(c)),
      }))
      .filter((g) => g.filas.length),
  );

  ngOnInit() {
    const timer = setInterval(() => this.reloj.set(Date.now()), 15000);
    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      this.peticion?.unsubscribe();
    });
    this.cargar();
  }
  private destroyRef = inject(DestroyRef);
  semana() {
    return Array.from({ length: 7 }, (_, i) => {
      const fecha = this.sumarDias(this.desde, i);
      const date = new Date(fecha + 'T12:00:00');
      const nombre = date.toLocaleDateString('es-PE', { weekday: 'short' }).replace('.', '');
      const titulo = date.toLocaleDateString('es-PE', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
      return { fecha, nombre, titulo };
    });
  }
  ir(fecha: string) {
    if (!fecha) return;
    this.desde = fecha;
    this.dia.set('');
    this.filtro.set(fecha < this.hoy() ? 'todas' : 'proximas');
    this.cargar();
  }
  cargar() {
    this.peticion?.unsubscribe();
    this.reloj.set(Date.now());
    this.hasta = this.sumarDias(this.desde, 6);
    this.dias.set(this.semana());
    this.cargando.set(true);
    this.error.set(false);
    this.peticion = this.api
      .clases({ desde: this.desde, hasta: this.hasta, todos: this.puedeGestionar })
      .subscribe({
        next: (r) => {
          this.clases.set(r);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set(true);
          this.cargando.set(false);
        },
      });
  }
  coincide(c: Clase) {
    switch (this.filtro()) {
      case 'proximas':
        return !!c.activa && !this.yaComenzo(c);
      case 'libres':
        return this.disponible(c);
      case 'curso':
        return !!c.activa && this.yaComenzo(c) && !this.termino(c);
      case 'pasadas':
        return !!c.activa && this.termino(c);
      case 'inactivas':
        return !c.activa;
      default:
        return true;
    }
  }
  cifra(n: number) {
    return this.cargando() || this.error() ? '—' : n;
  }
  proximas() {
    return this.clases().filter((c) => c.activa && !this.yaComenzo(c)).length;
  }
  disponible(c: Clase) {
    return !!c.activa && !c.llena && !this.yaComenzo(c);
  }
  inicio(c: Clase) {
    return Date.parse(c.fecha + 'T' + c.hora + ':00-05:00');
  }
  termino(c: Clase) {
    return this.inicio(c) + c.duracion_min * 60000 <= this.reloj();
  }
  yaComenzo(c: Clase) {
    return this.inicio(c) <= this.reloj();
  }
  cerrarConsulta() {
    this.consulta.set(false);
    this.consultoReservas.set(false);
    this.misReservas.set([]);
    this.dniConsulta = this.codigoConsulta = '';
  }
  totalLibres() {
    return this.clases()
      .filter((c) => this.disponible(c))
      .reduce((s, c) => s + c.cupos_disponibles, 0);
  }
  totalReservas() {
    return this.clases().reduce((s, c) => s + c.reservados, 0);
  }
  porcentaje(c: Clase) {
    return c.cupo ? Math.min(100, (c.reservados * 100) / c.cupo) : 0;
  }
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
    return new Date(y, m - 1, d).toLocaleDateString('es-PE', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
    });
  }

  abrirClase(c?: Clase) {
    this.formClase = c
      ? { ...c }
      : {
          nombre: '',
          tipo: '',
          fecha: this.dia() || this.desde,
          hora: '18:30',
          duracion_min: 45,
          sala: 'Sala 1',
          cupo: 20,
          instructor: '',
          activa: 1,
        };
    this.modalClase.set(true);
  }
  guardarClase() {
    const f = this.formClase;
    if (!f.nombre?.trim() || !f.fecha || !f.hora || !f.sala || !f.cupo || !f.duracion_min) {
      this.toast.error('Completa los campos obligatorios de la clase.');
      return;
    }
    const req = f.id ? this.api.editarClase(f.id, f) : this.api.crearClase(f);
    req.subscribe({
      next: () => {
        this.toast.ok('Clase guardada correctamente.');
        this.modalClase.set(false);
        if (f.fecha! < this.desde || f.fecha! > this.hasta) this.desde = f.fecha!;
        this.dia.set(f.fecha!);
        this.filtro.set('todas');
        this.cargar();
      },
      error: (e) => this.toast.error(e),
    });
  }
  abrirReserva(c: Clase) {
    this.claseSeleccionada.set(c);
    this.formReserva = { dni: '', codigo: '' };
    this.modalReserva.set(true);
  }
  reservar() {
    const c = this.claseSeleccionada();
    if (!c) return;
    if (!/^\d{8}$/.test(this.formReserva.dni) || !this.formReserva.codigo.trim()) {
      this.toast.error('Ingresa el DNI de 8 dígitos y el código de carné.');
      return;
    }
    this.api.reservarClase(c.id, this.formReserva).subscribe({
      next: (r) => {
        this.toast.ok(r.mensaje);
        this.modalReserva.set(false);
        this.cargar();
        if (this.dniConsulta && this.codigoConsulta) this.consultarMisReservas();
      },
      error: (e) => this.toast.error(e),
    });
  }
  consultarMisReservas() {
    if (!/^\d{8}$/.test(this.dniConsulta) || !this.codigoConsulta.trim()) {
      this.toast.error('Ingresa un DNI válido y el código del carné.');
      return;
    }
    this.api.misReservas(this.dniConsulta, this.codigoConsulta).subscribe({
      next: (r) => {
        this.misReservas.set(r);
        this.consultoReservas.set(true);
      },
      error: (e) => {
        this.misReservas.set([]);
        this.consultoReservas.set(false);
        this.toast.error(e);
      },
    });
  }
  cancelar(r: ReservaClase) {
    if (!confirm('¿Cancelar la reserva de ' + r.nombre + ' del ' + this.fechaLabel(r.fecha) + '?'))
      return;
    const id = r.clase_id;
    this.api.cancelarReserva(id, { dni: this.dniConsulta, codigo: this.codigoConsulta }).subscribe({
      next: (v) => {
        this.toast.ok(v.mensaje);
        this.consultarMisReservas();
        this.cargar();
      },
      error: (e) => this.toast.error(e),
    });
  }
  verReservas(c: Clase) {
    this.api.reservasClase(c.id).subscribe({
      next: (r) => {
        this.claseLista.set(c);
        this.listaReservas.set(r);
        this.modalLista.set(true);
      },
      error: (e) => this.toast.error(e),
    });
  }
}
