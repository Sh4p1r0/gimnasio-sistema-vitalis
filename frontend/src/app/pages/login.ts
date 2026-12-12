import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ThemeService } from '../core/theme.service';
import { Icono } from '../shared/icono';

@Component({
  selector: 'app-login',
  imports: [FormsModule, Icono, RouterLink],
  template: `
    <div class="login">
      <section class="login-hero">
        <div class="marca">
          <span class="marca-logo"><app-icono nombre="dumbbell" [tamano]="24" /></span>
          <span><strong>Gimnasio</strong><small>Sistema de gestión de socios</small></span>
        </div>
        <div>
          <h2>Menos cuadernos, <span>más entrenamiento</span>.</h2>
          <ul>
            <li><app-icono nombre="id-card" /> Socios y membresías en un solo lugar</li>
            <li><app-icono nombre="scan-line" /> Asistencia por DNI o código QR</li>
            <li><app-icono nombre="receipt-text" /> Pagos con comprobante al instante</li>
            <li><app-icono nombre="chart-column" /> Reportes de ingresos y vencimientos</li>
          </ul>
        </div>
        <small style="color:#8f9db2;position:relative;z-index:1">Proyecto de gestión de proyectos · UTP</small>
      </section>

      <section class="login-lado">
        <button type="button" class="tema-btn login-tema" (click)="tema.alternar()" aria-label="Cambiar tema">
          <app-icono class="i-luna" nombre="moon" /><app-icono class="i-sol" nombre="sun" />
        </button>
        <form class="login-card" (ngSubmit)="entrar()">
          <h1>Bienvenido</h1>
          <p class="muted">Inicia sesión para administrar el gimnasio.</p>
          <label>Correo electrónico
            <span class="campo"><app-icono nombre="mail" [tamano]="18" /><input name="email" type="email" [(ngModel)]="email" autocomplete="username" placeholder="correo&#64;gimnasio.pe" required /></span>
          </label>
          <label>Contraseña
            <span class="campo"><app-icono nombre="lock" [tamano]="18" /><input name="password" type="password" [(ngModel)]="password" autocomplete="current-password" placeholder="••••••••" required /></span>
          </label>
          @if (error()) { <p class="error-msg"><app-icono nombre="circle-alert" [tamano]="16" />{{ error() }}</p> }
          <button class="btn btn-primary btn-block btn-grande" type="submit" [disabled]="cargando()">{{ cargando() ? 'Ingresando…' : 'Ingresar' }}</button>
          <div class="credenciales">Prueba con <strong>admin&#64;gimnasio.pe</strong> y la contraseña <strong>Admin123!</strong></div>
          <a routerLink="/portal-clases" style="display:block;text-align:center;margin-top:14px;color:var(--acento);font-weight:650">¿Eres socio? Reserva tu clase aquí</a>
        </form>
      </section>
    </div>`,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  tema = inject(ThemeService);
  email = '';
  password = '';
  error = signal('');
  cargando = signal(false);

  entrar() {
    this.error.set('');
    this.cargando.set(true);
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: () => this.router.navigate(['/inicio']),
      error: (e) => {
        this.cargando.set(false);
        this.error.set(e.error?.error ?? 'No se pudo conectar con el servidor. Verifica que la API esté encendida.');
      },
    });
  }
}
