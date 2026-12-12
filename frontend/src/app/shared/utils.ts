export const METODOS: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta (POS)', yape_plin: 'Yape / Plin', en_linea: 'En línea' };

// Fecha de hoy en la zona horaria de Lima, con formato AAAA-MM-DD
export function hoy(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
}
export function primerDiaMes(): string { return hoy().slice(0, 8) + '01'; }

// Descarga una lista de filas como archivo CSV (se abre en Excel)
export function descargarCsv(nombre: string, filas: Record<string, string | number | null | undefined>[]) {
  if (!filas.length) return;
  const cols = Object.keys(filas[0]);
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const texto = [cols.map(esc).join(','), ...filas.map((f) => cols.map((c) => esc(f[c])).join(','))].join('\r\n');
  const blob = new Blob(['\ufeff' + texto], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${nombre}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
