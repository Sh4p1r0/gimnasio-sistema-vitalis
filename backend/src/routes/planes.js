const { Router } = require('express');
const { permitir } = require('../middleware/auth');
const { err, requerido } = require('../util');

// RF02: planes de membresía
module.exports = (db) => {
  const r = Router();
  r.get('/', (req, res) => {
    const todos = req.query.todos === '1';
    res.json(db.prepare(`SELECT * FROM planes ${todos ? '' : 'WHERE activo = 1'} ORDER BY duracion_dias`).all());
  });

  const validar = (b) => {
    if (!Number.isInteger(Number(b.duracion_dias)) || Number(b.duracion_dias) <= 0) throw err(400, 'La duración debe ser un número entero de días mayor a 0.');
    if (Number.isNaN(Number(b.precio)) || Number(b.precio) < 0) throw err(400, 'El precio no es válido.');
  };

  r.post('/', permitir('admin'), (req, res) => {
    requerido(req.body, ['nombre', 'duracion_dias', 'precio']);
    validar(req.body);
    if (db.prepare('SELECT 1 FROM planes WHERE nombre = ?').get(req.body.nombre.trim())) throw err(409, 'Ya existe un plan con ese nombre.');
    const info = db.prepare('INSERT INTO planes (nombre,duracion_dias,precio) VALUES (?,?,?)')
      .run(req.body.nombre.trim(), Number(req.body.duracion_dias), Number(req.body.precio));
    res.status(201).json(db.prepare('SELECT * FROM planes WHERE id = ?').get(info.lastInsertRowid));
  });

  r.put('/:id', permitir('admin'), (req, res) => {
    const p = db.prepare('SELECT * FROM planes WHERE id = ?').get(req.params.id);
    if (!p) throw err(404, 'Plan no encontrado.');
    const n = { nombre: req.body.nombre ?? p.nombre, duracion_dias: req.body.duracion_dias ?? p.duracion_dias, precio: req.body.precio ?? p.precio };
    validar(n);
    const activo = req.body.activo === undefined ? p.activo : (req.body.activo ? 1 : 0);
    db.prepare('UPDATE planes SET nombre=?, duracion_dias=?, precio=?, activo=? WHERE id=?')
      .run(String(n.nombre).trim(), Number(n.duracion_dias), Number(n.precio), activo, p.id);
    res.json(db.prepare('SELECT * FROM planes WHERE id = ?').get(p.id));
  });
  return r;
};
