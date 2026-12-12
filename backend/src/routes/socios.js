const { Router } = require('express');
const { permitir } = require('../middleware/auth');
const { err, ahora, hoy, requerido, validarDni, validarEmail, validarTelefono, validarFecha } = require('../util');

const SQL_VIGENCIA = `(SELECT m.fecha_fin FROM membresias m WHERE m.socio_id = s.id AND m.estado = 'activa'
   AND m.fecha_inicio <= @hoy AND m.fecha_fin >= @hoy ORDER BY m.fecha_fin DESC LIMIT 1)`;

// RF01 y RF08: socios, historial de asistencia y de pagos
module.exports = (db) => {
  const r = Router();
  const gestion = permitir('admin', 'recepcion');

  r.get('/', (req, res) => {
    const q = `%${String(req.query.q || '').trim()}%`;
    const filas = db.prepare(`
      SELECT s.*, ${SQL_VIGENCIA} AS vigente_hasta
      FROM socios s
      WHERE (s.dni LIKE @q OR s.nombres LIKE @q OR s.apellidos LIKE @q OR s.codigo LIKE @q)
      ${req.query.estado ? 'AND s.estado = @estado' : ''}
      ORDER BY s.apellidos, s.nombres`).all({ q, hoy: hoy(), estado: req.query.estado });
    res.json(filas.map((s) => ({ ...s, membresia_vigente: !!s.vigente_hasta })));
  });

  r.get('/:id', (req, res) => {
    const s = db.prepare(`SELECT s.*, ${SQL_VIGENCIA} AS vigente_hasta FROM socios s WHERE s.id = @id`).get({ id: req.params.id, hoy: hoy() });
    if (!s) throw err(404, 'Socio no encontrado.');
    res.json({ ...s, membresia_vigente: !!s.vigente_hasta });
  });

  r.post('/', gestion, (req, res) => {
    const b = req.body;
    requerido(b, ['dni', 'nombres', 'apellidos']);
    validarDni(b.dni); validarEmail(b.email); validarTelefono(b.telefono);
    if (b.fecha_nacimiento) validarFecha(b.fecha_nacimiento, 'La fecha de nacimiento');
    if (db.prepare('SELECT 1 FROM socios WHERE dni = ?').get(b.dni)) throw err(409, 'Ya existe un socio registrado con ese DNI.');
    const info = db.prepare(`INSERT INTO socios (codigo,dni,nombres,apellidos,telefono,email,fecha_nacimiento,creado_en)
      VALUES ('PENDIENTE',?,?,?,?,?,?,?)`).run(b.dni, b.nombres.trim(), b.apellidos.trim(), b.telefono || null, b.email || null, b.fecha_nacimiento || null, ahora());
    // El código del socio (contenido del QR) se genera con su número
    const codigo = `SOC-${String(info.lastInsertRowid).padStart(6, '0')}`;
    db.prepare('UPDATE socios SET codigo = ? WHERE id = ?').run(codigo, info.lastInsertRowid);
    res.status(201).json(db.prepare('SELECT * FROM socios WHERE id = ?').get(info.lastInsertRowid));
  });

  r.put('/:id', gestion, (req, res) => {
    const s = db.prepare('SELECT * FROM socios WHERE id = ?').get(req.params.id);
    if (!s) throw err(404, 'Socio no encontrado.');
    const n = { ...s, ...req.body };
    validarDni(n.dni); validarEmail(n.email); validarTelefono(n.telefono);
    if (n.fecha_nacimiento) validarFecha(n.fecha_nacimiento, 'La fecha de nacimiento');
    if (!['activo', 'inactivo'].includes(n.estado)) throw err(400, 'El estado debe ser activo o inactivo.');
    const otro = db.prepare('SELECT id FROM socios WHERE dni = ? AND id <> ?').get(n.dni, s.id);
    if (otro) throw err(409, 'Ya existe otro socio con ese DNI.');
    db.prepare('UPDATE socios SET dni=?, nombres=?, apellidos=?, telefono=?, email=?, fecha_nacimiento=?, estado=? WHERE id=?')
      .run(n.dni, String(n.nombres).trim(), String(n.apellidos).trim(), n.telefono || null, n.email || null, n.fecha_nacimiento || null, n.estado, s.id);
    res.json(db.prepare('SELECT * FROM socios WHERE id = ?').get(s.id));
  });

  // Baja lógica: el socio pasa a inactivo y se conserva su historial
  r.delete('/:id', permitir('admin'), (req, res) => {
    const info = db.prepare("UPDATE socios SET estado = 'inactivo' WHERE id = ?").run(req.params.id);
    if (!info.changes) throw err(404, 'Socio no encontrado.');
    res.status(204).end();
  });

  // RF08: historial de asistencia y de pagos del socio
  r.get('/:id/historial', (req, res) => {
    const s = db.prepare('SELECT * FROM socios WHERE id = ?').get(req.params.id);
    if (!s) throw err(404, 'Socio no encontrado.');
    const membresias = db.prepare(`SELECT m.*, p.nombre AS plan FROM membresias m JOIN planes p ON p.id = m.plan_id
      WHERE m.socio_id = ? ORDER BY m.fecha_inicio DESC`).all(s.id);
    const pagos = db.prepare(`SELECT pg.*, p.nombre AS plan FROM pagos pg JOIN membresias m ON m.id = pg.membresia_id
      JOIN planes p ON p.id = m.plan_id WHERE m.socio_id = ? ORDER BY pg.fecha DESC, pg.id DESC`).all(s.id);
    const asistencias = db.prepare('SELECT fecha, hora, via FROM asistencias WHERE socio_id = ? ORDER BY fecha DESC').all(s.id);
    res.json({ socio: s, membresias, pagos, asistencias });
  });
  return r;
};
