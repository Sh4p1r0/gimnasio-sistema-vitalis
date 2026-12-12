import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ThemeService } from '../core/theme.service';
import { Rol } from '../core/models';
import { Avatar } from '../shared/avatar';
import { Icono } from '../shared/icono';

const MENU: { ruta: string; texto: string; icono: string; roles: Rol[] }[] = [
  { ruta: '/inicio', texto: 'Inicio', icono: 'layout-dashboard', roles: ['admin', 'recepcion', 'entrenador'] },
  { ruta: '/socios', texto: 'Socios', icono: 'users', roles: ['admin', 'recepcion', 'entrenador'] },
  { ruta: '/asistencia', texto: 'Asistencia', icono: 'scan-line', roles: ['admin', 'recepcion', 'entrenador'] },
  { ruta: '/clases', texto: 'Clases y reservas', icono: 'calendar-clock', roles: ['admin', 'recepcion', 'entrenador'] },
  { ruta: '/recepcion', texto: 'Recepción', icono: 'id-card', roles: ['admin', 'recepcion'] },
  { ruta: '/pagos', texto: 'Pagos', icono: 'credit-card', roles: ['admin', 'recepcion'] },
  { ruta: '/planes', texto: 'Planes', icono: 'ticket', roles: ['admin', 'recepcion', 'entrenador'] },
  { ruta: '/reportes', texto: 'Reportes', icono: 'chart-column', roles: ['admin', 'recepcion'] },
  { ruta: '/usuarios', texto: 'Usuarios', icono: 'shield-user', roles: ['admin'] },
];
const ROLES: Record<Rol, string> = { admin: 'Administrador', recepcion: 'Recepción', entrenador: 'Entrenador' };

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono, Avatar],
  template: `
    <div class="app">
      <aside class="sidebar">
        <div class="marca">
          <span class="marca-logo"><app-icono nombre="dumbbell" [tamano]="22" /></span>
          <span><strong>Gimnasio</strong><small>Gestión de socios</small></span>
        </div>
        <nav class="nav" aria-label="Principal">
          @for (i of menu(); track i.ruta) {
            <a [routerLink]="i.ruta" routerLinkActive="activo"><app-icono [nombre]="i.icono" [tamano]="20" /><span>{{ i.texto }}</span></a>
          }
        </nav>
        <div class="sidebar-pie">Sistema de gestión · v1.0</div>
      </aside>

      <div class="principal">
        <header class="topbar">
          <span class="marca-movil"><span class="marca-logo"><app-icono nombre="dumbbell" [tamano]="18" /></span>Gimnasio</span>
          <span class="saludo">Hola, <strong>{{ auth.usuario()?.nombre }}</strong></span>
          <div class="topbar-der">
            <button type="button" class="tema-btn" (click)="tema.alternar()" [attr.aria-label]="tema.tema() === 'oscuro' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'" [title]="tema.tema() === 'oscuro' ? 'Tema claro' : 'Tema oscuro'">
              <app-icono class="i-luna" nombre="moon" /><app-icono class="i-sol" nombre="sun" />
            </button>
            <div class="chip-usuario">
              <app-avatar [nombre]="auth.usuario()?.nombre ?? '?'" [tamano]="32" />
              <span class="txt"><strong>{{ auth.usuario()?.nombre }}</strong><small>{{ rol() }}</small></span>
            </div>
            <button type="button" class="btn-icono" (click)="auth.logout()" aria-label="Cerrar sesión" title="Cerrar sesión"><app-icono nombre="log-out" /></button>
          </div>
        </header>
        <main class="contenido"><router-outlet /></main>
      </div>
    </div>`,
})
export class Shell {
  auth = inject(AuthService);
  tema = inject(ThemeService);
  menu() { return MENU.filter((i) => this.auth.tieneRol(...i.roles)); }
  rol() { const u = this.auth.usuario(); return u ? ROLES[u.rol] : ''; }
}
