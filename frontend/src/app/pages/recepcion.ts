import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { ToastService } from '../core/toast.service';
import { Asistencia, RespuestaAsistencia } from '../core/models';
import { Icono } from '../shared/icono';
import { Avatar } from '../shared/avatar';
import { FechaPipe } from '../shared/pipes';
import { hoy } from '../shared/utils';

@Component({
  selector: 'app-recepcion',
  imports: [FormsModule, RouterLink, FechaPipe, Icono, Avatar],
  template: `
    <header class="pagina-cab recepcion-cab">
      <div>
        <h1>Modo recepción</h1>
        <p class="muted">Pantalla de asistencia · {{ fecha | fecha }}</p>
      </div>
      <a class="link" routerLink="/inicio"><app-icono nombre="arrow-left" [tamano]="16" />Volver al inicio</a>
    </header>

    <div class="recepcion-cuerpo">
      <form class="ingreso recepcion-ingreso" (ngSubmit)="registrar()">
        <label>Pase el carné o escriba el DNI / código</label>
        <span class="campo"><app-icono nombre="qr-code" [tamano]="24" /><input name="valor" [(ngModel)]="valor" autofocus autocomplete="off" placeholder="Ej. 70123456 o SOC-000001" /></span>
        <button class="btn btn-primary btn-grande btn-bloque" type="submit" [disabled]="enviando()"><app-icono nombre="scan-line" [tamano]="22" />Registrar ingreso</button>
      </form>

      @if (ok(); as r) {
        <div class="resultado recepcion-ok">
          <app-icono class="grande" nombre="circle-check" [tamano]="72" [grosor]="2.5" />
          <div class="cuerpo"><strong>Ingreso permitido</strong><span>{{ r.socio.nombres }} {{ r.socio.apellidos }} · Plan {{ r.plan }} · Vigente hasta {{ r.vigente_hasta | fecha }}</span></div>
        </div>
      }
      @if (error()) {
        <div class="resultado recepcion-mal">
          <app-icono class="grande" nombre="circle-x" [tamano]="72" [grosor]="2.5" />
          <div class="cuerpo"><strong>Ingreso no permitido</strong><span>{{ error() }}</span></div>
        </div>
      }

      <div class="recepcion-lista">
        <h2><app-icono nombre="clock" [tamano]="18" /> Asistencias de hoy ({{ lista().length }})</h2>
        <div class="tabla-scroll">
          <table>
            <thead><tr><th>Hora</th><th>Socio</th><th>Código</th><th>Vía</th></tr></thead>
            <tbody>
              @for (a of lista(); track a.id) {
                <tr>
                  <td>{{ a.hora.slice(0, 5) }}</td>
                  <td><div class="persona"><app-avatar [nombre]="(a.nombres ?? '') + ' ' + (a.apellidos ?? '')" [tamano]="30" />{{ a.nombres }} {{ a.apellidos }}</div></td>
                  <td>{{ a.codigo }}</td>
                  <td><span class="badge" [class.verde]="a.via === 'qr'" [class.gris]="a.via !== 'qr'">{{ a.via === 'qr' ? 'QR' : 'DNI' }}</span></td>
                </tr>
              } @empty { <tr><td colspan="4" class="vacio">Todavía no hay asistencias hoy.</td></tr> }
            </tbody>
          </table>
        </div>
      </div>
    </div>`,
  styles: [`
    .recepcion-cab { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid var(--borde-fuerte); }
    .recepcion-cab h1 { font-size: 28px; }
    .recepcion-cuerpo { display: grid; gap: 22px; max-width: 700px; margin: 0 auto; }
    .recepcion-ingreso { display: flex; flex-direction: column; gap: 12px; }
    .recepcion-ingreso label { margin: 0; font-size: 16px; }
    .recepcion-ingreso .campo app-icono { left: 16px; top: 54%; }
    .recepcion-ingreso input { font-size: 22px; padding: 18px 16px 18px 56px; }
    .recepcion-ingreso .btn-grande { padding: 20px; font-size: 18px; }
    .resultado.recepcion-ok { background: var(--verde-bg); color: var(--verde); }
    .resultado.recepcion-mal { background: var(--rojo-bg); color: var(--rojo); }
    .resultado.recepcion-ok .grande { color: var(--verde); }
    .resultado.recepcion-mal .grande { color: var(--rojo); }
    .resultado .cuerpo strong { font-size: 20px; }
    .resultado .cuerpo span { font-size: 16px; opacity: .9; }
    .recepcion-lista h2 { font-size: 18px; margin: 0 0 10px; }
    @media (max-width: 600px) {
      .recepcion-cuerpo { max-width: 100%; }
      .recepcion-ingreso input { font-size: 18px; padding: 16px 14px 16px 52px; }
      .app-icono, app-icono { --tamano: 20px; }
    }
  `],
})
export class Recepcion implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  fecha = hoy();
  valor = '';
  enviando = signal(false);
  ok = signal<RespuestaAsistencia | null>(null);
  error = signal('');
  lista = signal<Asistencia[]>([]);

  ngOnInit() { this.cargar(); }
  cargar() { this.api.asistencias().subscribe((r) => this.lista.set(r)); }

  registrar() {
    const v = this.valor.trim();
    if (!v) return;
    this.ok.set(null); this.error.set(''); this.enviando.set(true);
    const datos = /^[A-Za-z]/.test(v) ? { codigo: v } : { dni: v };
    this.api.registrarAsistencia(datos).subscribe({
      next: (r) => { this.enviando.set(false); this.ok.set(r); this.valor = ''; this.cargar(); },
      error: (e) => { this.enviando.set(false); this.error.set(e.error?.error ?? 'No se pudo conectar con el servidor.'); this.valor = ''; },
    });
  }
}
