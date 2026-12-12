const { Router } = require('express');
const { permitir } = require('../middleware/auth');
const { err, ahora, hoy, requerido, validarFecha } = require('../util');
const METODOS = ['efectivo', 'tarjeta', 'yape_plin', 'en_linea'];

// RF04: pagos presenciales y en línea (la pasarela es simulada) con comprobante
module.exports = (db) => {
  const r = Router();
  const gestion = permitir('admin', 'recepcion');

  const detalle = (id) => db.prepare(`SELECT pg.*, m.fecha_inicio, m.fecha_fin, p.nombre AS plan,
      s.id AS socio_id, s.codigo, s.dni, s.nombres, s.apellidos
    FROM pagos pg JOIN membresias m ON m.id = pg.membresia_id JOIN planes p ON p.id = m.plan_id
    JOIN socios s ON s.id = m.socio_id WHERE pg.id = ?`).get(id);

  r.post('/', gestion, (req, res) => {
    requerido(req.body, ['membresia_id', 'monto', 'metodo']);
    if (!METODOS.includes(req.body.metodo)) throw err(400, `El método de pago debe ser: ${METODOS.join(', ')}.`);
    const m = db.prepare('SELECT * FROM membresias WHERE id = ?').get(req.body.membresia_id);
    if (!m) throw err(404, 'Membresía no encontrada.');
    if (m.estado !== 'pendiente_pago') throw err(409, 'Esta membresía ya fue pagada o fue anulada.');
    if (Math.abs(Number(req.body.monto) - m.precio) > 0.001) throw err(400, `El monto debe ser S/ ${m.precio.toFixed(2)}.`);

    if (req.body.metodo === 'en_linea') {
      // Pasarela simulada: se aprueba cualquier tarjeta de 16 dígitos, salvo las que terminan en 0002
      const t = String(req.body.tarjeta || '').replace(/\s/g, '');
      if (!/^\d{16}$/.test(t)) throw err(400, 'Para pagar en línea ingresa una tarjeta de 16 dígitos.');
      if (t.endsWith('0002')) throw err(402, 'La pasarela de pagos (simulada) rechazó la tarjeta.');
    }

    const registrar = db.transaction(() => {
      const sig = db.prepare('SELECT COALESCE(MAX(id),0)+1 n FROM pagos').get().n;
      const comprobante = `B001-${String(sig).padStart(6, '0')}`;
      const info = db.prepare('INSERT INTO pagos (membresia_id,monto,metodo,comprobante,registrado_por,fecha) VALUES (?,?,?,?,?,?)')
        .run(m.id, m.precio, req.body.metodo, comprobante, req.usuario.id, hoy());
      db.prepare("UPDATE membresias SET estado = 'activa' WHERE id = ?").run(m.id);
      return info.lastInsertRowid;
    });
    res.status(201).json(detalle(registrar()));
  });

  r.get('/', (req, res) => {
    const cond = []; const par = {};
    if (req.query.desde) { validarFecha(req.query.desde, 'La fecha desde'); cond.push('pg.fecha >= @desde'); par.desde = req.query.desde; }
    if (req.query.hasta) { validarFecha(req.query.hasta, 'La fecha hasta'); cond.push('pg.fecha <= @hasta'); par.hasta = req.query.hasta; }
    if (req.query.socio_id) { cond.push('s.id = @socio_id'); par.socio_id = req.query.socio_id; }
    res.json(db.prepare(`SELECT pg.*, p.nombre AS plan, s.dni, s.nombres, s.apellidos FROM pagos pg
      JOIN membresias m ON m.id = pg.membresia_id JOIN planes p ON p.id = m.plan_id JOIN socios s ON s.id = m.socio_id
      ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY pg.fecha DESC, pg.id DESC`).all(par));
  });

  r.get('/:id', (req, res) => {
    const d = detalle(req.params.id);
    if (!d) throw err(404, 'Pago no encontrado.');
    res.json(d);
  });
  return r;
};
