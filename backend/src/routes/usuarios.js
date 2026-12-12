const { Router } = require('express');
const bcrypt = require('bcryptjs');
const { err, requerido, validarEmail } = require('../util');
const ROLES = ['admin', 'recepcion', 'entrenador'];
const publico = 'id, nombre, email, rol, activo';

// RF07: administración de usuarios y perfiles de acceso (solo administrador)
module.exports = (db) => {
  const r = Router();
  r.get('/', (_req, res) => res.json(db.prepare(`SELECT ${publico} FROM usuarios ORDER BY nombre`).all()));

  r.post('/', (req, res) => {
    requerido(req.body, ['nombre', 'email', 'password', 'rol']);
    validarEmail(req.body.email);
    if (!ROLES.includes(req.body.rol)) throw err(400, `El rol debe ser: ${ROLES.join(', ')}.`);
    if (String(req.body.password).length < 8) throw err(400, 'La contraseña debe tener al menos 8 caracteres.');
    const email = String(req.body.email).toLowerCase();
    if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(email)) throw err(409, 'Ya existe un usuario con ese correo.');
    const info = db.prepare('INSERT INTO usuarios (nombre,email,password_hash,rol) VALUES (?,?,?,?)')
      .run(req.body.nombre.trim(), email, bcrypt.hashSync(String(req.body.password), 10), req.body.rol);
    res.status(201).json(db.prepare(`SELECT ${publico} FROM usuarios WHERE id = ?`).get(info.lastInsertRowid));
  });

  r.put('/:id', (req, res) => {
    const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.params.id);
    if (!u) throw err(404, 'Usuario no encontrado.');
    const rol = req.body.rol ?? u.rol;
    if (!ROLES.includes(rol)) throw err(400, `El rol debe ser: ${ROLES.join(', ')}.`);
    const activo = req.body.activo === undefined ? u.activo : (req.body.activo ? 1 : 0);
    if (Number(req.params.id) === req.usuario.id && (!activo || rol !== 'admin')) throw err(400, 'No puedes quitarte tu propio acceso de administrador.');
    let hash = u.password_hash;
    if (req.body.password) {
      if (String(req.body.password).length < 8) throw err(400, 'La contraseña debe tener al menos 8 caracteres.');
      hash = bcrypt.hashSync(String(req.body.password), 10);
    }
    db.prepare('UPDATE usuarios SET nombre=?, rol=?, activo=?, password_hash=? WHERE id=?')
      .run((req.body.nombre ?? u.nombre).trim(), rol, activo, hash, u.id);
    res.json(db.prepare(`SELECT ${publico} FROM usuarios WHERE id = ?`).get(u.id));
  });
  return r;
};
