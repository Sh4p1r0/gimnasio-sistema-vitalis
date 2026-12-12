const { Router } = require('express');
const { err, hoy, sumarDias, validarFecha } = require('../util');
const { porVencer } = require('../consultas');

// RF06: reportes de socios activos, vencimientos e ingresos
module.exports = (db) => {
  const r = Router();

  r.get('/socios-activos', (_req, res) => {
    const filas = db.prepare(`
      SELECT s.id, s.codigo, s.dni, s.nombres, s.apellidos, p.nombre AS plan, m.fecha_fin AS vigente_hasta
      FROM socios s JOIN membresias m ON m.socio_id = s.id AND m.estado = 'activa' AND m.fecha_inicio <= @hoy AND m.fecha_fin >= @hoy
      JOIN planes p ON p.id = m.plan_id
      WHERE s.estado = 'activo'
        AND m.fecha_fin = (SELECT MAX(x.fecha_fin) FROM membresias x WHERE x.socio_id = s.id AND x.estado = 'activa' AND x.fecha_inicio <= @hoy AND x.fecha_fin >= @hoy)
      ORDER BY s.apellidos, s.nombres`).all({ hoy: hoy() });
    res.json({ fecha: hoy(), total: filas.length, socios: filas });
  });

  r.get('/vencimientos', (req, res) => {
    const dias = Number(req.query.dias ?? 7);
    if (!Number.isInteger(dias) || dias < 0 || dias > 365) throw err(400, 'Los días deben ser un número entre 0 y 365.');
    const proximos = porVencer(db, dias);
    // Socios activos que ya no tienen una membresía vigente
    const vencidos = db.prepare(`
      SELECT s.id, s.codigo, s.dni, s.nombres, s.apellidos, s.telefono, MAX(m.fecha_fin) AS vencio_el
      FROM socios s JOIN membresias m ON m.socio_id = s.id AND m.estado = 'activa'
      WHERE s.estado = 'activo'
        AND NOT EXISTS (SELECT 1 FROM membresias x WHERE x.socio_id = s.id AND x.estado = 'activa' AND x.fecha_fin >= @hoy)
      GROUP BY s.id ORDER BY vencio_el DESC`).all({ hoy: hoy() });
    res.json({ dias, por_vencer: proximos, vencidos });
  });

  r.get('/ingresos', (req, res) => {
    const hasta = req.query.hasta || hoy();
    const desde = req.query.desde || `${hoy().slice(0, 8)}01`;
    validarFecha(desde, 'La fecha desde'); validarFecha(hasta, 'La fecha hasta');
    if (desde > hasta) throw err(400, 'La fecha desde no puede ser posterior a la fecha hasta.');
    const agrupar = req.query.agrupar === 'mes' ? 'mes' : 'dia';
    const clave = agrupar === 'mes' ? 'substr(fecha,1,7)' : 'fecha';
    const detalle = db.prepare(`SELECT ${clave} AS periodo, COUNT(*) AS pagos, ROUND(SUM(monto),2) AS total
      FROM pagos WHERE fecha BETWEEN ? AND ? GROUP BY periodo ORDER BY periodo`).all(desde, hasta);
    const porMetodo = db.prepare(`SELECT metodo, COUNT(*) AS pagos, ROUND(SUM(monto),2) AS total
      FROM pagos WHERE fecha BETWEEN ? AND ? GROUP BY metodo ORDER BY total DESC`).all(desde, hasta);
    const total = Math.round(detalle.reduce((t, d) => t + d.total, 0) * 100) / 100;
    res.json({ desde, hasta, agrupar, total, por_periodo: detalle, por_metodo: porMetodo });
  });
  return r;
};
