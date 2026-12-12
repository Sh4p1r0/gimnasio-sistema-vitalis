const jwt = require('jsonwebtoken');
const { err } = require('../util');
const SECRETO = process.env.JWT_SECRET || 'secreto-solo-para-desarrollo';

function firmar(usuario) {
  return jwt.sign({ id: usuario.id, rol: usuario.rol, nombre: usuario.nombre }, SECRETO, { expiresIn: '8h' });
}
function autenticar(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(err(401, 'Debes iniciar sesión.'));
  try { req.usuario = jwt.verify(token, SECRETO); next(); }
  catch { next(err(401, 'La sesión no es válida o expiró.')); }
}
// Permite el acceso solo a los roles indicados
const permitir = (...roles) => (req, _res, next) =>
  roles.includes(req.usuario.rol) ? next() : next(err(403, 'No tienes permiso para realizar esta acción.'));

module.exports = { firmar, autenticar, permitir };
