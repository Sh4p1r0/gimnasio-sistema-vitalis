const { Router } = require('express');
const { permitir } = require('../middleware/auth');
const { err, ahora, hoy, sumarDias, requerido, validarFecha } = require('../util');
const { porVencer } = require('../consultas');

// RF02: membresías de los socios y sus vencimientos
module.exports = (db) => {
  const r = Router();
  const gestion = permitir('admin', 'recepcion');

  r.get('/por-vencer', (req, res) => {
    const dias = Number(req.query.dias ?? 7);
    if (!Number.isInteger(dias) || dias < 0 || dias > 365) throw err(400, 'Los días deben ser un número entre 0 y 365.');
    res.json(porVencer(db, dias));
  });

  r.get('/', (req, res) => {
    const cond = []; const par = {};
    if (req.query.socio_id) { cond.push('m.socio_id = @socio_id'); par.socio_id = req.query.socio_id; }
    if (req.query.estado) { cond.push('m.estado = @estado'); par.estado = req.query.estado; }
    res.json(db.prepare(`SELECT m.*, p.nombre AS plan, s.nombres, s.apellidos, s.dni FROM membresias m
      JOIN planes p ON p.id = m.plan_id JOIN socios s ON s.id = m.socio_id
      ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY m.fecha_inicio DESC, m.id DESC`).all(par));
  });

  // Nueva membresía o renovación. Queda pendiente de pago hasta registrar el pago.
  r.post('/', gestion, (req, res) => {
    requerido(req.body, ['socio_id', 'plan_id']);
    const socio = db.prepare('SELECT * FROM socios WHERE id = ?').get(req.body.socio_id);
    if (!socio) throw err(404, 'Socio no encontrado.');
    if (socio.estado !== 'activo') throw err(409, 'El socio está inactivo.');
    const plan = db.prepare('SELECT * FROM planes WHERE id = ? AND activo = 1').get(req.body.plan_id);
    if (!plan) throw err(404, 'Plan no encontrado o inactivo.');
    let inicio = req.body.fecha_inicio;
    if (inicio) {
      validarFecha(inicio, 'La fecha de inicio');
    } else {
      // Si ya tiene una membresía activa, la renovación empieza al día siguiente de que termine
      const ult = db.prepare("SELECT MAX(fecha_fin) f FROM membresias WHERE socio_id = ? AND estado = 'activa'").get(socio.id).f;
      inicio = ult && ult >= hoy() ? sumarDias(ult, 1) : hoy();
    }
    const fin = sumarDias(inicio, plan.duracion_dias - 1);
    const info = db.prepare(`INSERT INTO membresias (socio_id,plan_id,fecha_inicio,fecha_fin,precio,creado_en) VALUES (?,?,?,?,?,?)`)
      .run(socio.id, plan.id, inicio, fin, plan.precio, ahora());
    res.status(201).json(db.prepare('SELECT * FROM membresias WHERE id = ?').get(info.lastInsertRowid));
  });

  // Solo se puede anular una membresía que aún no se pagó
  r.post('/:id/anular', gestion, (req, res) => {
    const m = db.prepare('SELECT * FROM membresias WHERE id = ?').get(req.params.id);
    if (!m) throw err(404, 'Membresía no encontrada.');
    if (m.estado !== 'pendiente_pago') throw err(409, 'Solo se puede anular una membresía pendiente de pago.');
    db.prepare("UPDATE membresias SET estado = 'anulada' WHERE id = ?").run(m.id);
    res.json(db.prepare('SELECT * FROM membresias WHERE id = ?').get(m.id));
  });
  return r;
};
