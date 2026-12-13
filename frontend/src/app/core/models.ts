export type Rol = 'admin' | 'recepcion' | 'entrenador';
export interface Usuario { id: number; nombre: string; email: string; rol: Rol; activo?: number; }
export interface Socio {
  id: number; codigo: string; dni: string; nombres: string; apellidos: string;
  telefono: string | null; email: string | null; fecha_nacimiento: string | null;
  estado: 'activo' | 'inactivo'; vigente_hasta?: string | null; membresia_vigente?: boolean;
}
export interface Plan { id: number; nombre: string; duracion_dias: number; precio: number; activo: number; }
export interface Membresia {
  id: number; socio_id: number; plan_id: number; fecha_inicio: string; fecha_fin: string; precio: number;
  estado: 'pendiente_pago' | 'activa' | 'anulada'; plan?: string; nombres?: string; apellidos?: string; dni?: string;
}
export interface Pago {
  id: number; membresia_id: number; monto: number; metodo: string; comprobante: string; fecha: string;
  plan?: string; dni?: string; nombres?: string; apellidos?: string; fecha_inicio?: string; fecha_fin?: string;
}
export interface Asistencia { id?: number; fecha: string; hora: string; via: string; socio_id?: number; codigo?: string; dni?: string; nombres?: string; apellidos?: string; }
export interface Historial { socio: Socio; membresias: Membresia[]; pagos: Pago[]; asistencias: Asistencia[]; }
export interface PorVencer { membresia_id: number; fecha_fin: string; plan: string; socio_id: number; codigo: string; dni: string; nombres: string; apellidos: string; email: string | null; telefono: string | null; }
export interface Aviso { id: number; nombres: string; apellidos: string; destino: string; asunto: string; mensaje: string; creado_en: string; }
export interface RespuestaAsistencia { mensaje: string; plan: string; vigente_hasta: string; hora: string; socio: { nombres: string; apellidos: string; dni: string; codigo: string }; }
export interface Ingresos { desde: string; hasta: string; agrupar: string; total: number; por_periodo: { periodo: string; pagos: number; total: number }[]; por_metodo: { metodo: string; pagos: number; total: number }[]; }
export interface Vencimientos { dias: number; por_vencer: PorVencer[]; vencidos: { id: number; codigo: string; dni: string; nombres: string; apellidos: string; telefono: string | null; vencio_el: string }[]; }

export interface Clase {
  ocupados?: number[];
  id: number; nombre: string; tipo: string; fecha: string; hora: string; duracion_min: number;
  sala: string; cupo: number; instructor: string | null; activa: number; reservados: number;
  cupos_disponibles: number; llena: boolean; creado_en?: string;
}
export interface ReservaClase {
  lugar: number;
  id?: number; reserva_id?: number; clase_id: number; socio_id?: number; estado: 'reservada' | 'cancelada';
  nombre?: string; tipo?: string; fecha: string; hora: string; duracion_min: number; sala: string;
  instructor?: string | null; dni?: string; codigo?: string; nombres?: string; apellidos?: string; puede_cancelar?: boolean;
}
export interface FilaReservaClase { lugar: number; id: number; estado: string; creado_en: string; fecha: string; hora: string; codigo: string; dni: string; nombres: string; apellidos: string; puede_cancelar: boolean; }
