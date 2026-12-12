// Carga datos de ejemplo para probar el sistema: socios, membresías, pagos y asistencias
const path = require('path');
const fs = require('fs');
const { crearBd } = require('./db');
const { hoy, sumarDias, ahora } = require('./util');

const archivo = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'gimnasio.db');
fs.mkdirSync(path.dirname(archivo), { recursive: true });
const db = crearBd(archivo);

function sembrarClases() {
  const yaHayClases = db.prepare('SELECT COUNT(*) n FROM clases_grupales').get().n;
  if (yaHayClases) return 0;
  const insertar = db.prepare(`INSERT INTO clases_grupales
    (nombre,tipo,fecha,hora,duracion_min,sala,cupo,instructor,activa,creado_en)
    VALUES (?,?,?,?,?,?,20,?,1,?)`);
  let total = 0;
  const agenda = [
    ['Zumba', 'Baile', '07:00', 'Sala 1', 'María Torres'],
    ['Spinning', 'Cardio', '18:30', 'Sala 2', 'José Ramírez'],
    ['Funcional', 'Fuerza', '19:30', 'Sala 1', 'Ana Castillo'],
  ];
  for (let i = 0; i < 7; i++) {
    const fecha = sumarDias(hoy(), i);
    for (const [nombre, tipo, hora, sala, instructor] of agenda) {
      insertar.run(nombre, tipo, fecha, hora, 45, sala, instructor, ahora());
      total++;
    }
  }
  return total;
}

if (db.prepare('SELECT COUNT(*) n FROM socios').get().n > 0) {
  const clases = sembrarClases();
  console.log(clases ? `Se agregaron ${clases} clases grupales de ejemplo a la base existente.` : 'La base de datos ya contiene socios y clases; no se modificaron los datos.');
  process.exit(0);
}

const planes = Object.fromEntries(db.prepare('SELECT * FROM planes').all().map((p) => [p.nombre, p]));
const socios = [
  // [dni, nombres, apellidos, correo, plan, días desde que empezó la membresía (negativo = hace X días)]
  ['70123456', 'María', 'Castillo Ruiz', 'maria.castillo@correo.pe', 'Mensual', -10],
  ['70234567', 'Jorge', 'Vásquez Peña', 'jorge.vasquez@correo.pe', 'Mensual', -25],   // vence en 4 días
  ['70345678', 'Lucía', 'Fernández Díaz', 'lucia.fernandez@correo.pe', 'Trimestral', -30],
  ['70456789', 'Carlos', 'Ramírez Silva', null, 'Mensual', -28],                     // vence en 1 día, sin correo
  ['70567890', 'Andrea', 'Torres León', 'andrea.torres@correo.pe', 'Mensual', -45],   // vencida
  ['70678901', 'Diego', 'Herrera Cruz', 'diego.herrera@correo.pe', 'Semestral', -60],
  ['70789012', 'Valeria', 'Chávez Mora', 'valeria.chavez@correo.pe', 'Anual', -100],
  ['70890123', 'Renzo', 'Paredes Ojeda', 'renzo.paredes@correo.pe', null, 0],        // sin membresía
];
const metodos = ['efectivo', 'yape_plin', 'tarjeta', 'en_linea'];

const cargar = db.transaction(() => {
  socios.forEach(([dni, nom, ape, mail, plan, desp], i) => {
    const info = db.prepare('INSERT INTO socios (codigo,dni,nombres,apellidos,telefono,email,creado_en) VALUES (?,?,?,?,?,?,?)')
      .run('TMP', dni, nom, ape, `9${String(10000000 + i * 1111111).slice(0, 8)}`, mail, ahora());
    const id = info.lastInsertRowid;
    db.prepare('UPDATE socios SET codigo = ? WHERE id = ?').run(`SOC-${String(id).padStart(6, '0')}`, id);
    if (!plan) return;
    const p = planes[plan];
    const inicio = sumarDias(hoy(), desp);
    const fin = sumarDias(inicio, p.duracion_dias - 1);
    const m = db.prepare("INSERT INTO membresias (socio_id,plan_id,fecha_inicio,fecha_fin,precio,estado,creado_en) VALUES (?,?,?,?,?, 'activa', ?)")
      .run(id, p.id, inicio, fin, p.precio, ahora());
    const n = db.prepare('SELECT COALESCE(MAX(id),0)+1 n FROM pagos').get().n;
    db.prepare('INSERT INTO pagos (membresia_id,monto,metodo,comprobante,registrado_por,fecha) VALUES (?,?,?,?,?,?)')
      .run(m.lastInsertRowid, p.precio, metodos[i % metodos.length], `B001-${String(n).padStart(6, '0')}`, 2, inicio);
    // Asistencias de los últimos días mientras la membresía estuvo vigente
    for (let d = 0; d < 6; d++) {
      const f = sumarDias(hoy(), -d * 2);
      if (f >= inicio && f <= fin && f <= hoy()) {
        db.prepare("INSERT OR IGNORE INTO asistencias (socio_id,fecha,hora,via,registrado_por) VALUES (?,?,?,?,?)")
          .run(id, f, `${String(7 + ((i + d) % 12)).padStart(2, '0')}:15:00`, d % 2 ? 'qr' : 'dni', 2);
      }
    }
  });
});
cargar();
const clasesDemo = sembrarClases();
console.log(`Datos de ejemplo cargados en ${archivo}; clases grupales: ${clasesDemo}.`);
