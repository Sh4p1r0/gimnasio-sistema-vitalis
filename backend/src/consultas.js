const { hoy, sumarDias } = require('./util');

// Membresías activas que vencen dentro de los próximos "dias" días y no tienen una renovación posterior
function porVencer(db, dias = 7) {
  const desde = hoy();
  const hasta = sumarDias(desde, dias);
  return db.prepare(`
    SELECT m.id AS membresia_id, m.fecha_inicio, m.fecha_fin, p.nombre AS plan,
           s.id AS socio_id, s.codigo, s.dni, s.nombres, s.apellidos, s.email, s.telefono
    FROM membresias m
    JOIN socios s ON s.id = m.socio_id
    JOIN planes p ON p.id = m.plan_id
    WHERE m.estado = 'activa' AND s.estado = 'activo'
      AND m.fecha_inicio <= @desde AND m.fecha_fin BETWEEN @desde AND @hasta
      AND NOT EXISTS (SELECT 1 FROM membresias x WHERE x.socio_id = m.socio_id AND x.estado = 'activa' AND x.fecha_fin > m.fecha_fin)
    ORDER BY m.fecha_fin, s.apellidos`).all({ desde, hasta });
}

// Membresía activa y vigente de un socio en la fecha indicada (por defecto hoy)
function membresiaVigente(db, socioId, fecha = hoy()) {
  return db.prepare(`SELECT m.*, p.nombre AS plan FROM membresias m JOIN planes p ON p.id = m.plan_id
    WHERE m.socio_id = ? AND m.estado = 'activa' AND m.fecha_inicio <= ? AND m.fecha_fin >= ?
    ORDER BY m.fecha_fin DESC LIMIT 1`).get(socioId, fecha, fecha);
}
module.exports = { porVencer, membresiaVigente };
