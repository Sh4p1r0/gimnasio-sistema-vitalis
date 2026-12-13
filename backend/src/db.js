const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('admin','recepcion','entrenador')),
  activo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS socios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  dni TEXT NOT NULL UNIQUE,
  nombres TEXT NOT NULL,
  apellidos TEXT NOT NULL,
  telefono TEXT,
  email TEXT,
  fecha_nacimiento TEXT,
  estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','inactivo')),
  creado_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS planes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE,
  duracion_dias INTEGER NOT NULL CHECK (duracion_dias > 0),
  precio REAL NOT NULL CHECK (precio >= 0),
  activo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS membresias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  plan_id INTEGER NOT NULL REFERENCES planes(id),
  fecha_inicio TEXT NOT NULL,
  fecha_fin TEXT NOT NULL,
  precio REAL NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente_pago' CHECK (estado IN ('pendiente_pago','activa','anulada')),
  creado_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pagos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  membresia_id INTEGER NOT NULL REFERENCES membresias(id),
  monto REAL NOT NULL,
  metodo TEXT NOT NULL CHECK (metodo IN ('efectivo','tarjeta','yape_plin','en_linea')),
  comprobante TEXT NOT NULL UNIQUE,
  registrado_por INTEGER REFERENCES usuarios(id),
  fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS asistencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  fecha TEXT NOT NULL,
  hora TEXT NOT NULL,
  via TEXT NOT NULL CHECK (via IN ('dni','qr')),
  registrado_por INTEGER REFERENCES usuarios(id),
  UNIQUE (socio_id, fecha)
);
CREATE TABLE IF NOT EXISTS clases_grupales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL,
  fecha TEXT NOT NULL,
  hora TEXT NOT NULL,
  duracion_min INTEGER NOT NULL CHECK (duracion_min BETWEEN 15 AND 180),
  sala TEXT NOT NULL CHECK (sala IN ('Sala 1','Sala 2')),
  cupo INTEGER NOT NULL CHECK (cupo BETWEEN 1 AND 20),
  instructor TEXT,
  activa INTEGER NOT NULL DEFAULT 1,
  creado_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reservas_clases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clase_id INTEGER NOT NULL REFERENCES clases_grupales(id),
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  estado TEXT NOT NULL DEFAULT 'reservada' CHECK (estado IN ('reservada','cancelada')),
  creado_en TEXT NOT NULL,
  UNIQUE (clase_id, socio_id)
);
CREATE INDEX IF NOT EXISTS idx_clases_fecha ON clases_grupales(fecha, hora);
CREATE INDEX IF NOT EXISTS idx_reservas_clase ON reservas_clases(clase_id, estado);
CREATE INDEX IF NOT EXISTS idx_reservas_socio ON reservas_clases(socio_id, estado);
CREATE TABLE IF NOT EXISTS recordatorios_clase (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reserva_id INTEGER NOT NULL UNIQUE REFERENCES reservas_clases(id),
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  clase_id INTEGER NOT NULL REFERENCES clases_grupales(id),
  programado_para TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'simulado' CHECK (estado IN ('simulado','cancelado')),
  creado_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS avisos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  socio_id INTEGER NOT NULL REFERENCES socios(id),
  membresia_id INTEGER NOT NULL REFERENCES membresias(id),
  tipo TEXT NOT NULL,
  destino TEXT,
  asunto TEXT NOT NULL,
  mensaje TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'simulado',
  creado_en TEXT NOT NULL,
  UNIQUE (membresia_id, tipo)
);
CREATE INDEX IF NOT EXISTS idx_membresias_socio ON membresias(socio_id);
CREATE INDEX IF NOT EXISTS idx_asistencias_fecha ON asistencias(fecha);
CREATE INDEX IF NOT EXISTS idx_pagos_fecha ON pagos(fecha);
`;

function crearBd(archivo = ':memory:') {
  const db = new DatabaseSync(archivo);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const originalPrepare = db.prepare.bind(db);
  db.prepare = (sql) => {
    const stmt = originalPrepare(sql);
    stmt.setAllowUnknownNamedParameters(true);
    return stmt;
  };
  db.transaction = (fn) => {
    const runWith = (mode) => (...args) => {
      db.exec(mode ? `BEGIN ${mode}` : 'BEGIN');
      try {
        const result = fn(...args);
        db.exec('COMMIT');
        return result;
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch (_) {}
        throw err;
      }
    };
    const wrapped = runWith('');
    wrapped.deferred = runWith('DEFERRED');
    wrapped.immediate = runWith('IMMEDIATE');
    wrapped.exclusive = runWith('EXCLUSIVE');
    return wrapped;
  };
  db.exec(ESQUEMA);
  db.transaction(() => {
    if (!db.prepare("PRAGMA table_info(reservas_clases)").all().some(c => c.name === 'lugar')) {
      db.exec(`ALTER TABLE reservas_clases ADD COLUMN lugar INTEGER CHECK(lugar BETWEEN 1 AND 20);
        WITH numeradas AS MATERIALIZED (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY clase_id ORDER BY id) AS n
          FROM reservas_clases WHERE estado='reservada'
        )
        UPDATE reservas_clases SET lugar=(SELECT n FROM numeradas WHERE numeradas.id=reservas_clases.id)
        WHERE estado='reservada';`);
    }
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS reserva_lugar_activo
      ON reservas_clases(clase_id,lugar) WHERE estado='reservada'`);
  }).immediate();
  sembrarBasicos(db);
  return db;
}

function sembrarBasicos(db) {
  const hayUsuarios = db.prepare('SELECT COUNT(*) n FROM usuarios').get().n;
  if (!hayUsuarios) {
    const ins = db.prepare('INSERT INTO usuarios (nombre,email,password_hash,rol) VALUES (?,?,?,?)');
    ins.run('Administrador', 'admin@gimnasio.pe', bcrypt.hashSync('Admin123!', 10), 'admin');
    ins.run('Recepción', 'recepcion@gimnasio.pe', bcrypt.hashSync('Recepcion123!', 10), 'recepcion');
    ins.run('Entrenador', 'entrenador@gimnasio.pe', bcrypt.hashSync('Entrenador123!', 10), 'entrenador');
  }
  const hayPlanes = db.prepare('SELECT COUNT(*) n FROM planes').get().n;
  if (!hayPlanes) {
    const ins = db.prepare('INSERT INTO planes (nombre,duracion_dias,precio) VALUES (?,?,?)');
    ins.run('Mensual', 30, 90);
    ins.run('Trimestral', 90, 240);
    ins.run('Semestral', 180, 450);
    ins.run('Anual', 365, 800);
  }
}
module.exports = { crearBd };
