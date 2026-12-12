import { Icono } from './icono';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { Membresia, Pago } from '../core/models';
import { Modal } from './modal';
import { FechaPipe, MetodoPipe, SolesPipe } from './pipes';

@Component({
  selector: 'app-pago-modal',
  imports: [FormsModule, Modal, SolesPipe, FechaPipe, MetodoPipe, Icono],
  template: `
    <app-modal [titulo]="comprobante() ? 'Comprobante de pago' : 'Registrar pago'" (cerrar)="terminar()">
      @if (comprobante(); as c) {
        <div class="comprobante">
          <div class="sello"><app-icono nombre="circle-check" [tamano]="44" [grosor]="1.8" /></div>
          <p class="muted">Pago aprobado · Comprobante</p>
          <p class="big">{{ c.comprobante }}</p>
          <dl>
            <dt>Socio</dt><dd>{{ c.nombres }} {{ c.apellidos }} (DNI {{ c.dni }})</dd>
            <dt>Plan</dt><dd>{{ c.plan }}</dd>
            <dt>Vigencia</dt><dd>{{ c.fecha_inicio | fecha }} al {{ c.fecha_fin | fecha }}</dd>
            <dt>Método</dt><dd>{{ c.metodo | metodo }}</dd>
            <dt>Fecha de pago</dt><dd>{{ c.fecha | fecha }}</dd>
            <dt>Total pagado</dt><dd><strong>{{ c.monto | soles }}</strong></dd>
          </dl>
        </div>
        <div class="acciones">
          <button class="btn" type="button" (click)="imprimir()"><app-icono nombre="printer" [tamano]="18" />Imprimir</button>
          <button class="btn btn-primary" type="button" (click)="terminar()"><app-icono nombre="check" [tamano]="18" />Listo</button>
        </div>
      } @else {
        <p>
          <strong>{{ m().nombres }} {{ m().apellidos }}</strong><br />
          <span class="muted">Plan {{ m().plan }} · {{ m().fecha_inicio | fecha }} al {{ m().fecha_fin | fecha }}</span>
        </p>
        <p class="total">Total a pagar: <strong>{{ m().precio | soles }}</strong></p>
        <label>Método de pago
          <select name="metodo" [(ngModel)]="metodo">
            <option value="efectivo">Efectivo</option>
            <option value="yape_plin">Yape / Plin</option>
            <option value="tarjeta">Tarjeta (POS)</option>
            <option value="en_linea">En línea (pasarela simulada)</option>
          </select>
        </label>
        @if (metodo === 'en_linea') {
          <label>Número de tarjeta (16 dígitos)
            <input name="tarjeta" [(ngModel)]="tarjeta" maxlength="19" placeholder="4111 1111 1111 1111" inputmode="numeric" />
          </label>
          <p class="hint">Pasarela simulada: aprueba cualquier tarjeta, salvo las que terminan en 0002.</p>
        }
        <div class="acciones">
          <button class="btn" type="button" (click)="cerrar.emit()">Cancelar</button>
          <button class="btn btn-primary" type="button" [disabled]="enviando()" (click)="pagar()">
            <app-icono nombre="banknote" [tamano]="18" />{{ enviando() ? 'Procesando…' : 'Confirmar pago' }}
          </button>
        </div>
      }
    </app-modal>`,
})
export class PagoModal {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  m = input.required<Membresia>();
  cerrar = output<void>();
  pagado = output<Pago>();
  metodo = 'efectivo';
  tarjeta = '';
  enviando = signal(false);
  comprobante = signal<Pago | null>(null);

  pagar() {
    this.enviando.set(true);
    const m = this.m();
    this.api.registrarPago({ membresia_id: m.id, monto: m.precio, metodo: this.metodo, tarjeta: this.metodo === 'en_linea' ? this.tarjeta : undefined }).subscribe({
      next: (p) => { this.enviando.set(false); this.comprobante.set(p); this.toast.ok(`Pago registrado: ${p.comprobante}`); this.pagado.emit(p); },
      error: (e) => { this.enviando.set(false); this.toast.error(e); },
    });
  }
  imprimir() { window.print(); }
  terminar() { this.cerrar.emit(); }
}
