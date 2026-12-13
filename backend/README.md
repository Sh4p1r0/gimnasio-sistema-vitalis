# Sistema de gestión de un gimnasio · API (backend)

La guía general del proyecto (backend y frontend) está en el `README.md` de la carpeta principal. Si existe la carpeta `public/`, la API también sirve el frontend compilado el portal de gestión en `/clases` y el portal público de socios en `/portal-clases`.

Backend del proyecto "Sistema de información web para la gestión de un gimnasio" (curso Gestión de proyectos, UTP).
Cubre los requisitos funcionales RF01 a RF08 definidos en el APF1.

**Tecnologías:** Node.js 24 LTS (o 22 con `node:sqlite`), Express, SQLite con `node:sqlite` (sin dependencias nativas), JWT y bcrypt.

## Cómo ejecutarlo

```bash
npm install
npm run seed:demo   # opcional: carga socios, membresías, pagos, asistencias y 21 clases demo
npm start           # API en http://localhost:3000/api
npm test            # 9 pruebas automáticas
```

La base de datos se crea sola en `data/gimnasio.db`. Para usar otra ruta o puerto:
`DB_FILE=/ruta/mi.db PORT=4000 npm start`. En producción define también `JWT_SECRET`.

No se requieren herramientas de compilación C++ ni Python: `node:sqlite` es parte de Node. Si usás una versión muy antigua, actualizá a Node 24 LTS.

## Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@gimnasio.pe | Admin123! |
| Recepción | recepcion@gimnasio.pe | Recepcion123! |
| Entrenador | entrenador@gimnasio.pe | Entrenador123! |

Cambia estas contraseñas antes de usar el sistema con datos reales.

## Requisitos y endpoints

Las rutas de administración requieren el encabezado `Authorization: Bearer <token>`. Las rutas del portal público del socio son la excepción: validan DNI + código de carné y no requieren sesión administrativa.

| Requisito | Endpoints | Roles |
|---|---|---|
| Inicio de sesión | `POST /api/auth/login`, `GET /api/auth/me` | todos |
| RF01 Socios | `GET/POST /api/socios`, `GET/PUT/DELETE /api/socios/:id` | leer: todos; crear y editar: admin y recepción; dar de baja: admin |
| RF02 Planes y membresías | `GET/POST/PUT /api/planes`, `GET/POST /api/membresias`, `POST /api/membresias/:id/anular`, `GET /api/membresias/por-vencer?dias=7` | planes: leer todos, editar admin; membresías: admin y recepción |
| RF03 Asistencia por DNI o QR | `POST /api/asistencias` con `{dni}` o `{codigo}`, `GET /api/asistencias?fecha=` | todos |
| RF04 Pagos con comprobante | `POST /api/pagos`, `GET /api/pagos`, `GET /api/pagos/:id` | admin y recepción |
| RF05 Avisos de vencimiento | `POST /api/avisos/vencimientos` con `{dias}`, `GET /api/avisos` | admin y recepción |
| RF06 Reportes | `GET /api/reportes/socios-activos`, `/vencimientos?dias=7`, `/ingresos?desde=&hasta=&agrupar=dia\|mes` | admin y recepción |
| RF07 Usuarios y perfiles | `GET/POST /api/usuarios`, `PUT /api/usuarios/:id` | admin |
| RF08 Historial del socio | `GET /api/socios/:id/historial` | todos |
| Clases grupales | `GET/POST /api/clases`, `PUT /api/clases/:id`, `GET /api/clases/:id/reservas` | leer: todos; gestionar: admin y recepción |
| Reservas de administración | `POST /api/clases/:id/reservas`, `GET /api/clases/mis-reservas`, `POST /api/clases/:id/cancelar` | personal autenticado |
| Portal público del socio | `GET /api/portal-clases`, `POST /api/portal-clases/:id/reservas`, `GET /api/portal-clases/mis-reservas`, `POST /api/portal-clases/:id/cancelar` | DNI + código de carné; sin JWT |

## Reglas de negocio

- El DNI tiene 8 dígitos y no se repite. Cada socio recibe un código (`SOC-000001`) que se usa como contenido del QR.
- Una membresía nace como `pendiente_pago`, empieza hoy (o al día siguiente de que termine la vigente, si es una renovación) y pasa a `activa` al registrar el pago.
- El monto del pago debe ser igual al precio del plan. El comprobante se numera `B001-000001`.
- **Pasarela simulada:** el método `en_linea` pide una tarjeta de 16 dígitos y aprueba cualquiera, salvo las que terminan en `0002`, que rechaza (error 402). No se conecta a ninguna pasarela real.
- Solo ingresa quien tiene una membresía activa, pagada y vigente; se registra una asistencia por día.
- **Avisos simulados:** el aviso de vencimiento se guarda en la tabla `avisos` y se imprime en la consola; no se envía ningún correo real. Cada membresía recibe un solo aviso.
- Dar de baja a un socio lo pasa a `inactivo`, y se conserva todo su historial.
- Las clases se programan en dos salas, con máximo de 20 cupos por clase. No se permiten cruces en la misma sala.
- Para reservar se valida DNI + código de carné y una membresía activa/pagada para la fecha de la clase. No se duplican reservas ni se excede el cupo.
- La cancelación se permite hasta dos horas antes del inicio; el cupo queda disponible otra vez.
- La reserva registra un recordatorio simulado una hora antes de la clase. No se envían correos ni mensajes reales.

## Estructura

```
src/
  app.js, server.js, db.js, util.js, consultas.js, seed-demo.js
  middleware/auth.js
  routes/ auth, usuarios, planes, socios, membresias, pagos, asistencias, clases, reportes, avisos
test/api.test.js
```
