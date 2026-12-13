# Contexto del proyecto — Sistema de Gimnasio (versión mejorada)

Documento para pasar contexto a otra IA (Claude) o a otra persona. Resume qué es el proyecto, cómo está armado y qué se mejoró respecto de la base original.

---

## 1. Qué es

Sistema web para la gestión de un gimnasio. Proyecto del curso **Gestión de proyectos (UTP)**, basado en los requisitos RF01 a RF08 del APF1.

La base original fue provista por Claude. Esta versión mantiene la misma arquitectura y añade mejoras de usabilidad, demo y responsividad sin cambiar el alcance funcional.

---

## 2. Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 21 (standalone components, signals, templates inline) |
| Estilos | CSS propio con variables de tema claro/oscuro (sin Tailwind) |
| Backend | Node.js + Express 5 |
| Base de datos | SQLite con `node:sqlite` (integrado en Node) |
| Autenticación | JWT + bcryptjs |
| QR de socios | `qrcode` (genera el QR del carné) |
| Escáner QR | `html5-qrcode` (cámara del dispositivo) |
| PDF | `jspdf` (comprobantes y reportes) |

---

## 3. Cómo ejecutar

### Opción A — solo backend (recomendada para demo)

El frontend compilado vive en `backend/public`.

```bash
cd backend
npm install
npm run seed:demo   # opcional: datos de ejemplo
npm start           # http://localhost:3000
```

### Opción B — desarrollo (para modificar pantallas)

Dos terminales:

```bash
# Terminal 1
cd backend && npm install && npm start

# Terminal 2
cd frontend
npm install --legacy-peer-deps
npm start           # http://localhost:4200 (proxy /api -> 3000)
```

Para volver a compilar el frontend dentro del backend:

```bash
cd frontend
npm run build:backend
```

> Angular 21 genera el build en `dist/frontend/browser`; el script lo copia a `backend/public`.

### Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@gimnasio.pe | Admin123! |
| Recepción | recepcion@gimnasio.pe | Recepcion123! |
| Entrenador | entrenador@gimnasio.pe | Entrenador123! |

---

## 4. Estructura

```
gimnasio-sistema/
├── backend/
│   ├── data/                  # BD SQLite
│   ├── public/                # frontend compilado (Angular)
│   ├── src/
│   │   ├── routes/            # auth, socios, planes, membresías, pagos, asistencias, reportes, avisos, usuarios, portal-clases
│   │   ├── middleware/        # autenticación y roles
│   │   ├── app.js             # Express app
│   │   ├── server.js          # arranque
│   │   ├── db.js              # conexión SQLite y esquema
│   │   ├── consultas.js       # membresiaVigente(), porVencer()
│   │   ├── util.js            # fechas (America/Lima), validaciones
│   │   └── seed-demo.js       # datos de ejemplo
│   └── test/                  # pruebas de API
├── frontend/
│   └── src/app/
│       ├── core/              # api.service, auth.service, theme.service, toast.service, guards, models
│       ├── layout/            # shell (sidebar + topbar)
│       ├── pages/             # dashboard, socios, socio-detalle, asistencia, clases, recepcion,
│       │                      # pagos, planes, reportes, usuarios, login
│       └── shared/            # icono, iconos, modal, pago-modal, avatar, pipes, utils
├── README.md                  # README actualizado
└── CONTEXTO.md                # este documento
```

---

## 5. Roles y acceso

| Pantalla | Admin | Recepción | Entrenador |
|---|---|---|---|
| Inicio | sí | sí | solo asistencias de hoy |
| Socios | crear/editar/baja | crear/editar | solo ver |
| Detalle socio | sí | sí | solo ver |
| Asistencia | sí | sí | sí |
| Recepción | sí | sí | no |
| Pagos | sí | sí | no |
| Planes | crear/editar | ver | ver |
| Reportes | sí | sí | no |
| Usuarios | sí | no | no |

El menú lateral se filtra según el rol (`layout/shell.ts`).

---

## 6. Funcionalidad por pantalla

- **Inicio**: KPIs (socios vigentes, por vencer, asistencias de hoy, ingresos del mes), próximos vencimientos y últimas asistencias.
- **Socios**: búsqueda por DNI/nombre/código, filtro por estado, alta de socio.
- **Detalle socio**: datos, QR del carné, membresías (crear, pagar, anular), pagos, historial de asistencias, imprimir carné, descargar PDF del socio.
- **Asistencia**: registro por DNI o código de carné, escáner QR con cámara, lista de asistencias del día.
- **Recepción**: pantalla dedicada de entrada, campo con autofocus, resultado verde/rojo grande, lista de asistencias del día.
- **Pagos**: cobro de membresías pendientes, historial con rango de fechas, exportar CSV, descargar PDF.
- **Planes**: alta y edición de planes (duración y precio).
- **Clases y reservas**: horario semanal por fecha, dos salas, clases de hasta 20 personas, administración del horario, reserva con DNI + código del carné, validación de membresía vigente, consulta de cupos y cancelación hasta 2 horas antes. La pantalla Angular de gestión está en `pages/clases.ts` y el portal público del socio en `pages/portal-socio.ts`; se sirven en `/clases` y `/portal-clases`, incluido el backend compilado.
- **Reportes**: socios activos, vencimientos (por vencer y vencidos), ingresos por día/mes, avisos de vencimiento, exportar CSV/PDF.
- **Usuarios**: alta, edición, activación/desactivación.
- **Login**: autenticación, tema claro/oscuro recordado.

---

## 7. Requisitos del APF1

| Requisito | Dónde está |
|---|---|
| RF01 Registrar y actualizar socios | Socios, detalle del socio |
| RF02 Planes de membresía y vencimientos | Planes, detalle del socio |
| RF03 Asistencia por DNI o código QR | Asistencia, Recepción |
| RF04 Pagos con comprobante | Detalle del socio, Pagos |
| RF05 Avisos de vencimiento | Reportes > Vencimientos |
| RF06 Reportes | Reportes |
| RF07 Usuarios y perfiles | Usuarios |
| RF08 Historial de asistencia y pagos | Detalle del socio |

---

## 8. Mejoras implementadas en esta versión

Respecto de la base original:

1. **Página Recepción (`/recepcion`)**: pantalla completa para la entrada del gimnasio. Campo de código con autofocus, resultado verde/rojo gigante, lista de asistencias del día. Ícono `id-card` en el menú.
2. **Escáner QR con cámara**: botón "Escanear con cámara" en Asistencia. Usa `html5-qrcode`, abre modal, escanea el QR del carné y registra la asistencia. Fallback de cámara trasera a frontal y mensaje de error visible.
3. **Comprobante PDF**: con `jspdf`, botón "Descargar PDF" en detalle del socio (datos + pagos) y en Reportes > Pagos (reporte del rango).
4. **Fix de responsividad en tablas**: se agregó `.tabla-scroll` a las tablas que desbordaban el layout (Usuarios, Pagos, Inicio, Detalle socio, Reportes). Se corrigió el corte de correos largos.
5. **Fix de íconos**: se reemplazó `picture-as-pdf` (inexistente) por `receipt-text`; se agregó ícono al botón "Anular"; Recepción usa `id-card`.
6. **Barra de ingresos responsive**: se apila en pantallas menores a 600px.

---

## 9. Cambios técnicos relevantes

- `frontend/package.json`: nuevas dependencias `html5-qrcode` y `jspdf`.
- `frontend/angular.json`: presupuesto de bundle subido (initial: warning 1MB, error 2MB) por el peso de `jspdf`/`html5-qrcode`.
- `frontend/src/styles.css`: `.tabla-scroll` aplicado, `overflow-wrap: anywhere` en `td`, `.celda-email`, `.cab-pagos`, media query de `.barra-fila`.
- `frontend/src/app/app.routes.ts`: ruta `/recepcion` con `rolGuard('admin', 'recepcion')`.
- `frontend/src/app/layout/shell.ts`: entrada "Recepción" en el menú.
- `backend/src/util.js`: fechas en zona `America/Lima` (no UTC).
- `backend/src/routes/asistencias.js`: valida membresía activa y vigente antes de registrar.
- `backend/src/routes/pagos.js`: al registrar pago, activa la membresía (`estado = 'activa'`).

---

## 10. Qué sigue simulado (no real)

- **Pasarela de pagos**: aprueba cualquier tarjeta de 16 dígitos, salvo las que terminan en `0002`.
- **Avisos por correo**: se guardan en BD y se muestran en pantalla, pero no se envía correo real.
- **Facturación SUNAT**: no implementada.

---

## 11. Módulo de clases grupales y reservas (agregado)

- `clases_grupales`: horario, duración, sala, cupo máximo de 20, instructor y estado.
- `reservas_clases`: reservas activas/canceladas, con unicidad por clase y socio.
- Reglas: membresía activa y pagada para la fecha de la clase; no duplicar reserva; no superar aforo; no solapar clases en la misma sala; cancelar con dos horas de anticipación.
- El comando `npm run seed:demo` crea 21 clases de muestra para siete días cuando el calendario está vacío, incluso si la base ya tenía socios.

## 12. Decisiones de alcance

- **SQLite es suficiente** para una sola PC de recepción. No se migra a PostgreSQL/MySQL en esta etapa.
- **La app está pensada para PC.** El responsive móvil es básico; no se promete como funcionalidad. Recepción y Asistencia sí funcionan en móvil por ser formularios simples.
- **No se agregan** pasarela real, PWA, rutinas; quedan como mejoras futuras.

---

## 13. Endpoints principales (API)

Base: `/api`

- `POST /auth/login`
- `GET/POST/PUT/DELETE /socios`, `GET /socios/:id/historial`
- `GET/POST/PUT /planes`
- `GET/POST /membresias`, `POST /membresias/:id/anular`, `GET /membresias/por-vencer`
- `GET/POST /pagos`
- `GET/POST /asistencias`
- `GET /reportes/socios-activos`, `GET /reportes/vencimientos`, `GET /reportes/ingresos`
- `POST /avisos/vencimientos`, `GET /avisos`
- `GET/POST/PUT /usuarios`

Todas requieren JWT excepto el login.

---

## 14. Pendientes / mejoras futuras

- Paginación y ordenamiento en tablas.
- Búsqueda global con Ctrl + K.
- Banner "vence en 3 días" con botón de renovar en el detalle del socio.
- Envío real de avisos por correo o WhatsApp.
- Pasarela de pagos real (Culqi/Niubiz/Yape).
- Facturación electrónica SUNAT.
- PWA con carné digital del socio.

---

## 15. Notas para la IA que retome el proyecto

- Respetar el estilo: componentes standalone, templates inline, CSS con variables (`--acento`, `--surface`, etc.), íconos desde `shared/iconos.ts`.
- No inventar íconos: si un nombre no está en `ICONOS`, no se renderiza nada.
- Las tablas deben ir dentro de `<div class="tabla-scroll">` para no romper el layout.
- Las fechas del backend usan `America/Lima`; no cambiar a UTC sin revisar vencimientos y asistencias.
- Para probar la cámara, usar `localhost` o HTTPS. Por IP HTTP el navegador bloquea la cámara.
- El build se copia a `backend/public` con `npm run build:backend` desde `frontend/`.
