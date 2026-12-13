const { asignarLugar } = require('../lugares');
const { Router } = require('express');
const { permitir } = require('../middleware/auth');
const { err, ahora, hoy, requerido, validarDni, validarFecha } = require('../util');

const ROLES_GESTION = permitir('admin', 'recepcion');
const horaValida = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || ''));
const fechaHoraLima = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);
function textoLima(dt) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(dt);
  const v = Object.fromEntries(p.map(x => [x.type, x.value]));
  return `${v.year}-${v.month}-${v.day} ${v.hour}:${v.minute}`;
}

function validarClase(b) {
  requerido(b, ['nombre', 'fecha', 'hora', 'duracion_min', 'sala', 'cupo']);
  validarFecha(b.fecha, 'La fecha de la clase');
  if (!horaValida(b.hora)) throw err(400, 'La hora debe tener el formato HH:MM.');
  const duracion = Number(b.duracion_min);
  const cupo = Number(b.cupo);
  if (!Number.isInteger(duracion) || duracion < 15 || duracion > 180) throw err(400, 'La duración debe estar entre 15 y 180 minutos.');
  if (!Number.isInteger(cupo) || cupo < 1 || cupo > 20) throw err(400, 'El cupo debe estar entre 1 y 20 personas por sala.');
  if (!['Sala 1', 'Sala 2'].includes(b.sala)) throw err(400, 'La sala debe ser Sala 1 o Sala 2.');
  if (String(b.nombre).trim().length > 80) throw err(400, 'El nombre de la clase no puede superar 80 caracteres.');
}

function hayCruce(db, b, excluirId = 0) {
  const inicio = fechaHoraLima(b.fecha, b.hora).getTime();
  const fin = inicio + Number(b.duracion_min) * 60000;
  const existentes = db.prepare(`SELECT id, fecha, hora, duracion_min FROM clases_grupales
    WHERE sala = ? AND fecha = ? AND activa = 1 AND id <> ?`).all(b.sala, b.fecha, excluirId);
  return existentes.some((c) => {
    const a = fechaHoraLima(c.fecha, c.hora).getTime();
    const z = a + Number(c.duracion_min) * 60000;
    return inicio < z && a < fin;
  });
}

function datosClase(db, filtro = {}) {
  const condiciones = ['c.fecha BETWEEN @desde AND @hasta'];
  if (!filtro.todos) condiciones.push('c.activa = 1');
  const filas = db.prepare(`SELECT c.*,
      (SELECT COUNT(*) FROM reservas_clases r WHERE r.clase_id = c.id AND r.estado = 'reservada') AS reservados
    FROM clases_grupales c WHERE ${condiciones.join(' AND ')}
    ORDER BY c.fecha, c.hora, c.sala`).all(filtro);
  return filas.map((c) => ({ ...c, cupos_disponibles: Math.max(0, c.cupo - c.reservados), llena: c.reservados >= c.cupo }));
}

module.exports = (db) => {
  const r = Router();

  // Horarios por rango de fechas (por defecto, los siguientes siete días).
  r.get('/', (req, res) => {
    const desde = req.query.desde ? String(req.query.desde) : hoy();
    const hasta = req.query.hasta ? String(req.query.hasta) : (() => {
      const [y, m, d] = desde.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d + 6)).toISOString().slice(0, 10);
    })();
    validarFecha(desde, 'La fecha inicial'); validarFecha(hasta, 'La fecha final');
    if (hasta < desde) throw err(400, 'La fecha final no puede ser anterior a la inicial.');
    const totalDias = (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000;
    if (totalDias > 31) throw err(400, 'El rango de consulta no puede superar 32 días.');
    const todos = req.query.todos === '1' && ['admin', 'recepcion'].includes(req.usuario.rol);
    res.json(datosClase(db, { desde, hasta, todos }));
  });

  // Crear una clase o bloque horario. Cada sala admite como máximo 20 personas.
  r.post('/', ROLES_GESTION, (req, res) => {
    const b = req.body;
    validarClase(b);
    if (hayCruce(db, b)) throw err(409, 'La sala ya tiene otra clase programada en ese horario.');
    const info = db.prepare(`INSERT INTO clases_grupales
      (nombre, tipo, fecha, hora, duracion_min, sala, cupo, instructor, activa, creado_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`)
      .run(String(b.nombre).trim(), String(b.tipo || b.nombre).trim(), b.fecha, b.hora, Number(b.duracion_min), b.sala, Number(b.cupo), String(b.instructor || '').trim() || null, ahora());
    res.status(201).json(datosClase(db, { desde: b.fecha, hasta: b.fecha, todos: true }).find((c) => c.id === Number(info.lastInsertRowid)));
  });

  // Editar una clase. No permite reducir el cupo por debajo de las reservas activas.
  r.put('/:id', ROLES_GESTION, (req, res) => {
    const id = Number(req.params.id);
    const actual = db.prepare('SELECT * FROM clases_grupales WHERE id = ?').get(id);
    if (!actual) throw err(404, 'Clase no encontrada.');
    const b = { ...actual, ...req.body };
    validarClase(b);
    const reservados = db.prepare("SELECT COUNT(*) n FROM reservas_clases WHERE clase_id = ? AND estado = 'reservada'").get(id).n;
    if (Number(b.cupo) < reservados) throw err(409, `No puedes reducir el cupo por debajo de las ${reservados} reservas existentes.`);
    if (db.prepare("SELECT 1 FROM reservas_clases WHERE clase_id=? AND estado='reservada' AND lugar>?").get(id, Number(b.cupo)))
      throw err(409, 'Hay lugares reservados por encima del nuevo aforo.');
    if (hayCruce(db, b, id)) throw err(409, 'La sala ya tiene otra clase programada en ese horario.');
    db.prepare(`UPDATE clases_grupales SET nombre=?, tipo=?, fecha=?, hora=?, duracion_min=?, sala=?, cupo=?, instructor=?, activa=? WHERE id=?`)
      .run(String(b.nombre).trim(), String(b.tipo || b.nombre).trim(), b.fecha, b.hora, Number(b.duracion_min), b.sala, Number(b.cupo), String(b.instructor || '').trim() || null, b.activa === 0 ? 0 : 1, id);
    res.json(datosClase(db, { desde: b.fecha, hasta: b.fecha, todos: true }).find((c) => c.id === id));
  });

  // Lista de reservas para administración y recepción.
  r.get('/:id/reservas', ROLES_GESTION, (req, res) => {
    const clase = db.prepare('SELECT id FROM clases_grupales WHERE id = ?').get(req.params.id);
    if (!clase) throw err(404, 'Clase no encontrada.');
    const filas = db.prepare(`SELECT r.id, r.lugar, r.estado, r.creado_en, c.fecha, c.hora, s.codigo, s.dni, s.nombres, s.apellidos
      FROM reservas_clases r JOIN socios s ON s.id = r.socio_id JOIN clases_grupales c ON c.id = r.clase_id
      WHERE r.clase_id = ? AND r.estado = 'reservada' ORDER BY s.apellidos, s.nombres`).all(req.params.id);
    res.json(filas.map((f) => ({ ...f, puede_cancelar: fechaHoraLima(f.fecha, f.hora).getTime() - Date.now() >= 2 * 60 * 60 * 1000 })));
  });

  // Reservar usando DNI y código de carné. La transacción evita sobrepasar el cupo.
  r.post('/:id/reservas', (req, res) => {
    const b = req.body;
    requerido(b, ['dni', 'codigo']); validarDni(b.dni);
    const clase = db.prepare('SELECT * FROM clases_grupales WHERE id = ? AND activa = 1').get(req.params.id);
    if (!clase) throw err(404, 'La clase no existe o ya no está disponible.');
    const socio = db.prepare('SELECT * FROM socios WHERE dni = ? AND codigo = ?').get(String(b.dni), String(b.codigo).trim());
    if (!socio || socio.estado !== 'activo') throw err(401, 'No se pudo validar el DNI y el código de carné.');
    if (fechaHoraLima(clase.fecha, clase.hora).getTime() <= Date.now()) throw err(409, 'La clase ya comenzó o ya pasó.');
    const vigente = db.prepare(`SELECT id FROM membresias WHERE socio_id = ? AND estado = 'activa'
      AND fecha_inicio <= ? AND fecha_fin >= ? ORDER BY fecha_fin DESC LIMIT 1`).get(socio.id, clase.fecha, clase.fecha);
    if (!vigente) throw err(403, 'Necesitas una membresía vigente y pagada en la fecha de la clase.');

    const insertar = db.transaction(() => {
      const existente = db.prepare("SELECT id, estado FROM reservas_clases WHERE clase_id = ? AND socio_id = ?").get(clase.id, socio.id);
      if (existente?.estado === 'reservada') throw err(409, 'Ya tienes una reserva para esta clase.');
      const lugar = asignarLugar(db, clase.id, req.body.lugar);
      const inicio = fechaHoraLima(clase.fecha, clase.hora).getTime();
      const fin = inicio + Number(clase.duracion_min) * 60000;
      const otras = db.prepare(`SELECT c.fecha, c.hora, c.duracion_min FROM reservas_clases r
        JOIN clases_grupales c ON c.id = r.clase_id
        WHERE r.socio_id = ? AND r.estado = 'reservada' AND c.fecha = ? AND c.id <> ?`).all(socio.id, clase.fecha, clase.id);
      const solapa = otras.some((o) => {
        const a = fechaHoraLima(o.fecha, o.hora).getTime();
        const z = a + Number(o.duracion_min) * 60000;
        return inicio < z && a < fin;
      });
      if (solapa) throw err(409, 'Ya tienes otra clase reservada en ese horario.');
      let reservaId;
      if (existente) {
        db.prepare("UPDATE reservas_clases SET estado='reservada', lugar=?, creado_en=? WHERE id=?").run(lugar, ahora(), existente.id);
        reservaId = existente.id;
      } else {
        reservaId = db.prepare("INSERT INTO reservas_clases (clase_id,socio_id,estado,lugar,creado_en) VALUES (?,?,'reservada',?,?)")
          .run(clase.id, socio.id, lugar, ahora()).lastInsertRowid;
      }
      const programado = textoLima(new Date(fechaHoraLima(clase.fecha, clase.hora).getTime() - 60 * 60 * 1000));
      const mensaje = `Recuerda tu clase ${clase.nombre} a las ${clase.hora} en ${clase.sala}.`;
      db.prepare(`INSERT INTO recordatorios_clase (reserva_id,socio_id,clase_id,programado_para,mensaje,estado,creado_en)
        VALUES (?,?,?,?,?,'simulado',?) ON CONFLICT(reserva_id) DO UPDATE SET programado_para=excluded.programado_para,mensaje=excluded.mensaje,estado='simulado',creado_en=excluded.creado_en`)
        .run(reservaId, socio.id, clase.id, programado, mensaje, ahora());
      return { id: reservaId, lugar, programado };
    });
    const resultado = insertar.immediate();
    res.status(201).json({ lugar: resultado.lugar, mensaje: "Reserva confirmada. Lugar " + resultado.lugar + ".", reserva_id: Number(resultado.id), clase: clase.nombre, fecha: clase.fecha, hora: clase.hora, recordatorio: { programado_para: resultado.programado, estado: 'simulado' } });
  });

  // El socio consulta sus reservas con sus credenciales de carné.
  r.get('/mis-reservas', (req, res) => {
    requerido(req.query, ['dni', 'codigo']); validarDni(req.query.dni);
    const socio = db.prepare('SELECT id FROM socios WHERE dni = ? AND codigo = ? AND estado = \'activo\'').get(String(req.query.dni), String(req.query.codigo).trim());
    if (!socio) throw err(401, 'No se pudo validar el DNI y el código de carné.');
    const filas = db.prepare(`SELECT r.id AS reserva_id, r.lugar, r.estado, c.id AS clase_id, c.nombre, c.tipo, c.fecha,
        c.hora, c.duracion_min, c.sala, c.instructor
      FROM reservas_clases r JOIN clases_grupales c ON c.id = r.clase_id
      WHERE r.socio_id = ? AND r.estado = 'reservada' AND c.fecha >= ?
      ORDER BY c.fecha, c.hora`).all(socio.id, hoy()).filter((f) => fechaHoraLima(f.fecha, f.hora).getTime() > Date.now());
    res.json(filas.map((f) => ({ ...f, puede_cancelar: fechaHoraLima(f.fecha, f.hora).getTime() - Date.now() >= 2 * 60 * 60 * 1000 })));
  });

  // Cancelación permitida hasta dos horas antes de la clase.
  r.post('/:id/cancelar', (req, res) => {
    requerido(req.body, ['dni', 'codigo']); validarDni(req.body.dni);
    const socio = db.prepare('SELECT id FROM socios WHERE dni = ? AND codigo = ? AND estado = \'activo\'').get(String(req.body.dni), String(req.body.codigo).trim());
    if (!socio) throw err(401, 'No se pudo validar el DNI y el código de carné.');
    const reserva = db.prepare(`SELECT r.id, r.estado, c.fecha, c.hora FROM reservas_clases r
      JOIN clases_grupales c ON c.id = r.clase_id WHERE r.clase_id = ? AND r.socio_id = ?`).get(req.params.id, socio.id);
    if (!reserva || reserva.estado !== 'reservada') throw err(404, 'No tienes una reserva activa para esta clase.');
    const inicio = fechaHoraLima(reserva.fecha, reserva.hora).getTime();
    if (inicio - Date.now() < 2 * 60 * 60 * 1000) throw err(409, 'La cancelación debe realizarse con al menos 2 horas de anticipación.');
    db.prepare("UPDATE reservas_clases SET estado = 'cancelada' WHERE id = ?").run(reserva.id);
    db.prepare("UPDATE recordatorios_clase SET estado='cancelado' WHERE reserva_id=?").run(reserva.id);
    res.json({ mensaje: 'Reserva cancelada. El cupo quedó disponible nuevamente.' });
  });

  return r;
};
