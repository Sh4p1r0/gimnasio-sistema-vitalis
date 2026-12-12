const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { autenticar, permitir } = require('./middleware/auth');
const { ErrorHttp } = require('./util');

function crearApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/salud', (_req, res) => res.json({ estado: 'ok' }));
  app.use('/api/auth', require('./routes/auth')(db));

  const todos = permitir('admin', 'recepcion', 'entrenador');
  const gestion = permitir('admin', 'recepcion');
  app.use('/api/usuarios', autenticar, permitir('admin'), require('./routes/usuarios')(db));
  app.use('/api/planes', autenticar, todos, require('./routes/planes')(db));
  app.use('/api/socios', autenticar, todos, require('./routes/socios')(db));
  app.use('/api/membresias', autenticar, gestion, require('./routes/membresias')(db));
  app.use('/api/pagos', autenticar, gestion, require('./routes/pagos')(db));
  app.use('/api/asistencias', autenticar, todos, require('./routes/asistencias')(db));
  app.use('/api/reportes', autenticar, gestion, require('./routes/reportes')(db));
  app.use('/api/avisos', autenticar, gestion, require('./routes/avisos')(db));
  // El portal del socio usa DNI + código de carné; los endpoints de gestión siguen protegidos por JWT.
  app.use('/api/portal-clases', require('./routes/portal-clases')(db));
  app.use('/api/clases', autenticar, todos, require('./routes/clases')(db));

  // En desarrollo, ng serve controla las rutas Angular (incluido /portal-clases).
  // En el modo de un solo servidor se mantienen las páginas HTML de compatibilidad.
  const publica = path.join(__dirname, '..', 'public');
  const portalClases = path.join(publica, 'clases.html');
  if (fs.existsSync(portalClases)) app.get(['/clases', '/clases-portal'], (_req, res) => res.sendFile(portalClases));
  const portalSocios = path.join(publica, 'portal-clases.html');
  if (fs.existsSync(portalSocios)) app.get('/portal-clases', (_req, res) => res.sendFile(portalSocios));
  if (fs.existsSync(path.join(publica, 'index.html'))) {
    app.use(express.static(publica));
    app.use((req, res, next) => (req.method === 'GET' && !req.path.startsWith('/api') ? res.sendFile(path.join(publica, 'index.html')) : next()));
  }

  app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));
  // Manejo central de errores
  app.use((e, _req, res, _next) => {
    if (e instanceof ErrorHttp) return res.status(e.estado).json({ error: e.message });
    if (e instanceof SyntaxError && 'body' in e) return res.status(400).json({ error: 'El cuerpo de la solicitud no es un JSON válido.' });
    if (String(e.code || '').startsWith('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'Los datos no cumplen las reglas de la base de datos.' });
    console.error(e);
    res.status(500).json({ error: 'Ocurrió un error interno.' });
  });
  return app;
}
module.exports = { crearApp };
