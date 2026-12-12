const { Router } = require('express');
const { err, ahora } = require('../util');
const { porVencer } = require('../consultas');

// RF05: avisos de vencimiento por correo. El envío es simulado: se guarda el aviso y se muestra en consola.
module.exports = (db) => {
  const r = Router();

  r.post('/vencimientos', (req, res) => {
    const dias = Number(req.body.dias ?? 7);
    if (!Number.isInteger(dias) || dias < 0 || dias > 365) throw err(400, 'Los días deben ser un número entre 0 y 365.');
    const ins = db.prepare(`INSERT OR IGNORE INTO avisos (socio_id,membresia_id,tipo,destino,asunto,mensaje,creado_en) VALUES (?,?,?,?,?,?,?)`);
    let generados = 0; let yaEnviados = 0; let sinCorreo = 0;
    for (const m of porVencer(db, dias)) {
      if (!m.email) { sinCorreo++; continue; }
      const asunto = 'Tu membresía está por vencer';
      const [y, mo, d] = m.fecha_fin.split('-');
      const mensaje = `Hola ${m.nombres}, tu membresía ${m.plan} vence el ${d}/${mo}/${y}. Renuévala en recepción o en línea para seguir entrenando.`;
      const info = ins.run(m.socio_id, m.membresia_id, 'vencimiento', m.email, asunto, mensaje, ahora());
      if (info.changes) { generados++; console.log(`[aviso simulado] Para: ${m.email} | ${asunto}`); } else yaEnviados++;
    }
    res.status(201).json({ dias, generados, ya_enviados: yaEnviados, sin_correo: sinCorreo });
  });

  r.get('/', (_req, res) => res.json(db.prepare(`SELECT a.*, s.nombres, s.apellidos FROM avisos a JOIN socios s ON s.id = a.socio_id
    ORDER BY a.id DESC LIMIT 100`).all()));
  return r;
};
