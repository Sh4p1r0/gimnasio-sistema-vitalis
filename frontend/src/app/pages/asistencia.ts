import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Html5Qrcode } from 'html5-qrcode';
import { ApiService } from '../core/api.service';
import { Asistencia, RespuestaAsistencia } from '../core/models';
import { Avatar } from '../shared/avatar';
import { Icono } from '../shared/icono';
import { Modal } from '../shared/modal';
import { FechaPipe } from '../shared/pipes';
import { hoy } from '../shared/utils';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-asistencia',
  imports: [FormsModule, FechaPipe, Icono, Avatar, Modal],
  template: `
    <header class="pagina-cab"><div><h1>Control de asistencia</h1><p class="muted">{{ fecha | fecha }}</p></div>
      <button class="btn" type="button" (click)="abrirEscaneo()"><app-icono nombre="qr-code" [tamano]="16" />Escanear con cámara</button>
    </header>

    <div class="card">
      <form class="ingreso" (ngSubmit)="registrar()">
        <label>DNI o código del socio (lector QR)
          <span class="campo"><app-icono nombre="qr-code" [tamano]="22" /><input name="valor" [(ngModel)]="valor" autofocus autocomplete="off" placeholder="Ej. 70123456 o SOC-000001" /></span>
        </label>
        <button class="btn btn-primary btn-grande" type="submit" [disabled]="enviando()"><app-icono nombre="scan-line" [tamano]="20" />Registrar ingreso</button>
      </form>
      @if (ok(); as r) {
        <div class="resultado ok">
          <app-icono class="grande" nombre="circle-check" [tamano]="46" [grosor]="1.8" />
          <div class="cuerpo"><strong>{{ r.mensaje }}</strong><span>{{ r.socio.nombres }} {{ r.socio.apellidos }} · Plan {{ r.plan }} · Vigente hasta {{ r.vigente_hasta | fecha }}</span></div>
        </div>
      }
      @if (error()) {
        <div class="resultado mal">
          <app-icono class="grande" nombre="circle-x" [tamano]="46" [grosor]="1.8" />
          <div class="cuerpo"><strong>Ingreso no permitido</strong><span>{{ error() }}</span></div>
        </div>
      }
    </div>

    <div class="card">
      <h2><app-icono nombre="clock" [tamano]="18" /> Asistencias de hoy ({{ lista().length }})</h2>
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Hora</th><th>Socio</th><th>Código</th><th>DNI</th><th>Vía</th></tr></thead>
          <tbody>
            @for (a of lista(); track a.id) {
              <tr>
                <td>{{ a.hora.slice(0, 5) }}</td>
                <td><div class="persona"><app-avatar [nombre]="(a.nombres ?? '') + ' ' + (a.apellidos ?? '')" [tamano]="32" />{{ a.nombres }} {{ a.apellidos }}</div></td>
                <td>{{ a.codigo }}</td><td>{{ a.dni }}</td>
                <td><span class="badge" [class.verde]="a.via === 'qr'" [class.gris]="a.via !== 'qr'">{{ a.via === 'qr' ? 'QR' : 'DNI' }}</span></td>
              </tr>
            } @empty { <tr><td colspan="5" class="vacio">Todavía no hay asistencias hoy.</td></tr> }
          </tbody>
        </table>
      </div>
    </div>

    @if (escaneoModal()) {
      <app-modal titulo="Escanear código QR" (cerrar)="detenerEscaneo()">
        <div class="qr-contenedor">
          <div id="qr-reader" style="width:100%; max-width:420px; margin:0 auto;"></div>
          @if (camaraError()) {
            <div class="qr-error">{{ camaraError() }}</div>
            <button class="btn btn-sm" type="button" (click)="reintentarCamara()"><app-icono nombre="refresh-cw" [tamano]="14" />Reintentar cámara</button>
          }
        </div>
        <p class="hint" style="text-align:center;margin-top:10px">Apunte la cámara al código QR del carné.</p>
      </app-modal>
    }`,
  styles: [`
    .qr-contenedor { display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .qr-error { color: var(--rojo); background: var(--rojo-bg); padding: 10px 14px; border-radius: 10px; font-size: 13px; text-align: center; max-width: 400px; }
  `],
})
export class AsistenciaPagina implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  fecha = hoy();
  valor = '';
  enviando = signal(false);
  ok = signal<RespuestaAsistencia | null>(null);
  error = signal('');
  lista = signal<Asistencia[]>([]);
  lector = signal<Html5Qrcode | null>(null);
  escaneoModal = signal(false);
  camaraError = signal<string | null>(null);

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

  abrirEscaneo() {
    this.camaraError.set(null);
    this.escaneoModal.set(true);
    setTimeout(() => this.iniciarLector(), 150);
  }
  iniciarLector() {
    const lector = new Html5Qrcode('qr-reader');
    lector.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: 250 },
      (texto) => { this.procesarCodigo(texto); },
      (err) => {
        // Si falla la cámara trasera, probar la frontal
        lector.start(
          { facingMode: 'user' },
          { fps: 10, qrbox: 250 },
          (texto) => { this.procesarCodigo(texto); },
          (err2) => {
            this.camaraError.set('No se pudo acceder a la cámara. Asegúrate de estar en https o localhost, y permite el uso de la cámara.');
            console.warn('QR error:', err2);
          },
        );
      },
    );
    this.lector.set(lector);
  }
  procesarCodigo(texto: string) { this.detenerEscaneo(); this.valor = texto; this.registrar(); }
  reintentarCamara() { this.camaraError.set(null); this.detenerEscaneo(); setTimeout(() => this.iniciarLector(), 100); }
  detenerEscaneo() { this.lector()?.stop().then(() => this.lector.set(null)); this.escaneoModal.set(false); }
}
