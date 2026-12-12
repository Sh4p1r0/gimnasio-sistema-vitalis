import { Routes } from '@angular/router';
import { authGuard, rolGuard } from './core/guards';
import { Shell } from './layout/shell';
import { Login } from './pages/login';
import { Dashboard } from './pages/dashboard';
import { Socios } from './pages/socios';
import { SocioDetalle } from './pages/socio-detalle';
import { AsistenciaPagina } from './pages/asistencia';
import { Recepcion } from './pages/recepcion';
import { Pagos } from './pages/pagos';
import { Planes } from './pages/planes';
import { Reportes } from './pages/reportes';
import { Usuarios } from './pages/usuarios';
import { Clases } from './pages/clases';
import { PortalSocio } from './pages/portal-socio';

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Iniciar sesión · Gimnasio' },
  // Portal público: el socio entra con DNI y código de carné, sin cuenta administrativa.
  { path: 'portal-clases', component: PortalSocio, title: 'Portal del socio · Vitalis Fitness' },
  {
    path: '', component: Shell, canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', component: Dashboard, title: 'Inicio · Gimnasio' },
      { path: 'socios', component: Socios, title: 'Socios · Gimnasio' },
      { path: 'socios/:id', component: SocioDetalle, title: 'Socio · Gimnasio' },
      { path: 'asistencia', component: AsistenciaPagina, title: 'Asistencia · Gimnasio' },
      { path: 'clases', component: Clases, title: 'Clases y reservas · Gimnasio' },
      { path: 'recepcion', component: Recepcion, canActivate: [rolGuard('admin', 'recepcion')], title: 'Recepción · Gimnasio' },
      { path: 'pagos', component: Pagos, canActivate: [rolGuard('admin', 'recepcion')], title: 'Pagos · Gimnasio' },
      { path: 'planes', component: Planes, title: 'Planes · Gimnasio' },
      { path: 'reportes', component: Reportes, canActivate: [rolGuard('admin', 'recepcion')], title: 'Reportes · Gimnasio' },
      { path: 'usuarios', component: Usuarios, canActivate: [rolGuard('admin')], title: 'Usuarios · Gimnasio' },
    ],
  },
  { path: '**', redirectTo: '' },
];
