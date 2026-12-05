# POS Local — demo para Render

POS de restaurante simplificado: configuración, productos, mesas con QR, carta pública, pedidos, cocina, delivery, clientes, reservas y reportes.

**Stack:** Node.js 22 + Express + PostgreSQL + Socket.IO · React 18 + Vite + Lucide.

> ⚠️ **Demo, no producción.** El plan gratuito de Render suspende los servicios por inactividad y la base PostgreSQL gratuita caduca a los 30 días. No uses esta demo para ventas reales ni datos personales.

---

## Requisitos

- Node.js 22–24
- PostgreSQL 16 o superior (local o Render)
- npm

---

## Instalación local

```bash
git clone https://github.com/AdderJMdev/POS-Local.git
cd POS-Local

cp .env.example .env
# Edita .env con tu DATABASE_URL y un SESSION_SECRET seguro

createdb pos_local

npm install
npm install --prefix backend
npm install --prefix frontend

npm run db:setup
npm run db:seed
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:3000/api/health
- Salud: http://localhost:3000/health

### Administrador inicial

No hay contraseña fija. `db:seed` (o el primer arranque) crea el usuario `admin` usando:

1. `SEED_ADMIN_PASSWORD` si está definida (mínimo 12 caracteres).
2. Si no está definida, genera una contraseña aleatoria y la muestra **una sola vez** en la consola.

Después de iniciar sesión, cámbiala desde **Usuarios y roles**.

### Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL |
| `SESSION_SECRET` | En producción | Secreto de al menos 32 caracteres para firmar la cookie |
| `DATABASE_SSL` | No | `true` si el proveedor exige TLS |
| `COOKIE_SECURE` | No | `true` en producción con HTTPS |
| `FRONTEND_ORIGIN` | No | Origen exacto del frontend si se despliega separado |
| `APP_BASE_URL` | No | URL pública para generar enlaces/QR. En Render se usa `RENDER_EXTERNAL_URL` |
| `SEED_ADMIN_PASSWORD` | No | Contraseña del administrador inicial |
| `SEED_DEMO_DATA` | No | `true` para insertar datos de ejemplo al arrancar |
| `MAX_UPLOAD_BYTES` | No | Tamaño máximo de imagen (por defecto 5 MB) |
| `PORT` | No | Render lo inyecta automáticamente |

Genera el secreto con:

```bash
openssl rand -hex 32
```

---

## Base de datos

El esquema está en `backend/src/db/schema.sql` y es **idempotente**. Se ejecuta:

- Al iniciar el backend.
- Con `npm run db:setup`.
- Con `npm run db:seed`.

Incluye todas las tablas, claves foráneas, índices y restricciones. No crea la base de datos: debes crearla antes (`createdb pos_local` o el panel de Render).

### Datos de demostración

`npm run db:seed` inserta categorías, productos y mesas solo si no hay categorías, productos ni mesas. También crea el administrador si no existe. Se puede ejecutar varias veces sin duplicar datos.

Las imágenes subidas (logo y productos) se guardan en PostgreSQL, no en disco local, para que sobrevivan a reinicios de Render.

---

## Scripts

Desde la raíz:

| Comando | Descripción |
|---|---|
| `npm run dev` | Backend y frontend en desarrollo |
| `npm run build` | Compila el frontend |
| `npm start` | Producción: sirve API + frontend compilado |
| `npm run db:setup` | Crea/actualiza el esquema |
| `npm run db:seed` | Esquema + administrador + datos demo |

---

## Despliegue en Render

La opción recomendada es **un solo Web Service** que sirve el frontend compilado desde Express. Así no hay problemas de CORS ni de cookies entre dominios.

### Opción A — Blueprint (`render.yaml`)

1. En Render: **New → Blueprint**.
2. Conecta este repositorio.
3. Render leerá `render.yaml` y creará:
   - PostgreSQL `pos-local-db` (plan free).
   - Web Service `pos-local`.
4. Define `SEED_ADMIN_PASSWORD` con una contraseña segura cuando lo solicite.
5. Deploy.

### Opción B — Manual

**PostgreSQL**

1. **New → PostgreSQL**.
2. Plan gratuito, misma región que el Web Service.
3. Copia la **Internal Database URL**.

**Web Service**

- Repository: este repositorio.
- Runtime: Node.
- Root Directory: raíz del repositorio.
- Build Command:
  ```bash
  npm ci && npm ci --prefix backend && npm ci --prefix frontend --include=dev && npm run build
  ```
- Start Command:
  ```bash
  npm start
  ```
- Health Check Path: `/health`
- Variables:
  - `NODE_ENV=production`
  - `DATABASE_URL=<Internal Database URL>`
  - `DATABASE_SSL=false`
  - `SESSION_SECRET=<openssl rand -hex 32>`
  - `COOKIE_SECURE=true`
  - `SEED_ADMIN_PASSWORD=<contraseña segura>`
  - `SEED_DEMO_DATA=true` (opcional)

El backend crea el esquema y el administrador automáticamente al arrancar. No necesitas ejecutar comandos manuales ni usar una Shell.

### Frontend separado (opcional)

Si prefieres un Static Site:

- Build: `npm ci && npm run build` con Root Directory `frontend`.
- Publish Directory: `dist`.
- Variable `VITE_API_URL=https://tu-backend.onrender.com`.
- En el backend: `FRONTEND_ORIGIN=https://tu-frontend.onrender.com` y `COOKIE_SECURE=true`.
- Añade un rewrite SPA `/* → /index.html`.

La opción de un solo servicio es la recomendada y la que usa `render.yaml`.

---

## Limitaciones del plan gratuito

Según las condiciones vigentes de Render (verifica siempre la documentación oficial):

- El Web Service gratuito se suspende tras ~15 minutos sin tráfico y tarda ~1 minuto en despertar.
- 750 horas de instancia al mes por workspace.
- PostgreSQL gratuito: 1 GB, sin backups, expira a los 30 días desde su creación (más 14 días de gracia antes de borrarse).
- No hay disco persistente, Shell ni jobs one-off en servicios gratuitos.
- No se garantiza disponibilidad, latencia ni persistencia.

Por eso el proyecto crea el esquema y el admin automáticamente al arrancar, y guarda las imágenes en PostgreSQL.

Para una demo permanente o datos reales, usa un plan de pago o un PostgreSQL con retención adecuada.

---

## Seguridad

- Contraseñas con `scrypt` y sal aleatoria.
- Sesiones opacas de 256 bits, firmadas con HMAC-SHA256 y persistidas en PostgreSQL.
- Cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción.
- Límite de intentos de login: 10 por IP+usuario cada 15 minutos.
- Autorización por permisos en cada endpoint.
- Los errores 500 no exponen SQL ni stack traces al cliente.
- `.env` y `node_modules` están excluidos del repositorio.

---

## Estructura

```text
pos-local/
├── backend/
│   ├── src/
│   │   ├── auth/          Hash, sesiones y permisos
│   │   ├── config/        Variables de entorno
│   │   ├── db/            Pool PostgreSQL, esquema, bootstrap y seed
│   │   ├── middleware/    Autenticación, autorización y uploads
│   │   └── modules/       Rutas por dominio
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/           Cliente HTTP y Socket.IO
│   │   ├── auth/          Contexto de sesión
│   │   ├── components/    Componentes compartidos
│   │   ├── hooks/         Historial y confirmaciones
│   │   └── pages/         Vistas del POS y carta pública
│   └── package.json
├── docs/
│   ├── DESPLIEGUE_RENDER.md
│   └── CHECKLIST_PRUEBAS.md
├── render.yaml
├── .env.example
└── INFORME_TECNICO.md
```

## Rutas

- Acceso: `/login`
- Operación: `/`, `/pedidos`, `/cocina`, `/delivery`, `/reservas`, `/clientes`, `/reportes`
- Administración: `/productos`, `/mesas`, `/configuracion`, `/usuarios`
- Carta pública: `/menu` y `/menu/:token`
- Salud: `/health` y `/api/health`

## Documentación

- [Despliegue en Render](docs/DESPLIEGUE_RENDER.md)
- [Checklist de pruebas](docs/CHECKLIST_PRUEBAS.md)
- [Informe de migración a PostgreSQL/Render](docs/INFORME_MIGRACION_RENDER.md)
- [Informe técnico de autenticación y roles](INFORME_TECNICO.md)
