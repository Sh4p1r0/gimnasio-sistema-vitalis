// Utilidades de fechas y validación
const ZONA = 'America/Lima';

function hoy() {
  return new Date().toLocaleDateString('en-CA', { timeZone: ZONA }); // YYYY-MM-DD
}
function sumarDias(fecha, dias) {
  const [y, m, d] = fecha.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}
function ahora() {
  const f = new Date();
  const fecha = f.toLocaleDateString('en-CA', { timeZone: ZONA });
  const hora = f.toLocaleTimeString('en-GB', { timeZone: ZONA });
  return `${fecha} ${hora}`;
}

class ErrorHttp extends Error {
  constructor(estado, mensaje) { super(mensaje); this.estado = estado; }
}
const err = (estado, mensaje) => new ErrorHttp(estado, mensaje);

function requerido(obj, campos) {
  const faltan = campos.filter((c) => obj[c] === undefined || obj[c] === null || String(obj[c]).trim() === '');
  if (faltan.length) throw err(400, `Faltan campos obligatorios: ${faltan.join(', ')}.`);
}
function validarDni(dni) {
  if (!/^\d{8}$/.test(String(dni))) throw err(400, 'El DNI debe tener 8 dígitos.');
}
function validarEmail(email) {
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw err(400, 'El correo electrónico no es válido.');
}
function validarTelefono(tel) {
  if (tel && !/^\d{9}$/.test(String(tel))) throw err(400, 'El teléfono debe tener 9 dígitos.');
}
function validarFecha(f, nombre = 'La fecha') {
  const texto = String(f);
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(texto) && (() => {
    const [y, m, d] = texto.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    // Comprueba que la fecha exista (por ejemplo, rechaza el 30 de febrero)
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  })();
  if (!ok) throw err(400, `${nombre} debe ser una fecha válida con el formato AAAA-MM-DD.`);
}
module.exports = { hoy, sumarDias, ahora, err, ErrorHttp, requerido, validarDni, validarEmail, validarTelefono, validarFecha };
