# Sistema de información web para la gestión de un gimnasio

Proyecto del curso **Gestión de proyectos (UTP)**, basado en el APF1 (requisitos RF01 a RF08). Es una aplicación web con **Node.js + Express** en el backend y **Angular 21** en el frontend. Gestiona socios, membresías, pagos, asistencia, clases grupales y reservas, y incluye un panel administrativo y un portal público del socio.

> Las capturas de este README están en `docs/screenshots/` y fueron tomadas con la base de datos demo cargada. Muestran el tema claro; la aplicación también tiene tema oscuro.

## Capturas del sistema

### Inicio
![Panel de inicio del sistema](docs/screenshots/dashboard.png)

### Socios
![Lista de socios](docs/screenshots/socios.png)

### Detalle de socio
![Detalle del socio con QR, membresías, pagos y asistencias](docs/screenshots/socio-detalle.png)

### Clases y reservas (panel)
![Agenda semanal, cupos y gestión de clases](docs/screenshots/clases.png)

### Portal del socio
![Plan de sala para elegir lugar](docs/screenshots/portal-plano.png)

## Qué hay de nuevo

- **Portal del socio con plano de sala:** el socio elige una clase y después un lugar numerado. Zumba y Funcional usan distribución en media luna; Spinning y actividades de bike usan filas.
- **Estados del plano:** verde = libre, naranja = seleccionado, gris = ocupado. El número queda guardado en la reserva y no se permite que dos socios ocupen el mismo lugar.
- **Agenda semanal en el panel:** navegación por día y “Toda la semana”, filtros por estado y por cupo, búsqueda de reservas y contadores de ocupación.
- **Portal público:** el socio consulta clases, reserva y cancela sin entrar con una cuenta administrativa. Usa DNI + código de carné.
- **Tema claro/oscuro** y ajustes básicos de móvil en el portal y en el panel.
- **Migración a `node:sqlite`:** el backend ya no usa `better-sqlite3` ni necesita compilar dependencias nativas con C++.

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

En desarrollo, el panel está en `http://localhost:4200` y el portal del socio en `http://localhost:4200/portal-clases`. El backend compilado sigue disponible en `http://localhost:3000`, incluido `http://localhost:3000/portal-clases`.

Para volver a compilar el frontend dentro del backend: `npm run build:backend` (en la carpeta `frontend`). Ese script compila y copia el build a `backend/public`; en Windows PowerShell puede fallar por `rm -rf`, así que ejecutalo desde Git Bash o copiá `dist/frontend/browser` manualmente.

Se necesita **Node.js 24 LTS** (recomendado). `node:sqlite` viene integrado en Node 24; en algunas versiones de Node 22 puede requerir `--experimental-sqlite`. Node 20 no sirve. Si `npm install` falla en el frontend con un error de `edgesOut`, usa `--legacy-peer-deps`, como en los comandos de arriba.

## Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@gimnasio.pe | Admin123! |
| Recepción | recepcion@gimnasio.pe | Recepcion123! |
| Entrenador | entrenador@gimnasio.pe | Entrenador123! |

Cambia estas contraseñas antes de usar el sistema con datos reales.

### Socio de prueba para el portal

| Socio | DNI | Código de carné |
|---|---|---|
| María Castillo Ruiz | 70123456 | SOC-000001 |

Ese socio tiene membresía mensual activa en el demo y sirve para probar el portal: entramos a `/portal-clases`, elegimos una clase futura y un lugar. El carné es el código `SOC-xxxxxx`, no una contraseña.

## Qué puede hacer cada rol

| Pantalla | Administrador | Recepción | Entrenador |
|---|---|---|---|
| Inicio (indicadores y próximos vencimientos) | sí | sí | solo asistencias de hoy |
| Socios (buscar, ver historial, código QR) | crear, editar y dar de baja | crear y editar | solo ver |
| Membresías y pagos con comprobante | sí | sí | no |
| Asistencia por DNI o código QR | sí | sí | sí |
| Planes | crear y editar | ver | ver |
| Clases y reservas | gestionar horario y reservas | gestionar horario y reservas | consultar horario y sus reservas |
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

El módulo se integra con socios y membresías existentes.

### Panel de administración (`/clases`)

- Programar, editar y desactivar clases por fecha, hora, duración, sala, instructor y cupo.
- Dos salas (Sala 1 y Sala 2); cupo máximo 20 por clase y no se permiten cruces de horario en la misma sala.
- Agenda semanal con navegación por día y vista semanal; filtros por “próximas”, “con cupos libres”, “todos los estados”, “en curso”, “finalizadas” y “desactivadas”.
- Búsqueda de reservas y listado por clase. Los contadores muestran reservas, cupo y lugares libres.
- Enlace al portal del socio y botón para programar una clase nueva.

### Portal del socio (`/portal-clases`)

- Pantalla pública: el socio entra con **DNI + código de carné**, sin sesión administrativa.
- Calendario semanal, filtro por actividad y estados (disponible, reservada, completa, en curso).
- Al pulsar **Elegir lugar**, aparece el plano de la sala:
  - Media luna para clases grupales.
  - Filas para Spinning y actividades de bike.
  - Números 1 a 20; verde libre, naranja seleccionado, gris ocupado.
- Al confirmar, se guarda el lugar en la reserva. Se validan membresía vigente, que no exista otra reserva duplicada, que haya cupo y que el socio no tenga otra clase en el mismo horario.
- El socio puede ver sus reservas y cancelar con al menos 2 horas de anticipación. El cupo se libera al cancelar.
- Se registra un recordatorio simulado para una hora antes; no se envía correo ni WhatsApp real.

### Reglas de negocio

- La membresía debe estar activa y vigente en la fecha de la clase.
- No se permiten reservas duplicadas del mismo socio en la misma clase.
- No se supera el cupo y no se pueden doble reservar lugares.
- No se permiten clases cruzadas en la misma sala.
- La cancelación requiere 2 horas de anticipación.
- Duración de clase: entre 15 y 180 minutos. Cupo: entre 1 y 20.

En el frontend fuente Angular, la pantalla de gestión está en `frontend/src/app/pages/clases.ts` y el portal público del socio en `frontend/src/app/pages/portal-socio.ts`, registrado como ruta pública `/portal-clases` (sin sesión de administración). Para consultar, reservar y cancelar se usan DNI + código de carné. Esa misma ruta se sirve en el backend compilado (`/portal-clases` en el puerto 3000).

## Qué es simulado

- **Pagos en línea:** la pasarela es simulada. Aprueba cualquier tarjeta de 16 dígitos, salvo las que terminan en `0002`, que rechaza.
- **Avisos de vencimiento:** se guardan en la base de datos y se muestran en pantalla, pero no se envía ningún correo real.
- **Lector QR:** la pantalla Asistencia tiene escáner de cámara con `html5-qrcode`; el campo también acepta el código del carné.
- **Avisos de reserva:** la confirmación se muestra en pantalla; no se envía WhatsApp ni correo real.

## Pruebas

```bash
cd backend && npm test    # 9 pruebas automáticas de la API
```

## Solución de problemas

- **`Cannot find module 'node:sqlite'`:** tu Node es antiguo. Usá Node 24 LTS (o una versión de Node 22 con `node:sqlite` disponible/habilitada).
- **`npm install` falla por dependencias nativas:** con la versión actual no debería pasar porque se quitó `better-sqlite3`. Si tenés un `node_modules` muy viejo, hacé una instalación limpia.
- **`npm run build:backend` falla en PowerShell por `rm -rf`:** usá Git Bash o copiá el build manualmente a `backend/public`.
- **El portal queda en blanco o sin datos:** verificá que el backend esté en el puerto 3000 y que el frontend use el proxy hacia `/api`.
- **La cámara QR no funciona:** abrí por `localhost` o HTTPS; por IP HTTP el navegador bloquea la cámara.
- **Puerto 3000 u 8080 ocupado:** cambiá `PORT` al arrancar el backend y ajustá el proxy del frontend si usás modo desarrollo.

## Notas de seguridad y uso real

- Las credenciales y los datos de este repositorio son de demo. Cambiá contraseñas y no uses la base demo con información real.
- En producción definí `JWT_SECRET` y serví la app por HTTPS.
- El portal del socio valida DNI + código de carné. Es una credencial compartida y de baja entropía: sirve para un gimnasio pequeño, pero no es autenticación fuerte. Si necesitás más seguridad, la siguiente evolución es un acceso con código de un solo uso por SMS/mail o un login con cuenta, manteniendo la reserva ligada al socio.
- Los pagos en línea, los avisos y los recordatorios son simulados. No los uses para cobros o notificaciones reales sin integrar los servicios correspondientes.

## API (resumen)

Base: `/api`.

- `POST /auth/login` para el personal.
- Rutas de administración con JWT (admin, recepción o entrenador según la pantalla).
- `GET/POST /api/portal-clases` y `POST /api/portal-clases/:id/reservas` para el portal público, con DNI + código de carné y sin JWT.

Los endpoints y reglas completos están en [`backend/README.md`](backend/README.md).
