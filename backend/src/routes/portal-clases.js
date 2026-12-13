const { asignarLugar } = require('../lugares');
const { Router } = require('express');
const { err, hoy, requerido, validarDni, validarFecha, ahora } = require('../util');
const horaFecha = (fecha, hora) => new Date(`${fecha}T${hora}:00-05:00`);
function textoLima(dt) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(dt);
  const v = Object.fromEntries(p.map(x => [x.type, x.value]));
  return `${v.year}-${v.month}-${v.day} ${v.hour}:${v.minute}`;
}

function listar(db, desde, hasta) {
  const rows = db.prepare(`SELECT c.*,
    (SELECT json_group_array(r.lugar) FROM reservas_clases r WHERE r.clase_id=c.id AND r.estado='reservada') AS lugares
    FROM clases_grupales c WHERE c.activa=1 AND c.fecha BETWEEN ? AND ? ORDER BY c.fecha,c.hora,c.sala`).all(desde,hasta);
  return rows.map(({lugares, ...c}) => {
    const ocupados = JSON.parse(lugares);
    return {...c, ocupados, reservados: ocupados.length, cupos_disponibles: c.cupo - ocupados.length, llena: ocupados.length >= c.cupo};
  });
}
function credenciales(db, b) {
  requerido(b,['dni','codigo']); validarDni(b.dni);
  const socio=db.prepare("SELECT id FROM socios WHERE dni=? AND codigo=? AND estado='activo'").get(String(b.dni),String(b.codigo).trim());
  if(!socio) throw err(401,'No se pudo validar el DNI y el código de carné.');
  return socio;
}

module.exports = (db) => {
  const r=Router();
  r.get('/',(req,res)=>{
    const desde=req.query.desde?String(req.query.desde):hoy();
    const hasta=req.query.hasta?String(req.query.hasta):(()=>{const [y,m,d]=desde.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+6)).toISOString().slice(0,10);})();
    validarFecha(desde,'La fecha inicial');validarFecha(hasta,'La fecha final');
    if(hasta<desde)throw err(400,'La fecha final no puede ser anterior a la inicial.');
    const days=(Date.parse(`${hasta}T00:00:00Z`)-Date.parse(`${desde}T00:00:00Z`))/86400000;
    if(days>31)throw err(400,'El rango de consulta no puede superar 32 días.');
    res.json(listar(db,desde,hasta));
  });

  r.post('/:id/reservas',(req,res)=>{
    const socio=credenciales(db,req.body);
    const clase=db.prepare('SELECT * FROM clases_grupales WHERE id=? AND activa=1').get(req.params.id);
    if(!clase)throw err(404,'La clase no existe o ya no está disponible.');
    if(horaFecha(clase.fecha,clase.hora).getTime()<=Date.now())throw err(409,'La clase ya comenzó o ya pasó.');
    const membership=db.prepare(`SELECT id FROM membresias WHERE socio_id=? AND estado='activa'
      AND fecha_inicio<=? AND fecha_fin>=? ORDER BY fecha_fin DESC LIMIT 1`).get(socio.id,clase.fecha,clase.fecha);
    if(!membership)throw err(403,'Necesitas una membresía vigente y pagada en la fecha de la clase.');
    const create=db.transaction(()=>{
      const exists=db.prepare('SELECT id,estado FROM reservas_clases WHERE clase_id=? AND socio_id=?').get(clase.id,socio.id);
      if(exists?.estado==='reservada')throw err(409,'Ya tienes una reserva para esta clase.');
      const lugar = asignarLugar(db, clase.id, req.body.lugar);
      const start=horaFecha(clase.fecha,clase.hora).getTime(),end=start+Number(clase.duracion_min)*60000;
      const other=db.prepare(`SELECT c.fecha,c.hora,c.duracion_min FROM reservas_clases r JOIN clases_grupales c ON c.id=r.clase_id
        WHERE r.socio_id=? AND r.estado='reservada' AND c.fecha=? AND c.id<>?`).all(socio.id,clase.fecha,clase.id);
      if(other.some(o=>{const a=horaFecha(o.fecha,o.hora).getTime(),z=a+Number(o.duracion_min)*60000;return start<z&&a<end;}))throw err(409,'Ya tienes otra clase reservada en ese horario.');
      let reservaId;
      if(exists){db.prepare("UPDATE reservas_clases SET estado='reservada', lugar=?, creado_en=? WHERE id=?").run(lugar, ahora(),exists.id);reservaId=exists.id;}
      else reservaId=db.prepare("INSERT INTO reservas_clases (clase_id,socio_id,estado,lugar,creado_en) VALUES (?,?,'reservada',?,?)").run(clase.id, socio.id, lugar, ahora()).lastInsertRowid;
      const programado=textoLima(new Date(horaFecha(clase.fecha,clase.hora).getTime()-60*60*1000));
      const mensaje=`Recuerda tu clase ${clase.nombre} a las ${clase.hora} en ${clase.sala}.`;
      db.prepare(`INSERT INTO recordatorios_clase (reserva_id,socio_id,clase_id,programado_para,mensaje,estado,creado_en)
        VALUES (?,?,?,?,?,'simulado',?) ON CONFLICT(reserva_id) DO UPDATE SET programado_para=excluded.programado_para,mensaje=excluded.mensaje,estado='simulado',creado_en=excluded.creado_en`)
        .run(reservaId,socio.id,clase.id,programado,mensaje,ahora());
      return { id: reservaId, lugar,programado};
    });
    const resultado=create.immediate();
    res.status(201).json({lugar: resultado.lugar, mensaje: "Reserva confirmada. Lugar " + resultado.lugar + ".",reserva_id:Number(resultado.id),clase:clase.nombre,fecha:clase.fecha,hora:clase.hora,recordatorio:{programado_para:resultado.programado,estado:'simulado'}});
  });

  r.get('/mis-reservas',(req,res)=>{
    const socio=credenciales(db,req.query);
    const rows=db.prepare(`SELECT r.id AS reserva_id, r.lugar,c.id AS clase_id,c.nombre,c.tipo,c.fecha,c.hora,c.duracion_min,c.sala,c.instructor
      FROM reservas_clases r JOIN clases_grupales c ON c.id=r.clase_id
      WHERE r.socio_id=? AND r.estado='reservada' AND c.fecha>=? ORDER BY c.fecha,c.hora`).all(socio.id,hoy()).filter(f=>horaFecha(f.fecha,f.hora).getTime()>Date.now());
    res.json(rows.map(f=>({...f,puede_cancelar:horaFecha(f.fecha,f.hora).getTime()-Date.now()>=2*60*60*1000})));
  });

  r.post('/:id/cancelar',(req,res)=>{
    const socio=credenciales(db,req.body);
    const booking=db.prepare(`SELECT r.id,r.estado,c.fecha,c.hora FROM reservas_clases r JOIN clases_grupales c ON c.id=r.clase_id
      WHERE c.id=? AND r.socio_id=?`).get(req.params.id,socio.id);
    if(!booking||booking.estado!=='reservada')throw err(404,'No tienes una reserva activa para esta clase.');
    const start=horaFecha(booking.fecha,booking.hora).getTime();
    if(start-Date.now()<2*60*60*1000)throw err(409,'La cancelación debe realizarse con al menos 2 horas de anticipación.');
    db.prepare("UPDATE reservas_clases SET estado='cancelada' WHERE id=?").run(booking.id);
    db.prepare("UPDATE recordatorios_clase SET estado='cancelado' WHERE reserva_id=?").run(booking.id);
    res.json({mensaje:'Reserva cancelada. El cupo quedó disponible nuevamente.'});
  });
  return r;
};
