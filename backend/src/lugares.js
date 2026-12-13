const { err } = require('./util');

// Se ejecuta dentro de la transacción inmediata de reserva.
function asignarLugar(db, claseId, solicitado) {
  const clase = db.prepare('SELECT cupo FROM clases_grupales WHERE id=? AND activa=1').get(claseId);
  if (!clase) throw err(409, 'La clase ya no está disponible.');
  const ocupados = new Set(db.prepare("SELECT lugar FROM reservas_clases WHERE clase_id=? AND estado='reservada'").all(claseId).map(r => r.lugar));
  if (solicitado !== undefined) {
    if (!Number.isInteger(solicitado) || solicitado < 1 || solicitado > clase.cupo)
      throw err(400, 'Elige un lugar válido dentro del aforo.');
    if (ocupados.has(solicitado)) throw err(409, 'Ese lugar ya fue reservado. Elige otro.');
    return solicitado;
  }
  for (let n = 1; n <= clase.cupo; n++) if (!ocupados.has(n)) return n;
  throw err(409, 'La clase ya está llena.');
}
module.exports = { asignarLugar };
