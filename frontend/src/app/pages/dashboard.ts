import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Asistencia, PorVencer } from '../core/models';
import { Avatar } from '../shared/avatar';
import { Contador } from '../shared/contador';
import { Icono } from '../shared/icono';
import { FechaPipe } from '../shared/pipes';
import { hoy, primerDiaMes } from '../shared/utils';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FechaPipe, Icono, Avatar, Contador],
  template: `
    <header class="pagina-cab"><div><h1>Inicio</h1><p class="muted">Resumen del día · {{ hoy | fecha }}</p></div></header>

    <section class="kpis">
      @if (gestion) {
        <div class="kpi">
          <div class="kpi-fila"><span class="etq">Socios con membresía vigente</span><span class="kpi-icono tono-acento"><app-icono nombre="users" /></span></div>
          <strong [appContador]="activos()"></strong>
        </div>
        <div class="kpi">
          <div class="kpi-fila"><span class="etq">Por vencer (7 días)</span><span class="kpi-icono tono-ambar"><app-icono nombre="calendar-clock" /></span></div>
          <strong [appContador]="porVencer().length"></strong>
        </div>
      }
      <div class="kpi">
        <div class="kpi-fila"><span class="etq">Asistencias de hoy</span><span class="kpi-icono tono-azul"><app-icono nombre="scan-line" /></span></div>
        <strong [appContador]="asistencias().length"></strong>
      </div>
      @if (gestion) {
        <div class="kpi kpi-oscuro">
          <div class="kpi-fila"><span class="etq">Ingresos del mes</span><span class="kpi-icono"><app-icono nombre="wallet" /></span></div>
          <strong [appContador]="ingresos()" [soles]="true"></strong>
        </div>
      }
    </section>

    <section class="dos-col">
      @if (gestion) {
        <div class="card">
          <h2><app-icono nombre="calendar-clock" [tamano]="18" /> Próximos vencimientos</h2>
          @if (porVencer().length) {
            <div class="tabla-scroll">
              <table>
                <thead><tr><th>Socio</th><th>Plan</th><th>Vence</th><th></th></tr></thead>
                <tbody>
                  @for (v of porVencer(); track v.membresia_id) {
                    <tr>
                      <td><div class="persona"><app-avatar [nombre]="v.nombres + ' ' + v.apellidos" [tamano]="32" />{{ v.nombres }} {{ v.apellidos }}</div></td>
                      <td>{{ v.plan }}</td><td>{{ v.fecha_fin | fecha }}</td>
                      <td><a class="link" [routerLink]="['/socios', v.socio_id]">Renovar <app-icono nombre="refresh-cw" [tamano]="14" /></a></td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else { <p class="vacio"><app-icono nombre="badge-check" [tamano]="32" />No hay membresías por vencer en los próximos 7 días.</p> }
        </div>
      }
      <div class="card">
        <h2><app-icono nombre="scan-line" [tamano]="18" /> Últimas asistencias de hoy</h2>
        @if (asistencias().length) {
          <div class="tabla-scroll">
            <table>
              <thead><tr><th>Hora</th><th>Socio</th><th>Vía</th></tr></thead>
              <tbody>
                @for (a of asistencias().slice(0, 8); track a.id) {
                  <tr>
                    <td>{{ a.hora.slice(0, 5) }}</td>
                    <td><div class="persona"><app-avatar [nombre]="(a.nombres ?? '') + ' ' + (a.apellidos ?? '')" [tamano]="32" />{{ a.nombres }} {{ a.apellidos }}</div></td>
                    <td><span class="badge" [class.verde]="a.via === 'qr'" [class.gris]="a.via !== 'qr'">{{ a.via === 'qr' ? 'QR' : 'DNI' }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else { <p class="vacio"><app-icono nombre="inbox" [tamano]="32" />Todavía no hay asistencias registradas hoy.</p> }
        <a class="link" routerLink="/asistencia">Registrar asistencia <app-icono nombre="arrow-left" [tamano]="14" style="transform:rotate(180deg)" /></a>
      </div>
    </section>`,
})
export class Dashboard implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  hoy = hoy();
  gestion = this.auth.tieneRol('admin', 'recepcion');
  activos = signal<number | null>(null);
  porVencer = signal<PorVencer[]>([]);
  asistencias = signal<Asistencia[]>([]);
  ingresos = signal<number | null>(null);

  ngOnInit() {
    this.api.asistencias().subscribe({ next: (r) => this.asistencias.set(r), error: (e) => this.toast.error(e) });
    if (!this.gestion) return;
    this.api.sociosActivos().subscribe({ next: (r) => this.activos.set(r.total), error: (e) => this.toast.error(e) });
    this.api.porVencer(7).subscribe({ next: (r) => this.porVencer.set(r), error: (e) => this.toast.error(e) });
    this.api.ingresos({ desde: primerDiaMes(), hasta: hoy() }).subscribe({ next: (r) => this.ingresos.set(r.total), error: (e) => this.toast.error(e) });
  }
}
