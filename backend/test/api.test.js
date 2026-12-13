const test = require('node:test');
const assert = require('node:assert/strict');
const { crearBd } = require('../src/db');
const { crearApp } = require('../src/app');
const { hoy, sumarDias } = require('../src/util');

let servidor, base, db;
const tokens = {};

test.before(async () => {
  db = crearBd(':memory:');
  servidor = crearApp(db).listen(0);
  base = `http://localhost:${servidor.address().port}/api`;
  for (const [rol, email, pass] of [['admin', 'admin@gimnasio.pe', 'Admin123!'], ['recepcion', 'recepcion@gimnasio.pe', 'Recepcion123!'], ['entrenador', 'entrenador@gimnasio.pe', 'Entrenador123!']]) {
    const r = await pedir('POST', '/auth/login', { email, password: pass });
    tokens[rol] = r.cuerpo.token;
  }
});
test.after(() => servidor.close());

async function pedir(metodo, ruta, cuerpo, rol) {
  const res = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(rol ? { Authorization: `Bearer ${tokens[rol]}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const texto = await res.text();
  return { estado: res.status, cuerpo: texto ? JSON.parse(texto) : null };
}

test('login correcto e incorrecto', async () => {
  assert.equal((await pedir('POST', '/auth/login', { email: 'admin@gimnasio.pe', password: 'mala' })).estado, 401);
  assert.equal((await pedir('POST', '/auth/login', { email: 'admin@gimnasio.pe' })).estado, 400);
  assert.ok(tokens.admin);
});

test('las rutas exigen sesión y respetan los roles (RF07)', async () => {
  assert.equal((await pedir('GET', '/socios')).estado, 401);
  assert.equal((await pedir('GET', '/usuarios', null, 'recepcion')).estado, 403);
  assert.equal((await pedir('POST', '/socios', { dni: '12345678', nombres: 'A', apellidos: 'B' }, 'entrenador')).estado, 403);
  assert.equal((await pedir('GET', '/usuarios', null, 'admin')).estado, 200);
});

test('administrar usuarios (RF07)', async () => {
  const c = await pedir('POST', '/usuarios', { nombre: 'Nuevo', email: 'nuevo@gimnasio.pe', password: 'Clave1234', rol: 'recepcion' }, 'admin');
  assert.equal(c.estado, 201);
  assert.equal(c.cuerpo.password_hash, undefined);
  assert.equal((await pedir('POST', '/usuarios', { nombre: 'Dup', email: 'nuevo@gimnasio.pe', password: 'Clave1234', rol: 'recepcion' }, 'admin')).estado, 409);
  assert.equal((await pedir('POST', '/usuarios', { nombre: 'X', email: 'x@x.pe', password: 'corta', rol: 'recepcion' }, 'admin')).estado, 400);
  const u = await pedir('PUT', `/usuarios/${c.cuerpo.id}`, { activo: false }, 'admin');
  assert.equal(u.cuerpo.activo, 0);
  assert.equal((await pedir('POST', '/auth/login', { email: 'nuevo@gimnasio.pe', password: 'Clave1234' })).estado, 401);
});

test('registrar y validar socios (RF01)', async () => {
  assert.equal((await pedir('POST', '/socios', { dni: '123', nombres: 'Ana', apellidos: 'Pérez' }, 'recepcion')).estado, 400);
  assert.equal((await pedir('POST', '/socios', { dni: '12345678', nombres: 'Ana', apellidos: 'Pérez', email: 'mal' }, 'recepcion')).estado, 400);
  assert.equal((await pedir('POST', '/socios', { dni: '12345678', nombres: 'Ana' }, 'recepcion')).estado, 400);
  const ok = await pedir('POST', '/socios', { dni: '12345678', nombres: 'Ana', apellidos: 'Pérez', telefono: '987654321', email: 'ana@correo.pe' }, 'recepcion');
  assert.equal(ok.estado, 201);
  assert.match(ok.cuerpo.codigo, /^SOC-\d{6}$/);
  assert.equal((await pedir('POST', '/socios', { dni: '12345678', nombres: 'Otra', apellidos: 'Persona' }, 'recepcion')).estado, 409);
  const act = await pedir('PUT', `/socios/${ok.cuerpo.id}`, { telefono: '999888777' }, 'recepcion');
  assert.equal(act.cuerpo.telefono, '999888777');
  const lista = await pedir('GET', '/socios?q=pérez', null, 'entrenador');
  assert.equal(lista.cuerpo.length, 1);
  assert.equal(lista.cuerpo[0].membresia_vigente, false);
});

test('planes: todos leen, solo el administrador modifica (RF02)', async () => {
  const l = await pedir('GET', '/planes', null, 'entrenador');
  assert.equal(l.cuerpo.length, 4);
  assert.equal((await pedir('POST', '/planes', { nombre: 'Semanal', duracion_dias: 7, precio: 30 }, 'recepcion')).estado, 403);
  assert.equal((await pedir('POST', '/planes', { nombre: 'Semanal', duracion_dias: 7, precio: 30 }, 'admin')).estado, 201);
  assert.equal((await pedir('POST', '/planes', { nombre: 'Malo', duracion_dias: 0, precio: 30 }, 'admin')).estado, 400);
});

test('flujo completo: membresía, pago, asistencia y renovación (RF02, RF03, RF04)', async () => {
  const socio = (await pedir('POST', '/socios', { dni: '87654321', nombres: 'Luis', apellidos: 'Gómez', email: 'luis@correo.pe' }, 'recepcion')).cuerpo;
  // Sin membresía no puede ingresar
  assert.equal((await pedir('POST', '/asistencias', { dni: socio.dni }, 'recepcion')).estado, 403);
  const planes = (await pedir('GET', '/planes', null, 'admin')).cuerpo;
  const mensual = planes.find((p) => p.nombre === 'Mensual');
  const m = (await pedir('POST', '/membresias', { socio_id: socio.id, plan_id: mensual.id }, 'recepcion')).cuerpo;
  assert.equal(m.estado, 'pendiente_pago');
  assert.equal(m.fecha_inicio, hoy());
  assert.equal(m.fecha_fin, sumarDias(hoy(), 29));
  // Pendiente de pago: tampoco ingresa
  assert.equal((await pedir('POST', '/asistencias', { dni: socio.dni }, 'recepcion')).estado, 403);
  // Pagos inválidos
  assert.equal((await pedir('POST', '/pagos', { membresia_id: m.id, monto: 50, metodo: 'efectivo' }, 'recepcion')).estado, 400);
  assert.equal((await pedir('POST', '/pagos', { membresia_id: m.id, monto: 90, metodo: 'bitcoin' }, 'recepcion')).estado, 400);
  assert.equal((await pedir('POST', '/pagos', { membresia_id: m.id, monto: 90, metodo: 'en_linea' }, 'recepcion')).estado, 400);
  assert.equal((await pedir('POST', '/pagos', { membresia_id: m.id, monto: 90, metodo: 'en_linea', tarjeta: '4111111111110002' }, 'recepcion')).estado, 402);
  // Pago en línea aprobado
  const p = await pedir('POST', '/pagos', { membresia_id: m.id, monto: 90, metodo: 'en_linea', tarjeta: '4111 1111 1111 1111' }, 'recepcion');
  assert.equal(p.estado, 201);
  assert.match(p.cuerpo.comprobante, /^B001-\d{6}$/);
  assert.equal((await pedir('POST', '/pagos', { membresia_id: m.id, monto: 90, metodo: 'efectivo' }, 'recepcion')).estado, 409);
  // Asistencia por DNI y por QR
  const a1 = await pedir('POST', '/asistencias', { dni: socio.dni }, 'entrenador');
  assert.equal(a1.estado, 201);
  assert.equal(a1.cuerpo.vigente_hasta, m.fecha_fin);
  assert.equal((await pedir('POST', '/asistencias', { codigo: socio.codigo }, 'recepcion')).estado, 409);
  const hoyLista = await pedir('GET', '/asistencias', null, 'entrenador');
  assert.equal(hoyLista.cuerpo.filter((x) => x.dni === socio.dni).length, 1);
  assert.equal((await pedir('POST', '/asistencias', { codigo: 'SOC-999999' }, 'recepcion')).estado, 404);
  // Renovación: empieza al día siguiente del fin
  const r = (await pedir('POST', '/membresias', { socio_id: socio.id, plan_id: mensual.id }, 'recepcion')).cuerpo;
  assert.equal(r.fecha_inicio, sumarDias(m.fecha_fin, 1));
  // Anular una pendiente
  const anul = await pedir('POST', `/membresias/${r.id}/anular`, null, 'recepcion');
  assert.equal(anul.cuerpo.estado, 'anulada');
  assert.equal((await pedir('POST', `/membresias/${m.id}/anular`, null, 'recepcion')).estado, 409);
  // Historial (RF08)
  const h = (await pedir('GET', `/socios/${socio.id}/historial`, null, 'entrenador')).cuerpo;
  assert.equal(h.asistencias.length, 1);
  assert.equal(h.pagos.length, 1);
  assert.equal(h.membresias.length, 2);
  assert.equal(h.socio.estado, 'activo');
  assert.equal(h.socio.email, 'luis@correo.pe');
  // Socio dado de baja no ingresa
  assert.equal((await pedir('DELETE', `/socios/${socio.id}`, null, 'recepcion')).estado, 403);
  assert.equal((await pedir('DELETE', `/socios/${socio.id}`, null, 'admin')).estado, 204);
  assert.equal((await pedir('POST', '/asistencias', { dni: socio.dni }, 'recepcion')).estado, 403);
});

test('vencimientos, avisos y reportes (RF05, RF06)', async () => {
  const mk = async (dni, nombre, email) => (await pedir('POST', '/socios', { dni, nombres: nombre, apellidos: 'Prueba', email }, 'admin')).cuerpo;
  const planes = (await pedir('GET', '/planes', null, 'admin')).cuerpo;
  const semanal = planes.find((p) => p.nombre === 'Semanal');
  const trimestral = planes.find((p) => p.nombre === 'Trimestral');
  const s1 = await mk('11111111', 'Vence', 'vence@correo.pe');
  const s2 = await mk('22222222', 'Largo', 'largo@correo.pe');
  const s3 = await mk('33333333', 'SinCorreo', null);
  const pagar = async (socio, plan, monto, metodo = 'efectivo') => {
    const m = (await pedir('POST', '/membresias', { socio_id: socio.id, plan_id: plan.id }, 'recepcion')).cuerpo;
    return (await pedir('POST', '/pagos', { membresia_id: m.id, monto, metodo }, 'recepcion')).estado;
  };
  assert.equal(await pagar(s1, semanal, 30), 201);          // vence en 6 días
  assert.equal(await pagar(s2, trimestral, 240, 'yape_plin'), 201); // vence en 89 días
  assert.equal(await pagar(s3, semanal, 30), 201);          // vence en 6 días, sin correo
  const pv = (await pedir('GET', '/membresias/por-vencer?dias=7', null, 'recepcion')).cuerpo;
  assert.deepEqual(pv.map((x) => x.dni).sort(), ['11111111', '33333333']);
  const av = (await pedir('POST', '/avisos/vencimientos', { dias: 7 }, 'recepcion')).cuerpo;
  assert.deepEqual([av.generados, av.sin_correo, av.ya_enviados], [1, 1, 0]);
  const av2 = (await pedir('POST', '/avisos/vencimientos', { dias: 7 }, 'recepcion')).cuerpo;
  assert.deepEqual([av2.generados, av2.ya_enviados], [0, 1]);
  assert.equal((await pedir('GET', '/avisos', null, 'recepcion')).cuerpo.length, 1);
  assert.equal((await pedir('GET', '/membresias/por-vencer?dias=900', null, 'recepcion')).estado, 400);

  const act = (await pedir('GET', '/reportes/socios-activos', null, 'recepcion')).cuerpo;
  assert.ok(act.total >= 3);
  assert.ok(act.socios.every((s) => s.vigente_hasta >= hoy()));
  const ing = (await pedir('GET', `/reportes/ingresos?desde=${hoy()}&hasta=${hoy()}`, null, 'recepcion')).cuerpo;
  assert.equal(ing.total, ing.por_periodo.reduce((t, d) => t + d.total, 0));
  assert.ok(ing.por_metodo.find((m) => m.metodo === 'yape_plin').total === 240);
  const mes = (await pedir('GET', `/reportes/ingresos?agrupar=mes&desde=${hoy().slice(0, 8)}01&hasta=${hoy()}`, null, 'admin')).cuerpo;
  assert.equal(mes.por_periodo.length, 1);
  assert.equal((await pedir('GET', '/reportes/ingresos?desde=2026-02-30', null, 'admin')).estado, 400);
  assert.equal((await pedir('GET', '/reportes/ingresos', null, 'entrenador')).estado, 403);
  const ven = (await pedir('GET', '/reportes/vencimientos?dias=7', null, 'admin')).cuerpo;
  assert.equal(ven.por_vencer.length, 2);
});


test('clases grupales: horario, cupos, reserva con membresía y cancelación', async () => {
  const socio = (await pedir('POST', '/socios', { dni: '90909090', nombres: 'Prueba', apellidos: 'Clases' }, 'recepcion')).cuerpo;
  const planes = (await pedir('GET', '/planes', null, 'admin')).cuerpo;
  const mensual = planes.find((p) => p.nombre === 'Mensual');
  const m = (await pedir('POST', '/membresias', { socio_id: socio.id, plan_id: mensual.id }, 'recepcion')).cuerpo;
  assert.equal((await pedir('POST', '/pagos', { membresia_id: m.id, monto: mensual.precio, metodo: 'efectivo' }, 'recepcion')).estado, 201);

  const fecha = sumarDias(hoy(), 12);
  const clase = await pedir('POST', '/clases', {
    nombre: 'Spinning', tipo: 'Cardio', fecha, hora: '18:30', duracion_min: 45,
    sala: 'Sala 2', cupo: 1, instructor: 'Instructor demo',
  }, 'admin');
  assert.equal(clase.estado, 201);
  assert.equal(clase.cuerpo.cupos_disponibles, 1);
  assert.equal((await pedir('POST', '/clases', {
    nombre: 'Otra clase', fecha, hora: '19:00', duracion_min: 45, sala: 'Sala 2', cupo: 20,
  }, 'admin')).estado, 409);

  assert.equal((await pedir('GET', `/portal-clases?desde=${fecha}&hasta=${fecha}`)).estado, 200);
  assert.equal((await pedir('POST', `/portal-clases/${clase.cuerpo.id}/reservas`, { dni: socio.dni, codigo: 'CODIGO-MALO' })).estado, 401);
  const reserva = await pedir('POST', `/portal-clases/${clase.cuerpo.id}/reservas`, { dni: socio.dni, codigo: socio.codigo });
  assert.equal(reserva.estado, 201);
  assert.equal(reserva.cuerpo.recordatorio.estado, 'simulado');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM recordatorios_clase WHERE reserva_id = ?').get(reserva.cuerpo.reserva_id).n, 1);
  assert.equal((await pedir('POST', `/portal-clases/${clase.cuerpo.id}/reservas`, { dni: socio.dni, codigo: socio.codigo })).estado, 409);
  const otroSocio = (await pedir('POST', '/socios', { dni: '80808080', nombres: 'Segundo', apellidos: 'Socio' }, 'recepcion')).cuerpo;
  const otraMembresia = (await pedir('POST', '/membresias', { socio_id: otroSocio.id, plan_id: mensual.id }, 'recepcion')).cuerpo;
  assert.equal((await pedir('POST', '/pagos', { membresia_id: otraMembresia.id, monto: mensual.precio, metodo: 'efectivo' }, 'recepcion')).estado, 201);
  assert.equal((await pedir('POST', `/portal-clases/${clase.cuerpo.id}/reservas`, { dni: otroSocio.dni, codigo: otroSocio.codigo })).estado, 409);
  const semana = await pedir('GET', `/clases?desde=${fecha}&hasta=${fecha}`, null, 'entrenador');
  assert.equal(semana.cuerpo.find((c) => c.id === clase.cuerpo.id).cupos_disponibles, 0);
  assert.equal((await pedir('GET', `/clases/${clase.cuerpo.id}/reservas`, null, 'entrenador')).estado, 403);
  assert.equal((await pedir('GET', `/clases/${clase.cuerpo.id}/reservas`, null, 'admin')).cuerpo.length, 1);

  const propias = await pedir('GET', `/portal-clases/mis-reservas?dni=${socio.dni}&codigo=${socio.codigo}`);
  assert.equal(propias.cuerpo.length, 1);
  const cancelada = await pedir('POST', `/portal-clases/${clase.cuerpo.id}/cancelar`, { dni: socio.dni, codigo: socio.codigo });
  assert.equal(cancelada.estado, 200);
  const despues = await pedir('GET', `/portal-clases/mis-reservas?dni=${socio.dni}&codigo=${socio.codigo}`);
  assert.equal(despues.cuerpo.length, 0);
  assert.equal(propias.cuerpo[0].lugar, 1);
  assert.equal(db.prepare("SELECT estado FROM recordatorios_clase WHERE reserva_id = ?").get(reserva.cuerpo.reserva_id).estado, 'cancelado');
  assert.equal((await pedir('GET', `/clases?desde=${fecha}&hasta=${fecha}`, null, 'admin')).cuerpo.find((c) => c.id === clase.cuerpo.id).cupos_disponibles, 1);
  const id = clase.cuerpo.id;
  const ruta = '/portal-clases/' + id + '/reservas';
  const a = {dni:socio.dni, codigo:socio.codigo, lugar:3};
  const b = {dni:otroSocio.dni, codigo:otroSocio.codigo, lugar:3};
  assert.equal((await pedir('POST', ruta, a)).estado, 400);
  assert.equal((await pedir('PUT','/clases/'+id,{cupo:4},'admin')).estado,200);
  assert.equal((await pedir('POST', ruta, a)).cuerpo.lugar, 3);
  assert.equal((await pedir('POST', ruta, b)).estado,409);
  assert.equal((await pedir('PUT','/clases/'+id,{cupo:2},'admin')).estado,409);
  const mapa = await pedir('GET','/portal-clases?desde='+fecha+'&hasta='+fecha);
  assert.deepEqual(mapa.cuerpo.find(c=>c.id===id).ocupados,[3]);
  assert.equal((await pedir('POST','/clases/'+id+'/reservas',{dni:b.dni,codigo:b.codigo},'recepcion')).cuerpo.lugar,1);
  assert.equal((await pedir('POST','/clases/'+id+'/cancelar',b,'recepcion')).estado,200);
  assert.equal((await pedir('POST','/portal-clases/'+id+'/cancelar',a)).estado,200);
  assert.equal((await pedir('POST',ruta,b)).cuerpo.lugar,3);
});

test('errores: ruta inexistente y JSON inválido', async () => {
  assert.equal((await pedir('GET', '/nada', null, 'admin')).estado, 404);
  const res = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{malo' });
  assert.equal(res.status, 400);
});
