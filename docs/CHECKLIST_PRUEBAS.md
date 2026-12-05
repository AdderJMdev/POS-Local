# Checklist de pruebas

Fecha de ejecución local: 2026-12-04/05  
Entorno: Node.js 22, PostgreSQL 19 embebido (compatible con PostgreSQL 16+), Linux.

> Estado de Render: **no se desplegó** desde este entorno por no disponer de credenciales de Render. Las pruebas de Render quedan pendientes y se indican al final.

## Código y build

| Prueba | Resultado |
|---|---|
| `node --check` de todos los archivos del backend | ✅ |
| `npm ci` / instalación con lockfile | ✅ |
| `npm run build` del frontend | ✅ |
| Arranque del backend contra PostgreSQL | ✅ |
| Arranque con base vacía (esquema + admin + seed) | ✅ |
| Simulación producción: `NODE_ENV=production` + base vacía | ✅ |
| `RENDER_EXTERNAL_URL` genera enlaces QR públicos | ✅ |
| Reinicio sin duplicar roles/usuarios/datos | ✅ |
| `GET /health` | ✅ `{"status":"ok","db":true}` |
| `GET /api/health` | ✅ |
| Cierre ordenado con SIGTERM | ✅ (implementado; verificado por arranque/parada) |

## Base de datos

| Prueba | Resultado |
|---|---|
| Crear esquema desde cero con `npm run db:setup` | ✅ |
| Ejecutar el esquema dos veces (idempotencia) | ✅ |
| Ejecutar `npm run db:seed` dos veces | ✅ sin duplicados |
| Creación de las 5 tablas de dominio + roles/users/sessions/files | ✅ |
| Claves foráneas, CHECK e índices | ✅ definidos en `schema.sql` |
| Operaciones CRUD principales | ✅ clientes, productos, categorías, mesas, reservas |
| Transacción de creación de pedido + ítems | ✅ |
| Rollback ante error | ✅ implementado con cliente dedicado |
| Importes en centavos (INTEGER) | ✅ 19000 = S/ 190.00 |
| Recuentos y sumas con `pg` | ✅ convertidos a Number |
| Reset de identidad tras limpieza | ✅ `ALTER COLUMN id RESTART WITH 1` |

## Aplicación

| Prueba | Resultado |
|---|---|
| Login con administrador | ✅ |
| Persistencia de sesión en `/api/auth/me` | ✅ |
| Persistencia de sesión tras reiniciar el backend | ✅ |
| `/api/auth/me` no expone el token de sesión | ✅ |
| Logout invalida la sesión | ✅ `/api/auth/me` devuelve 401 |
| Rutas protegidas sin sesión | ✅ 401 |
| Permisos de rol cocinero | ✅ puede cocina; 403 en usuarios/configuración |
| Creación de rol con contraseña de administrador | ✅ |
| Creación/edición de usuarios y contraseñas | ✅ |
| Protección del último administrador activo | ✅ 400 |
| Cambio de contraseña invalida sesiones anteriores | ✅ 401 |
| Cambio de la propia contraseña conserva la sesión actual | ✅ |
| Pedido público desde carta QR | ✅ |
| Cambio de estado y pago | ✅ |
| Reportes por día/canal/productos | ✅ |
| Export CSV | ✅ |
| Socket.IO `orders:created` | ✅ |
| Rutas SPA (`/login`, `/menu/:token`) desde Express | ✅ |
| Subida de logo e imagen de producto | ✅ guardadas en PostgreSQL |
| Lectura pública de `/api/files/:id` | ✅ `image/png` |
| Limpieza por secciones | ✅ incluye archivos |
| Reservas con zona horaria | ✅ frontend envía ISO; backend guarda `TIMESTAMPTZ` |
| CORS mismo origen | ✅ no se habilita CORS si `FRONTEND_ORIGIN` está vacío |
| CORS con `FRONTEND_ORIGIN` | ✅ `Allow-Origin` exacto + credenciales |
| CORS separado con dos dominios reales | ⚠️ no probado en Render |

## Seguridad

| Prueba | Resultado |
|---|---|
| Contraseñas con `scrypt` | ✅ |
| Sesión opaca + HMAC-SHA256 | ✅ |
| Cookie `HttpOnly` y `SameSite=Lax` | ✅ |
| Cookie `Secure` en producción | ✅ condicionada a `COOKIE_SECURE`/`NODE_ENV` |
| Límite de intentos de login | ✅ 429 tras 10 intentos |
| Cookie `Secure` en `NODE_ENV=production` | ✅ verificada en cabecera `Set-Cookie` |
| Arranque en producción sin `SESSION_SECRET` | ✅ falla con mensaje claro |
| Errores 500 sin SQL ni stack al cliente | ✅ |
| `.env` fuera de Git | ✅ |
| Sin contraseña fija `123456` | ✅ |
| Búsqueda de secretos en el repo | ✅ sin hallazgos |
| Tipo de archivo no permitido en upload | ✅ 400 |
| `npm audit` backend | ✅ 0 vulnerabilidades |
| `npm audit` frontend | ⚠️ React Router 6 (advisories de SSR/redirect; app sin SSR) |

## Pendiente de verificar en Render

Estas pruebas requieren una cuenta y un despliegue real:

- [ ] Build en la infraestructura de Render.
- [ ] Conexión con la Internal Database URL.
- [ ] Primer arranque automático (esquema + admin + seed).
- [ ] Health check `/health` en verde.
- [ ] Persistencia de sesión tras suspensión/reactivación.
- [ ] Subida de imágenes y persistencia tras redeploy.
- [ ] Funcionamiento de Socket.IO en producción.
- [ ] Expiración/renovación de la base gratuita.

## Comandos de referencia

```bash
# Backend
cd backend
DATABASE_URL="$DATABASE_URL" npm run db:setup
DATABASE_URL="$DATABASE_URL" SEED_ADMIN_PASSWORD='TU_CLAVE_SEGURA' npm run db:seed

# Arranque
DATABASE_URL=... SESSION_SECRET=... NODE_ENV=production COOKIE_SECURE=true npm start

# Salud
curl http://localhost:3000/health
```
