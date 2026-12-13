import { Subscription } from 'rxjs';
import { Component, computed, DestroyRef, OnInit, inject, signal } from '@angular/core';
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
  templateUrl: './portal-socio.html',
  styleUrl: './portal-socio.css',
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

  consulta = signal(false);
  fallo = signal(false);
  lugar = signal(0);
  filtro = signal('');
  inicial = true;
  dia = signal(this.desde);
  private ahora = signal(Date.now());
  private carga?: Subscription;
  private destroy = inject(DestroyRef);
  nombres = computed(() => [...new Set(this.clases().map((c) => c.nombre))].sort());
  dias() {
    return Array.from({ length: 7 }, (_, i) => {
      const fecha = this.sumarDias(this.desde, i);
      return {
        fecha,
        nombre: this.fechaLabel(fecha).slice(0, 3),
        clases: this.clases().filter(
          (c) => c.fecha === fecha && (!this.filtro() || c.nombre === this.filtro()),
        ),
      };
    });
  }
  ir(fecha: string) {
    if (!fecha) return;
    this.desde = fecha;
    this.dia.set(fecha);
    this.cargar();
  }
  mover(n: number) {
    this.ir(n ? this.sumarDias(this.desde, n) : this.hoy());
  }
  mia(c: Clase) {
    return this.misReservas().find((r) => r.clase_id === c.id);
  }
  termino(c: Clase) {
    return (
      Date.parse(c.fecha + 'T' + c.hora + ':00-05:00') + 60000 * c.duracion_min <= this.ahora()
    );
  }
  filas(c: Clase) {
    return /spinning|cycling|bicicleta|reformer|ciclo indoor/i.test(c.nombre + ' ' + c.tipo);
  }
  plano(c: Clase) {
    const recto = this.filas(c);
    const niveles = recto ? Math.ceil(c.cupo / 5) : Math.ceil(c.cupo / 7);
    let n = 0;
    return Array.from({ length: niveles }, (_, i) => {
      const pendientes = niveles - i;
      const cantidad = recto ? Math.min(5, c.cupo - n) : Math.floor((c.cupo - n) / pendientes);
      const ancho = recto ? Math.min(90, cantidad * 18) : 100 - 10 * (pendientes - 1);
      const puestos = Array.from({ length: cantidad }, (_, j) => {
        const x = cantidad === 1 ? 0 : (2 * j) / (cantidad - 1) - 1;
        return { n: ++n, y: recto ? 0 : Math.round(31 * (1 - x * x)) };
      });
      return { ancho, puestos };
    });
  }
  cerrar() {
    if (!this.reservando()) this.modalReserva.set(false);
  }
  ngOnInit() {
    const t = setInterval(() => this.ahora.set(Date.now()), 15000);
    this.destroy.onDestroy(() => {
      clearInterval(t);
      this.carga?.unsubscribe();
    });
    this.cargar();
  }

  cargar() {
    if (!this.desde) return;
    this.hasta = this.sumarDias(this.desde, 6);
    this.cargando.set(true);
    this.carga?.unsubscribe();
    this.fallo.set(false);
    this.carga = this.api.portalClases({ desde: this.desde, hasta: this.hasta }).subscribe({
      next: (r) => {
        this.clases.set(r);
        if (this.inicial) {
          this.inicial = false;
          this.dia.set(r.find((c) => !this.yaComenzo(c))?.fecha || this.desde);
        }
        if (!this.nombres().includes(this.filtro())) this.filtro.set('');
        if (this.modalReserva()) {
          const actual = r.find((c) => c.id === this.claseSeleccionada()?.id);
          if (!actual || actual.llena || this.yaComenzo(actual)) this.cerrar();
          else {
            this.claseSeleccionada.set(actual);
            if (actual.ocupados?.includes(this.lugar())) this.lugar.set(0);
          }
        }
        this.cargando.set(false);
      },
      error: (e) => {
        this.cerrar();
        this.fallo.set(true);
        this.clases.set([]);
        this.cargando.set(false);
        this.toast.error(e);
      },
    });
  }

  abrirReserva(c: Clase) {
    this.lugar.set(0);
    this.claseSeleccionada.set(c);
    this.formReserva = { dni: this.dniConsulta, codigo: this.codigoConsulta };
    this.modalReserva.set(true);
    this.cargar();
  }

  reservar() {
    const c = this.claseSeleccionada();
    if (!c || this.cargando() || this.yaComenzo(c) || !this.lugar() || this.reservando()) return;
    const dni = this.formReserva.dni.trim();
    const codigo = this.formReserva.codigo.trim();
    if (!/^\d{8}$/.test(dni) || !codigo) {
      this.toast.error('Ingresa un DNI de 8 dígitos y el código de tu carné.');
      return;
    }
    this.reservando.set(true);
    this.api.portalReservarClase(c.id, { dni, codigo, lugar: this.lugar() }).subscribe({
      next: (r) => {
        this.toast.ok(r.mensaje);
        this.dniConsulta = dni;
        this.codigoConsulta = codigo;
        this.formReserva = { dni: '', codigo: '' };
        this.modalReserva.set(false);
        this.reservando.set(false);
        this.cargar();
        this.consultarMisReservas();
      },
      error: (e) => {
        this.reservando.set(false);
        this.toast.error(e);
        if (e.status === 409 || e.status === 400) this.cargar();
      },
    });
  }

  limpiar() {
    this.formReserva = { dni: '', codigo: '' };
    this.misReservas.set([]);
    this.consultoReservas.set(false);
  }
  consultarMisReservas() {
    const dni = this.dniConsulta.trim();
    const codigo = this.codigoConsulta.trim();
    if (!/^\d{8}$/.test(dni) || !codigo) {
      this.toast.error('Ingresa un DNI válido y el código de tu carné.');
      return;
    }
    if (this.consultando()) return;
    this.consultando.set(true);
    this.api.portalMisReservas(dni, codigo).subscribe({
      next: (r) => {
        if (dni !== this.dniConsulta.trim() || codigo !== this.codigoConsulta.trim()) {
          this.consultando.set(false);
          return;
        }
        this.misReservas.set(r);
        this.consultoReservas.set(true);
        this.consultando.set(false);
      },
      error: (e) => {
        this.misReservas.set([]);
        this.consultoReservas.set(false);
        this.consultando.set(false);
        this.toast.error(e);
      },
    });
  }

  cancelar(r: ReservaClase) {
    if (!r.clase_id || !window.confirm('¿Deseas cancelar esta reserva?')) return;
    this.api
      .portalCancelarReserva(r.clase_id, { dni: this.dniConsulta, codigo: this.codigoConsulta })
      .subscribe({
        next: (v) => {
          this.toast.ok(v.mensaje);
          this.consultarMisReservas();
          this.cargar();
        },
        error: (e) => this.toast.error(e),
      });
  }

  porcentaje(c: Clase) {
    return c.cupo ? Math.min(100, (c.reservados * 100) / c.cupo) : 0;
  }
  yaComenzo(c: Clase) {
    return new Date(`${c.fecha}T${c.hora}:00-05:00`).getTime() <= this.ahora();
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
}
