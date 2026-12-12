const { Router } = require('express');
const bcrypt = require('bcryptjs');
const { firmar, autenticar } = require('../middleware/auth');
const { err, requerido } = require('../util');

module.exports = (db) => {
  const r = Router();
  // Inicio de sesión
  r.post('/login', (req, res) => {
    requerido(req.body, ['email', 'password']);
    const u = db.prepare('SELECT * FROM usuarios WHERE email = ? AND activo = 1').get(String(req.body.email).toLowerCase());
    if (!u || !bcrypt.compareSync(String(req.body.password), u.password_hash)) throw err(401, 'Correo o contraseña incorrectos.');
    res.json({ token: firmar(u), usuario: { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol } });
  });
  r.get('/me', autenticar, (req, res) => res.json(req.usuario));
  return r;
};
