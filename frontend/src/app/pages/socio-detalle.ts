import { Avatar } from '../shared/avatar';
import { Icono } from '../shared/icono';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { jsPDF } from 'jspdf';
import * as QRCode from 'qrcode';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Historial, Membresia, Plan, Socio } from '../core/models';
import { Modal } from '../shared/modal';
import { PagoModal } from '../shared/pago-modal';
import { FechaPipe, MetodoPipe, SolesPipe } from '../shared/pipes';

@Component({
  selector: 'app-socio-detalle',
  imports: [FormsModule, RouterLink, Modal, PagoModal, FechaPipe, SolesPipe, MetodoPipe, Icono, Avatar],
  template: `
    <a class="link" routerLink="/socios"><app-icono nombre="arrow-left" [tamano]="16" />Volver a socios</a>
    @if (h(); as h) {
      <header class="pagina-cab">
        <div>
          <div class="persona" style="margin-top:10px"><app-avatar [nombre]="h.socio.nombres + ' ' + h.socio.apellidos" [tamano]="56" /><div><h1>{{ h.socio.nombres }} {{ h.socio.apellidos }}</h1>
          <p class="muted">{{ h.socio.codigo }} · DNI {{ h.socio.dni }}
            @if (h.socio.estado === 'inactivo') { <span class="badge gris">Inactivo</span> }
            @else if (vigente()) { <span class="badge verde">Vigente hasta {{ vigente() | fecha }}</span> }
            @else { <span class="badge rojo">Sin membresía vigente</span> }
          </p></div></div>
        </div>
        @if (puedeEditar && h.socio.estado === 'activo') {
          <div class="acciones-cab">
            <button class="btn" type="button" (click)="abrirEditar()"><app-icono nombre="pencil" [tamano]="16" />Editar</button>
            <button class="btn btn-primary" type="button" (click)="abrirMembresia()"><app-icono nombre="id-card" [tamano]="18" />Nueva membresía</button>
            @if (esAdmin) { <button class="btn btn-peligro" type="button" (click)="baja()">Dar de baja</button> }
          </div>
        }
      </header>

      <section class="dos-col">
        <div class="card">
          <h2><app-icono nombre="user-round" [tamano]="18" /> Datos del socio</h2>
          <dl class="datos">
            <dt>Teléfono</dt><dd>{{ socioDatos()?.telefono || '—' }}</dd>
            <dt>Correo</dt><dd>{{ socioDatos()?.email || '—' }}</dd>
            <dt>Nacimiento</dt><dd>{{ socioDatos()?.fecha_nacimiento | fecha }}</dd>
          </dl>
        </div>
        <div class="card qr-card">
          <h2 style="justify-content:center"><app-icono nombre="qr-code" [tamano]="18" /> Código QR de acceso</h2>
          @if (qr()) { <img [src]="qr()" alt="Código QR del socio" width="160" height="160" /> }
          <p class="muted">Contiene el código {{ h.socio.codigo }}</p>
          <button class="btn" type="button" (click)="imprimir()"><app-icono nombre="printer" [tamano]="16" />Imprimir carné</button>
        </div>
      </section>

      <div class="card">
        <h2><app-icono nombre="id-card" [tamano]="18" /> Membresías</h2>
        <div class="tabla-scroll">
          <table>
            <thead><tr><th>Plan</th><th>Inicio</th><th>Fin</th><th>Precio</th><th>Estado</th><th></th></tr></thead>
            <tbody>
              @for (m of h.membresias; track m.id) {
                <tr>
                  <td>{{ m.plan }}</td><td>{{ m.fecha_inicio | fecha }}</td><td>{{ m.fecha_fin | fecha }}</td><td>{{ m.precio | soles }}</td>
                  <td>
                    @if (m.estado === 'activa') { <span class="badge verde">Pagada</span> }
                    @else if (m.estado === 'pendiente_pago') { <span class="badge naranja">Pendiente de pago</span> }
                    @else { <span class="badge gris">Anulada</span> }
                  </td>
                  <td class="celda-acc">
                    @if (puedeEditar && m.estado === 'pendiente_pago') {
                      <button class="btn btn-sm btn-primary" type="button" (click)="pagar(m)"><app-icono nombre="banknote" [tamano]="14" />Registrar pago</button>
                      <button class="btn btn-sm" type="button" (click)="anular(m)"><app-icono nombre="x" [tamano]="14" />Anular</button>
                    }
                  </td>
                </tr>
              } @empty { <tr><td colspan="6" class="vacio">Aún no tiene membresías.</td></tr> }
            </tbody>
          </table>
        </div>
      </div>

      <section class="dos-col">
        <div class="card">
          <div class="cab-pagos"><h2><app-icono nombre="receipt-text" [tamano]="18" /> Pagos</h2><button class="btn btn-sm" type="button" (click)="descargarPDF()"><app-icono nombre="download" [tamano]="14" />Descargar PDF</button></div>
          <div class="tabla-scroll">
            <table>
              <thead><tr><th>Comprobante</th><th>Fecha</th><th>Método</th><th>Monto</th></tr></thead>
              <tbody>
                @for (p of h.pagos; track p.id) {
                  <tr><td>{{ p.comprobante }}</td><td>{{ p.fecha | fecha }}</td><td>{{ p.metodo | metodo }}</td><td>{{ p.monto | soles }}</td></tr>
                } @empty { <tr><td colspan="4" class="vacio">Sin pagos registrados.</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <h2><app-icono nombre="scan-line" [tamano]="18" /> Asistencias ({{ h.asistencias.length }})</h2>
          <div class="scroll-corto">
            <table>
              <thead><tr><th>Fecha</th><th>Hora</th><th>Vía</th></tr></thead>
              <tbody>
                @for (a of h.asistencias; track a.fecha) {
                  <tr><td>{{ a.fecha | fecha }}</td><td>{{ a.hora.slice(0, 5) }}</td><td>{{ a.via === 'qr' ? 'QR' : 'DNI' }}</td></tr>
                } @empty { <tr><td colspan="3" class="vacio">Sin asistencias registradas.</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
      </section>
    }

    @if (modalEditar()) {
      <app-modal titulo="Editar socio" (cerrar)="modalEditar.set(false)">
        <div class="form-grid">
          <label>DNI *<input name="dni" [(ngModel)]="f.dni" maxlength="8" /></label>
          <label>Teléfono<input name="telefono" [(ngModel)]="f.telefono" maxlength="9" /></label>
          <label>Nombres *<input name="nombres" [(ngModel)]="f.nombres" /></label>
          <label>Apellidos *<input name="apellidos" [(ngModel)]="f.apellidos" /></label>
          <label>Correo electrónico<input name="email" type="email" [(ngModel)]="f.email" /></label>
          <label>Fecha de nacimiento<input name="fn" type="date" [(ngModel)]="f.fecha_nacimiento" /></label>
        </div>
        <div class="acciones">
          <button class="btn" type="button" (click)="modalEditar.set(false)">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="guardar()"><app-icono nombre="check" [tamano]="18" />Guardar cambios</button>
        </div>
      </app-modal>
    }

    @if (modalMembresia()) {
      <app-modal titulo="Nueva membresía" (cerrar)="modalMembresia.set(false)">
        <label>Plan
          <select name="plan" [(ngModel)]="planId">
            @for (p of planes(); track p.id) { <option [ngValue]="p.id">{{ p.nombre }} · {{ p.duracion_dias }} días · {{ p.precio | soles }}</option> }
          </select>
        </label>
        <label>Fecha de inicio (opcional)<input name="inicio" type="date" [(ngModel)]="inicio" /></label>
        <p class="hint">Si el socio tiene una membresía vigente, la nueva empieza al día siguiente de que termine. La membresía queda pendiente hasta registrar el pago.</p>
        <div class="acciones">
          <button class="btn" type="button" (click)="modalMembresia.set(false)">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="crearMembresia()"><app-icono nombre="check" [tamano]="18" />Crear membresía</button>
        </div>
      </app-modal>
    }

    @if (aPagar(); as m) {
      <app-pago-modal [m]="m" (cerrar)="aPagar.set(null); cargar()" />
    }`,
})
export class SocioDetalle implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  puedeEditar = inject(AuthService).tieneRol('admin', 'recepcion');
  esAdmin = inject(AuthService).tieneRol('admin');

  h = signal<Historial | null>(null);
  socioDatos = signal<Socio | null>(null);
  vigente = signal<string | null>(null);
  qr = signal('');
  planes = signal<Plan[]>([]);
  modalEditar = signal(false);
  modalMembresia = signal(false);
  aPagar = signal<Membresia | null>(null);
  f: Partial<Socio> = {};
  planId: number | null = null;
  inicio = '';

  ngOnInit() { this.cargar(); }

  cargar() {
    this.api.historial(this.id).subscribe({
      next: async (h) => {
        this.h.set(h);
        this.qr.set(await QRCode.toDataURL(h.socio.codigo, { width: 320, margin: 1 }));
      },
      error: (e) => { this.toast.error(e); this.router.navigate(['/socios']); },
    });
    this.api.socio(this.id).subscribe({ next: (s) => { this.socioDatos.set(s); this.vigente.set(s.vigente_hasta ?? null); } });
  }

  abrirEditar() { this.f = { ...this.socioDatos()! }; this.modalEditar.set(true); }
  guardar() {
    this.api.editarSocio(this.id, this.f).subscribe({
      next: () => { this.toast.ok('Datos actualizados.'); this.modalEditar.set(false); this.cargar(); },
      error: (e) => this.toast.error(e),
    });
  }

  abrirMembresia() {
    this.inicio = '';
    this.api.planes().subscribe({
      next: (p) => { this.planes.set(p); this.planId = p[0]?.id ?? null; this.modalMembresia.set(true); },
      error: (e) => this.toast.error(e),
    });
  }
  crearMembresia() {
    if (!this.planId) return;
    this.api.crearMembresia({ socio_id: this.id, plan_id: this.planId, fecha_inicio: this.inicio || undefined }).subscribe({
      next: () => { this.toast.ok('Membresía creada. Registra el pago para activarla.'); this.modalMembresia.set(false); this.cargar(); },
      error: (e) => this.toast.error(e),
    });
  }

  descargarPDF() {
    const h = this.h();
    if (!h) return;
    const s = h.socio;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Comprobante de socio · Gimnasio', 14, 18);
    doc.setFontSize(12);
    doc.text(`Socio: ${s.nombres} ${s.apellidos}`, 14, 32);
    doc.text(`Código: ${s.codigo} · DNI: ${s.dni}`, 14, 40);
    doc.text(`Estado: ${s.estado === 'activo' ? 'Activo' : 'Inactivo'}`, 14, 48);
    const vig = this.vigente();
    if (vig) doc.text(`Membresía vigente hasta: ${vig}`, 14, 56);
    doc.text(`Teléfono: ${s.telefono || '—'}`, 14, 64);
    doc.text(`Correo: ${s.email || '—'}`, 14, 72);
    let y = 88;
    doc.setFontSize(14);
    doc.text('Pagos registrados', 14, y);
    y += 10;
    if (h.pagos.length) {
      for (const p of h.pagos) {
        doc.text(`${p.fecha} · ${p.metodo} · ${p.monto.toLocaleString('es-PE', { style: 'currency', currency: 'PEN' })} · ${p.comprobante}`, 14, y);
        y += 8;
      }
    } else {
      doc.text('Sin pagos registrados.', 14, y);
      y += 8;
    }
    doc.save(`comprobante_${s.codigo}.pdf`);
  }

  pagar(m: Membresia) {
    const s = this.h()!.socio;
    this.aPagar.set({ ...m, nombres: s.nombres, apellidos: s.apellidos, dni: s.dni });
  }
  anular(m: Membresia) {
    if (!confirm('¿Anular esta membresía pendiente de pago?')) return;
    this.api.anularMembresia(m.id).subscribe({ next: () => { this.toast.ok('Membresía anulada.'); this.cargar(); }, error: (e) => this.toast.error(e) });
  }
  baja() {
    if (!confirm('¿Dar de baja a este socio? Se conservará su historial.')) return;
    this.api.bajaSocio(this.id).subscribe({ next: () => { this.toast.ok('Socio dado de baja.'); this.cargar(); }, error: (e) => this.toast.error(e) });
  }
  imprimir() { window.print(); }
}
