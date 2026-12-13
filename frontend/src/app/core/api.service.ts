import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Asistencia, Aviso, Historial, Ingresos, Membresia, Pago, Plan, PorVencer, RespuestaAsistencia, Socio, Usuario, Vencimientos, Clase, ReservaClase, FilaReservaClase } from './models';

const B = '/api';
const params = (o: Record<string, string | number | undefined | null>) => {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
  return p;
};

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  // Socios
  socios(q = '', estado = '') { return this.http.get<Socio[]>(`${B}/socios`, { params: params({ q, estado }) }); }
  socio(id: number) { return this.http.get<Socio>(`${B}/socios/${id}`); }
  crearSocio(d: Partial<Socio>) { return this.http.post<Socio>(`${B}/socios`, d); }
  editarSocio(id: number, d: Partial<Socio>) { return this.http.put<Socio>(`${B}/socios/${id}`, d); }
  bajaSocio(id: number) { return this.http.delete<void>(`${B}/socios/${id}`); }
  historial(id: number) { return this.http.get<Historial>(`${B}/socios/${id}/historial`); }

  // Planes y membresías
  planes(todos = false) { return this.http.get<Plan[]>(`${B}/planes`, { params: params({ todos: todos ? 1 : '' }) }); }
  crearPlan(d: Partial<Plan>) { return this.http.post<Plan>(`${B}/planes`, d); }
  editarPlan(id: number, d: Partial<Plan>) { return this.http.put<Plan>(`${B}/planes/${id}`, d); }
  membresias(f: { socio_id?: number; estado?: string } = {}) { return this.http.get<Membresia[]>(`${B}/membresias`, { params: params(f) }); }
  crearMembresia(d: { socio_id: number; plan_id: number; fecha_inicio?: string }) { return this.http.post<Membresia>(`${B}/membresias`, d); }
  anularMembresia(id: number) { return this.http.post<Membresia>(`${B}/membresias/${id}/anular`, {}); }
  porVencer(dias = 7) { return this.http.get<PorVencer[]>(`${B}/membresias/por-vencer`, { params: params({ dias }) }); }

  // Pagos
  pagos(f: { desde?: string; hasta?: string } = {}) { return this.http.get<Pago[]>(`${B}/pagos`, { params: params(f) }); }
  registrarPago(d: { membresia_id: number; monto: number; metodo: string; tarjeta?: string }) { return this.http.post<Pago>(`${B}/pagos`, d); }

  // Asistencia
  asistencias(fecha?: string) { return this.http.get<Asistencia[]>(`${B}/asistencias`, { params: params({ fecha }) }); }
  registrarAsistencia(d: { dni?: string; codigo?: string }) { return this.http.post<RespuestaAsistencia>(`${B}/asistencias`, d); }

  // Reportes y avisos
  sociosActivos() { return this.http.get<{ fecha: string; total: number; socios: { id: number; codigo: string; dni: string; nombres: string; apellidos: string; plan: string; vigente_hasta: string }[] }>(`${B}/reportes/socios-activos`); }
  vencimientos(dias = 7) { return this.http.get<Vencimientos>(`${B}/reportes/vencimientos`, { params: params({ dias }) }); }
  ingresos(f: { desde?: string; hasta?: string; agrupar?: string }) { return this.http.get<Ingresos>(`${B}/reportes/ingresos`, { params: params(f) }); }
  generarAvisos(dias: number) { return this.http.post<{ generados: number; ya_enviados: number; sin_correo: number }>(`${B}/avisos/vencimientos`, { dias }); }
  avisos() { return this.http.get<Aviso[]>(`${B}/avisos`); }

  // Clases grupales y reservas
  clases(f: { desde?: string; hasta?: string; todos?: boolean } = {}) {
    return this.http.get<Clase[]>(`${B}/clases`, { params: params({ desde: f.desde, hasta: f.hasta, todos: f.todos ? 1 : '' }) });
  }
  crearClase(d: Partial<Clase>) { return this.http.post<Clase>(`${B}/clases`, d); }
  editarClase(id: number, d: Partial<Clase>) { return this.http.put<Clase>(`${B}/clases/${id}`, d); }
  reservasClase(id: number) { return this.http.get<FilaReservaClase[]>(`${B}/clases/${id}/reservas`); }
  reservarClase(id: number, d: { dni: string; codigo: string }) { return this.http.post<{ mensaje: string; reserva_id: number; clase: string; fecha: string; hora: string }>(`${B}/clases/${id}/reservas`, d); }
  misReservas(dni: string, codigo: string) {
    return this.http.get<ReservaClase[]>(`${B}/clases/mis-reservas`, { params: params({ dni, codigo }) });
  }
  cancelarReserva(id: number, d: { dni: string; codigo: string }) {
    return this.http.post<{ mensaje: string }>(`${B}/clases/${id}/cancelar`, d);
  }


  // Portal público del socio (no requiere sesión de administración)
  portalClases(f: { desde?: string; hasta?: string } = {}) {
    return this.http.get<Clase[]>(`${B}/portal-clases`, { params: params({ desde: f.desde, hasta: f.hasta }) });
  }
  portalReservarClase(id: number, d: { lugar: number; dni: string; codigo: string }) {
    return this.http.post<{ mensaje: string; reserva_id: number; clase: string; fecha: string; hora: string }>(`${B}/portal-clases/${id}/reservas`, d);
  }
  portalMisReservas(dni: string, codigo: string) {
    return this.http.get<ReservaClase[]>(`${B}/portal-clases/mis-reservas`, { params: params({ dni, codigo }) });
  }
  portalCancelarReserva(id: number, d: { dni: string; codigo: string }) {
    return this.http.post<{ mensaje: string }>(`${B}/portal-clases/${id}/cancelar`, d);
  }

  // Usuarios
  usuarios() { return this.http.get<Usuario[]>(`${B}/usuarios`); }
  crearUsuario(d: Record<string, unknown>) { return this.http.post<Usuario>(`${B}/usuarios`, d); }
  editarUsuario(id: number, d: Record<string, unknown>) { return this.http.put<Usuario>(`${B}/usuarios/${id}`, d); }
}
