import { Contador } from '../shared/contador';
import { Icono } from '../shared/icono';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { Aviso, Ingresos, Vencimientos } from '../core/models';
import { FechaPipe, MetodoPipe, SolesPipe } from '../shared/pipes';
import { descargarCsv, hoy, primerDiaMes } from '../shared/utils';

type Sociosact = { fecha: string; total: number; socios: { id: number; codigo: string; dni: string; nombres: string; apellidos: string; plan: string; vigente_hasta: string }[] };

@Component({
  selector: 'app-reportes',
  imports: [FormsModule, RouterLink, FechaPipe, SolesPipe, MetodoPipe, Icono, Contador],
  template: `
    <header class="pagina-cab"><div><h1>Reportes</h1><p class="muted">Socios, vencimientos e ingresos del gimnasio</p></div></header>
    <div class="tabs">
      <button type="button" [class.activo]="tab() === 'activos'" (click)="ir('activos')"><app-icono nombre="users" [tamano]="18" />Socios activos</button>
      <button type="button" [class.activo]="tab() === 'venc'" (click)="ir('venc')"><app-icono nombre="calendar-clock" [tamano]="18" />Vencimientos</button>
      <button type="button" [class.activo]="tab() === 'ing'" (click)="ir('ing')"><app-icono nombre="trending-up" [tamano]="18" />Ingresos</button>
    </div>

    @if (tab() === 'activos') {
      <div class="card">
        <div class="filtros">
          <span><strong>{{ activos()?.total ?? 0 }}</strong> socios con membresía vigente al {{ activos()?.fecha | fecha }}</span>
          <button class="btn btn-sm" type="button" (click)="csvActivos()"><app-icono nombre="download" [tamano]="14" />Exportar CSV</button>
        </div>
        <div class="tabla-scroll">
          <table>
            <thead><tr><th>Código</th><th>DNI</th><th>Socio</th><th>Plan</th><th>Vigente hasta</th></tr></thead>
            <tbody>
              @for (s of activos()?.socios; track s.id) {
                <tr><td>{{ s.codigo }}</td><td>{{ s.dni }}</td><td><a class="link" [routerLink]="['/socios', s.id]">{{ s.apellidos }}, {{ s.nombres }}</a></td><td>{{ s.plan }}</td><td>{{ s.vigente_hasta | fecha }}</td></tr>
              } @empty { <tr><td colspan="5" class="vacio">No hay socios con membresía vigente.</td></tr> }
            </tbody>
          </table>
        </div>
      </div>
    }

    @if (tab() === 'venc') {
      <div class="card">
        <div class="filtros">
          <label class="en-linea">Vencen en los próximos <input name="dias" type="number" min="0" max="365" [(ngModel)]="dias" class="corto" /> días</label>
          <button class="btn btn-sm" type="button" (click)="cargarVenc()"><app-icono nombre="refresh-cw" [tamano]="14" />Actualizar</button>
          <button class="btn btn-sm btn-primary" type="button" (click)="avisar()"><app-icono nombre="bell" [tamano]="14" />Generar avisos por correo</button>
        </div>
        <h2><app-icono nombre="calendar-clock" [tamano]="18" /> Por vencer ({{ venc()?.por_vencer?.length ?? 0 }})</h2>
        <div class="tabla-scroll"><table>
          <thead><tr><th>Socio</th><th>Plan</th><th>Vence</th><th>Correo</th></tr></thead>
          <tbody>
            @for (v of venc()?.por_vencer; track v.membresia_id) {
              <tr><td><a class="link" [routerLink]="['/socios', v.socio_id]">{{ v.apellidos }}, {{ v.nombres }}</a></td><td>{{ v.plan }}</td><td>{{ v.fecha_fin | fecha }}</td><td>{{ v.email || 'Sin correo' }}</td></tr>
            } @empty { <tr><td colspan="4" class="vacio">No hay membresías por vencer en este plazo.</td></tr> }
          </tbody>
        </table></div>
        <h2><app-icono nombre="triangle-alert" [tamano]="18" /> Vencidos sin renovar ({{ venc()?.vencidos?.length ?? 0 }})</h2>
        <div class="tabla-scroll"><table>
          <thead><tr><th>Socio</th><th>Teléfono</th><th>Venció el</th></tr></thead>
          <tbody>
            @for (v of venc()?.vencidos; track v.id) {
              <tr><td><a class="link" [routerLink]="['/socios', v.id]">{{ v.apellidos }}, {{ v.nombres }}</a></td><td>{{ v.telefono || '—' }}</td><td>{{ v.vencio_el | fecha }}</td></tr>
            } @empty { <tr><td colspan="3" class="vacio">No hay socios con membresía vencida.</td></tr> }
          </tbody>
        </table></div>
      </div>
      @if (avisos().length) {
        <div class="card">
          <h2><app-icono nombre="mail" [tamano]="18" /> Avisos generados (envío simulado)</h2>
          <div class="tabla-scroll">
            <table>
              <thead><tr><th>Fecha</th><th>Para</th><th>Mensaje</th></tr></thead>
              <tbody>
                @for (a of avisos(); track a.id) { <tr><td>{{ a.creado_en | fecha }}</td><td>{{ a.destino }}</td><td>{{ a.mensaje }}</td></tr> }
              </tbody>
            </table>
          </div>
        </div>
      }
    }

    @if (tab() === 'ing') {
      <div class="card">
        <div class="filtros">
          <label class="en-linea">Desde <input name="desde" type="date" [(ngModel)]="desde" (ngModelChange)="cargarIng()" /></label>
          <label class="en-linea">Hasta <input name="hasta" type="date" [(ngModel)]="hasta" (ngModelChange)="cargarIng()" /></label>
          <select name="agrupar" [(ngModel)]="agrupar" (ngModelChange)="cargarIng()"><option value="dia">Por día</option><option value="mes">Por mes</option></select>
          <button class="btn btn-sm" type="button" (click)="csvIng()"><app-icono nombre="download" [tamano]="14" />Exportar CSV</button>
        </div>
        <div class="kpis">
          <div class="kpi kpi-oscuro"><div class="kpi-fila"><span class="etq">Total de ingresos</span><span class="kpi-icono"><app-icono nombre="wallet" /></span></div><strong [appContador]="ing()?.total" [soles]="true"></strong></div>
        </div>
        <div class="dos-col">
          <div>
            <h2><app-icono nombre="trending-up" [tamano]="18" /> Ingresos {{ agrupar === 'mes' ? 'por mes' : 'por día' }}</h2>
            @for (d of ing()?.por_periodo; track d.periodo) {
              <div class="barra-fila">
                <span class="barra-etq">{{ agrupar === 'mes' ? d.periodo : (d.periodo | fecha) }}</span>
                <div class="barra"><div class="barra-relleno" [style.width.%]="porcentaje(d.total)"></div></div>
                <span class="barra-val">{{ d.total | soles }}</span>
              </div>
            } @empty { <p class="vacio">No hay ingresos en este rango.</p> }
          </div>
          <div>
            <h2><app-icono nombre="credit-card" [tamano]="18" /> Por método de pago</h2>
            <div class="tabla-scroll"><table>
              <thead><tr><th>Método</th><th>Pagos</th><th>Total</th></tr></thead>
              <tbody>
                @for (m of ing()?.por_metodo; track m.metodo) { <tr><td>{{ m.metodo | metodo }}</td><td>{{ m.pagos }}</td><td>{{ m.total | soles }}</td></tr> }
              </tbody>
            </table></div>
          </div>
        </div>
      </div>
    }`,
})
export class Reportes implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  tab = signal<'activos' | 'venc' | 'ing'>('activos');
  activos = signal<Sociosact | null>(null);
  venc = signal<Vencimientos | null>(null);
  ing = signal<Ingresos | null>(null);
  avisos = signal<Aviso[]>([]);
  dias = 7;
  desde = primerDiaMes();
  hasta = hoy();
  agrupar = 'dia';

  ngOnInit() { this.ir('activos'); }

  ir(t: 'activos' | 'venc' | 'ing') {
    this.tab.set(t);
    if (t === 'activos') this.api.sociosActivos().subscribe({ next: (r) => this.activos.set(r), error: (e) => this.toast.error(e) });
    if (t === 'venc') { this.cargarVenc(); this.api.avisos().subscribe((r) => this.avisos.set(r)); }
    if (t === 'ing') this.cargarIng();
  }
  cargarVenc() { this.api.vencimientos(this.dias).subscribe({ next: (r) => this.venc.set(r), error: (e) => this.toast.error(e) }); }
  cargarIng() { this.api.ingresos({ desde: this.desde, hasta: this.hasta, agrupar: this.agrupar }).subscribe({ next: (r) => this.ing.set(r), error: (e) => this.toast.error(e) }); }

  avisar() {
    this.api.generarAvisos(this.dias).subscribe({
      next: (r) => {
        this.toast.ok(`Avisos generados: ${r.generados}. Ya enviados antes: ${r.ya_enviados}. Sin correo: ${r.sin_correo}.`);
        this.api.avisos().subscribe((a) => this.avisos.set(a));
      },
      error: (e) => this.toast.error(e),
    });
  }
  porcentaje(total: number) {
    const max = Math.max(...(this.ing()?.por_periodo.map((p) => p.total) ?? [1]), 1);
    return Math.max((total / max) * 100, 2);
  }
  csvActivos() {
    descargarCsv('socios_activos', (this.activos()?.socios ?? []).map((s) => ({ codigo: s.codigo, dni: s.dni, socio: `${s.apellidos}, ${s.nombres}`, plan: s.plan, vigente_hasta: s.vigente_hasta })));
  }
  csvIng() {
    descargarCsv(`ingresos_${this.desde}_a_${this.hasta}`, (this.ing()?.por_periodo ?? []).map((p) => ({ periodo: p.periodo, pagos: p.pagos, total: p.total })));
  }
}
