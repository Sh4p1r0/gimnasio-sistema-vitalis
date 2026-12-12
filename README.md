# Sistema de información web para la gestión de un gimnasio

Proyecto del curso Gestión de proyectos (UTP). Es el sistema descrito en el APF1: gestiona socios, membresías, pagos, asistencia y reportes (requisitos RF01 a RF08).

- `backend/`: API en Node.js + Express + SQLite.
- `frontend/`: aplicación web en Angular (login, socios, asistencia, pagos, planes, reportes y usuarios), con tema claro y oscuro (botón de sol y luna en la barra superior; se recuerda tu elección), iconos Lucide y animaciones suaves. Incluye el módulo **Clases y reservas** para programación semanal, cupos y reservas de clases grupales.

## Opción 1: ejecutar todo con un solo comando (la más sencilla)

El frontend ya viene compilado dentro de `backend/public`, así que solo necesitas el backend:

```bash
cd backend
npm install
npm run seed:demo      # opcional: carga datos demo y 21 clases grupales para la semana
npm start
```

Abre http://localhost:3000 e inicia sesión.

## Opción 2: modo desarrollo (para modificar las pantallas)

En una terminal:

```bash
cd backend && npm install && npm start
```

En otra terminal:

```bash
cd frontend
npm install --legacy-peer-deps
npm start              # http://localhost:4200 (usa un proxy hacia la API en el puerto 3000)
```

En modo desarrollo, el portal Angular del socio está en `http://localhost:4200/portal-clases` (también se abre desde el enlace del login y desde Clases y reservas). El backend de puerto 3000 queda como API para Angular y conserva su página HTML compatible en `http://localhost:3000/portal-clases`.

Para volver a compilar el frontend dentro del backend: `npm run build:backend` (en la carpeta `frontend`).
Se necesita Node.js 20.19 o superior (o 22.12 o superior). Si `npm install` falla en el frontend con un error de `edgesOut`, usa la opción `--legacy-peer-deps`, como en los comandos de arriba.

## Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@gimnasio.pe | Admin123! |
| Recepción | recepcion@gimnasio.pe | Recepcion123! |
| Entrenador | entrenador@gimnasio.pe | Entrenador123! |

Cambia estas contraseñas antes de usar el sistema con datos reales.

## Qué puede hacer cada rol

| Pantalla | Administrador | Recepción | Entrenador |
|---|---|---|---|
| Inicio (indicadores y próximos vencimientos) | sí | sí | solo asistencias de hoy |
| Socios (buscar, ver historial, código QR) | crear, editar y dar de baja | crear y editar | solo ver |
| Membresías y pagos con comprobante | sí | sí | no |
| Asistencia por DNI o código QR | sí | sí | sí |
| Planes | crear y editar | ver | ver |
| Reportes (socios activos, vencimientos, ingresos, exportar CSV) | sí | sí | no |
| Usuarios y perfiles | sí | no | no |

## Requisitos del APF1 y su pantalla

| Requisito | Dónde está |
|---|---|
| RF01 Registrar y actualizar socios | Socios |
| RF02 Planes de membresía y vencimientos | Planes y detalle del socio |
| RF03 Asistencia por DNI o código QR | Asistencia (el carné con QR se imprime desde el detalle del socio) |
| RF04 Pagos en línea y presenciales con comprobante | Detalle del socio y Pagos |
| RF05 Avisos de vencimiento | Reportes, pestaña Vencimientos |
| RF06 Reportes | Reportes |
| RF07 Usuarios y perfiles de acceso | Usuarios |
| RF08 Historial de asistencia y pagos | Detalle del socio |

## Clases y reservas grupales

El módulo **Clases y reservas** se integra con los socios y membresías existentes:

- El administrador o recepción programa, edita y desactiva clases por fecha, hora, duración, sala, instructor y cupo.
- Hay dos salas (Sala 1 y Sala 2); el cupo de cada clase no puede superar 20 personas y no se permiten cruces de horario en una misma sala.
- Un socio reserva con su DNI y código de carné. La API valida que su membresía esté activa y pagada en la fecha de la clase, que no repita la reserva y que exista cupo.
- El socio puede consultar sus reservas y cancelarlas con al menos 2 horas de anticipación. Al reservar se registra un recordatorio simulado para una hora antes; no se envía correo o WhatsApp real.
- Administración y recepción pueden consultar la lista de reservas por clase.

En el frontend fuente Angular, la pantalla de gestión está en `frontend/src/app/pages/clases.ts` y el portal público del socio en `frontend/src/app/pages/portal-socio.ts`, registrado como ruta pública `/portal-clases` (sin sesión de administración). Para consultar, reservar y cancelar se usan DNI + código de carné. En el modo de un solo servidor se mantiene una página HTML compatible en `backend/public/portal-clases.html`.

## Qué es simulado

- **Pagos en línea:** la pasarela es simulada. Aprueba cualquier tarjeta de 16 dígitos, salvo las que terminan en `0002`, que rechaza.
- **Avisos de vencimiento:** se guardan en la base de datos y se muestran en pantalla, pero no se envía ningún correo real.
- **Lector QR:** la pantalla Asistencia tiene escáner de cámara con `html5-qrcode`; el campo también acepta el código del carné.
- **Avisos de reserva:** la confirmación se muestra en pantalla; no se envía WhatsApp ni correo real.

## Pruebas

```bash
cd backend && npm test    # 9 pruebas automáticas de la API
```

El detalle de los endpoints y de las reglas de negocio está en `backend/README.md`.
