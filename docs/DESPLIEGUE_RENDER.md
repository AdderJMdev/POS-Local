# Despliegue en Render

Guía operativa para publicar POS Local con PostgreSQL y un único Web Service.

> Condiciones verificadas en diciembre de 2026. Render puede cambiarlas. Consulta siempre <https://render.com/docs/free> y <https://render.com/pricing>.

## Arquitectura elegida

```text
Navegador
   │ HTTPS
   ▼
Render Web Service (Node/Express)
   ├── /api/*        API REST
   ├── /health       Health check
   ├── /api/files/*  Imágenes almacenadas en PostgreSQL
   └── /*            frontend compilado (frontend/dist)
   │
   ▼
Render PostgreSQL (DATABASE_URL)
```

**Por qué un solo servicio:** evita CORS, problemas de cookies entre dominios y configuración duplicada. El build del frontend se sirve desde Express.

---

## 1. Crear PostgreSQL

1. Render Dashboard → **New → PostgreSQL**.
2. Nombre: `pos-local-db`.
3. Plan: **Free** (si está disponible).
4. Región: la misma del Web Service.
5. Crear y esperar a que esté disponible.
6. Copiar la **Internal Database URL**.

> La base gratuita tiene 1 GB, no tiene backups y expira a los 30 días. Render avisa antes de la fecha límite y deja 14 días de gracia.

---

## 2. Crear el Web Service

1. **New → Web Service**.
2. Conectar el repositorio `AdderJMdev/POS-Local`.
3. Configuración:

| Campo | Valor |
|---|---|
| Runtime | Node |
| Root Directory | *(raíz del repositorio)* |
| Build Command | `npm ci && npm ci --prefix backend && npm ci --prefix frontend --include=dev && npm run build` |
| Start Command | `npm start` |
| Health Check Path | `/health` |
| Auto-Deploy | Sí |

4. Variables de entorno:

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Internal Database URL |
| `DATABASE_SSL` | `false` |
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `COOKIE_SECURE` | `true` |
| `SEED_ADMIN_PASSWORD` | Contraseña segura (mínimo 12 caracteres) |
| `SEED_DEMO_DATA` | `true` |
| `APP_BASE_URL` | *(opcional)* se usa `RENDER_EXTERNAL_URL` automáticamente |

5. Deploy.

En el primer arranque el backend:

1. Crea el esquema si no existe.
2. Inserta los roles preconfigurados.
3. Crea `admin` con `SEED_ADMIN_PASSWORD`.
4. Inserta datos demo si `SEED_DEMO_DATA=true`.
5. Empieza a escuchar en el puerto asignado por Render.

Después del primer arranque puedes eliminar `SEED_ADMIN_PASSWORD` o cambiarla; no se vuelve a usar mientras exista un administrador. Cambia la contraseña desde la aplicación.

---

## 3. Blueprint opcional

El repositorio incluye `render.yaml` con la configuración anterior. Si usas **New → Blueprint**, Render pedirá `SEED_ADMIN_PASSWORD` al crear el servicio.

Si tu cuenta no acepta `plan: free` en Blueprint, crea los servicios manualmente con la sección 2.

---

## 4. Verificación posterior al deploy

```bash
curl https://TU-SERVICIO.onrender.com/health
# {"status":"ok","db":true,"name":"pos-local"}
```

Luego:

1. Abrir `https://TU-SERVICIO.onrender.com/login`.
2. Entrar con `admin` y la contraseña definida.
3. Recargar la página y confirmar que la sesión persiste.
4. Crear un pedido y comprobar Cocina/Delivery.
5. Subir un logo y verificar que se muestra tras un redeploy.
6. Cerrar sesión y comprobar que `/api/auth/me` devuelve 401.

La primera petición tras inactividad puede tardar ~1 minuto.

---

## 5. Actualizaciones y redeploys

- `autoDeploy: true` redespliega al hacer push a `main`.
- El esquema es idempotente: se vuelve a aplicar sin borrar datos.
- Los datos demo solo se insertan si no hay categorías, productos ni mesas.
- El administrador solo se crea si no existe.
- Las imágenes viven en PostgreSQL, así que sobreviven a redeploys.

---

## 6. Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `SESSION_SECRET es obligatorio en producción` | Falta la variable | Definir `SESSION_SECRET` |
| Error de conexión a PostgreSQL | URL incorrecta o SSL | Usar Internal URL y `DATABASE_SSL=false` |
| `password authentication failed` | Credenciales de la URL | Copiar de nuevo la Internal URL |
| El login no persiste | Cookie Secure en HTTP o CORS | Usar HTTPS y `COOKIE_SECURE=true`; para frontend separado definir `FRONTEND_ORIGIN` |
| Primera carga muy lenta | Servicio dormido | Esperar ~1 minuto |
| La base desapareció | Expiró el free tier | Crear otra y volver a desplegar |
| Build falla por Node | Versión no soportada | Usar Node 22–24 (`engines`) |

---

## 7. Costes y alternativas

Para evitar la expiración de 30 días y las suspensiones:

- Actualizar PostgreSQL a un plan de pago (desde ~$6/mes).
- Usar un Web Service siempre activo (desde ~$7/mes).
- O migrar a otro proveedor de PostgreSQL con retención adecuada, previa autorización y revisión de costes.

No se ha añadido ningún proveedor externo.
