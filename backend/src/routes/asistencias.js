const { Router } = require('express');
const { err, ahora, hoy, validarFecha } = require('../util');
const { membresiaVigente } = require('../consultas');

// RF03: asistencia por DNI o código QR (el QR contiene el código del socio)
module.exports = (db) => {
  const r = Router();

  r.post('/', (req, res) => {
    const { dni, codigo } = req.body;
    if (!dni && !codigo) throw err(400, 'Indica el DNI o el código QR del socio.');
    const socio = codigo
      ? db.prepare('SELECT * FROM socios WHERE codigo = ?').get(String(codigo).trim().toUpperCase())
      : db.prepare('SELECT * FROM socios WHERE dni = ?').get(String(dni).trim());
    if (!socio) throw err(404, 'No se encontró al socio.');
    if (socio.estado !== 'activo') throw err(403, 'El socio está inactivo.');
    const fecha = hoy();
    const m = membresiaVigente(db, socio.id, fecha);
    if (!m) throw err(403, 'El socio no tiene una membresía vigente y pagada.');
    if (db.prepare('SELECT 1 FROM asistencias WHERE socio_id = ? AND fecha = ?').get(socio.id, fecha)) throw err(409, 'La asistencia de hoy ya fue registrada.');
    const hora = ahora().slice(11);
    db.prepare('INSERT INTO asistencias (socio_id,fecha,hora,via,registrado_por) VALUES (?,?,?,?,?)')
      .run(socio.id, fecha, hora, codigo ? 'qr' : 'dni', req.usuario.id);
    res.status(201).json({
      mensaje: `Bienvenido, ${socio.nombres}.`,
      socio: { id: socio.id, codigo: socio.codigo, dni: socio.dni, nombres: socio.nombres, apellidos: socio.apellidos },
      plan: m.plan, vigente_hasta: m.fecha_fin, fecha, hora,
    });
  });

  r.get('/', (req, res) => {
    const fecha = req.query.fecha || hoy();
    validarFecha(fecha);
    res.json(db.prepare(`SELECT a.id, a.fecha, a.hora, a.via, s.id AS socio_id, s.codigo, s.dni, s.nombres, s.apellidos
      FROM asistencias a JOIN socios s ON s.id = a.socio_id WHERE a.fecha = ? ORDER BY a.hora DESC`).all(fecha));
  });
  return r;
};
