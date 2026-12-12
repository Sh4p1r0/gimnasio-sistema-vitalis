import { Icono } from '../shared/icono';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { jsPDF } from 'jspdf';
import { ApiService } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { Membresia, Pago } from '../core/models';
import { PagoModal } from '../shared/pago-modal';
import { FechaPipe, MetodoPipe, SolesPipe } from '../shared/pipes';
import { descargarCsv, hoy, primerDiaMes } from '../shared/utils';

@Component({
  selector: 'app-pagos',
  imports: [FormsModule, PagoModal, FechaPipe, SolesPipe, MetodoPipe, Icono],
  template: `
    <header class="pagina-cab"><div><h1>Pagos</h1><p class="muted">Cobros pendientes e historial de comprobantes</p></div></header>

    <div class="card">
      <h2><app-icono nombre="clock" [tamano]="18" /> Membresías pendientes de pago</h2>
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Socio</th><th>DNI</th><th>Plan</th><th>Vigencia</th><th>Monto</th><th></th></tr></thead>
          <tbody>
            @for (m of pendientes(); track m.id) {
              <tr>
                <td>{{ m.nombres }} {{ m.apellidos }}</td><td>{{ m.dni }}</td><td>{{ m.plan }}</td>
                <td>{{ m.fecha_inicio | fecha }} al {{ m.fecha_fin | fecha }}</td><td>{{ m.precio | soles }}</td>
                <td><button class="btn btn-sm btn-primary" type="button" (click)="aPagar.set(m)"><app-icono nombre="banknote" [tamano]="14" />Cobrar</button></td>
              </tr>
            } @empty { <tr><td colspan="6" class="vacio"><app-icono nombre="badge-check" [tamano]="30" />No hay membresías pendientes de pago.</td></tr> }
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2><app-icono nombre="receipt-text" [tamano]="18" /> Historial de pagos</h2>
      <div class="filtros">
        <label class="en-linea">Desde <input name="desde" type="date" [(ngModel)]="desde" (ngModelChange)="cargar()" /></label>
        <label class="en-linea">Hasta <input name="hasta" type="date" [(ngModel)]="hasta" (ngModelChange)="cargar()" /></label>
        <span class="muted">{{ pagos().length }} pago(s) · Total <strong>{{ total() | soles }}</strong></span>
        <button class="btn btn-sm" type="button" (click)="exportar()"><app-icono nombre="download" [tamano]="14" />Exportar CSV</button>
        <button class="btn btn-sm" type="button" (click)="descargarPDF()"><app-icono nombre="receipt-text" [tamano]="14" />PDF</button>
      </div>
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Comprobante</th><th>Fecha</th><th>Socio</th><th>Plan</th><th>Método</th><th>Monto</th></tr></thead>
          <tbody>
            @for (p of pagos(); track p.id) {
              <tr><td>{{ p.comprobante }}</td><td>{{ p.fecha | fecha }}</td><td>{{ p.nombres }} {{ p.apellidos }}</td><td>{{ p.plan }}</td><td>{{ p.metodo | metodo }}</td><td>{{ p.monto | soles }}</td></tr>
            } @empty { <tr><td colspan="6" class="vacio">No hay pagos en este rango de fechas.</td></tr> }
          </tbody>
        </table>
      </div>
    </div>

    @if (aPagar(); as m) { <app-pago-modal [m]="m" (cerrar)="aPagar.set(null); cargar()" /> }`,
})
export class Pagos implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  pendientes = signal<Membresia[]>([]);
  pagos = signal<Pago[]>([]);
  aPagar = signal<Membresia | null>(null);
  desde = primerDiaMes();
  hasta = hoy();

  ngOnInit() { this.cargar(); }
  cargar() {
    this.api.membresias({ estado: 'pendiente_pago' }).subscribe({ next: (r) => this.pendientes.set(r), error: (e) => this.toast.error(e) });
    this.api.pagos({ desde: this.desde, hasta: this.hasta }).subscribe({ next: (r) => this.pagos.set(r), error: (e) => this.toast.error(e) });
  }
  total() { return this.pagos().reduce((t, p) => t + p.monto, 0); }
  exportar() {
    descargarCsv(`pagos_${this.desde}_a_${this.hasta}`, this.pagos().map((p) => ({
      comprobante: p.comprobante, fecha: p.fecha, socio: `${p.nombres} ${p.apellidos}`, dni: p.dni, plan: p.plan, metodo: p.metodo, monto: p.monto,
    })));
  }
  descargarPDF() {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Reporte de pagos · Gimnasio', 14, 18);
    doc.setFontSize(12);
    doc.text(`Desde ${this.desde} hasta ${this.hasta}`, 14, 30);
    doc.text(`Total: ${this.total().toLocaleString('es-PE', { style: 'currency', currency: 'PEN' })}`, 14, 40);
    let y = 54;
    doc.setFontSize(14);
    doc.text('Pagos', 14, y);
    y += 10;
    if (this.pagos().length) {
      for (const p of this.pagos()) {
        doc.text(`${p.fecha} · ${p.nombres} ${p.apellidos} · ${p.plan} · ${p.metodo} · ${p.monto.toLocaleString('es-PE', { style: 'currency', currency: 'PEN' })}`, 14, y);
        y += 7;
        if (y > 270) { doc.addPage(); y = 20; }
      }
    } else {
      doc.text('Sin pagos en este rango.', 14, y);
    }
    doc.save(`pagos_${this.desde}_a_${this.hasta}.pdf`);
  }
}
