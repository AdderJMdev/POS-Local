# Informe técnico — Módulo de autenticación, usuarios y roles

**Proyecto:** POS Local  
**Fecha:** 04/12/2026  
**Alcance:** Implementación de inicio de sesión, roles con permisos configurables, gestión de usuarios y protección de la API.

---

## 1. Objetivo

Incorporar control de acceso al POS Local, que anteriormente funcionaba sin autenticación. El sistema debía permitir:

- Una cuenta inicial de administrador.
- Roles preconfigurados para cajero, cocinero, mesero y repartidor.
- Creación y edición de roles con permisos mediante interruptores.
- Confirmación con contraseña del administrador al crear un rol.
- Gestión de usuarios y contraseñas por parte del administrador.
- Restricción real de accesos tanto en la interfaz como en el backend.

---

## 2. Resultado general

Se implementó un sistema de autenticación basado en sesiones con cookie `HttpOnly`, contraseñas cifradas con `scrypt` y autorización por permisos.

La cuenta inicial se crea automáticamente en el primer arranque o al ejecutar `npm run db:seed`:

| Campo | Valor |
|---|---|
| Usuario | `admin` |
| Contraseña | `SEED_ADMIN_PASSWORD` o una contraseña aleatoria mostrada una sola vez |

No existe una contraseña fija en el código. La carta pública (`/menu` y `/menu/:token`) permanece accesible sin sesión para que los clientes puedan consultar y crear pedidos.

---

## 3. Arquitectura

### Backend

- **Autenticación:** sesiones persistidas en PostgreSQL.
- **Contraseñas:** hash `scrypt` con sal aleatoria y comparación en tiempo constante.
- **Autorización:** middleware que resuelve el usuario desde la cookie y valida permisos por endpoint.
- **Administración:** rutas exclusivas para usuarios con rol administrador.

### Frontend

- **Contexto global de autenticación:** `AuthContext`.
- **Login:** página dedicada con marca dinámica del negocio.
- **Rutas protegidas:** cada página valida los permisos del usuario.
- **Menú dinámico:** solo muestra las secciones permitidas.
- **Cierre de sesión:** botón en la barra lateral.
- **Manejo de sesión expirada:** el cliente API notifica cuando recibe `401`.

---

## 4. Base de datos

Las tablas de autenticación (`roles`, `users` y `sessions`) se crean automáticamente al iniciar el backend, junto con el resto del esquema PostgreSQL.

### `roles`

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | BIGINT PK | Identificador |
| `code` | VARCHAR(40) UNIQUE NULL | Código interno de roles preconfigurados |
| `name` | VARCHAR(80) | Nombre editable del rol |
| `permissions` | TEXT | Lista JSON de permisos |
| `is_admin` | TINYINT(1) | Indica acceso total |
| `created_at`, `updated_at` | DATETIME(3) | Auditoría básica |

### `users`

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | BIGINT PK | Identificador |
| `username` | VARCHAR(60) UNIQUE | Nombre de usuario |
| `password_hash` | VARCHAR(255) | Hash `scrypt` |
| `role_id` | BIGINT FK | Rol asignado |
| `active` | TINYINT(1) | Permite bloquear el acceso |
| `created_at`, `updated_at` | DATETIME(3) | Auditoría básica |

### `sessions`

| Campo | Tipo | Descripción |
|---|---|---|
| `token` | CHAR(64) PK | Token aleatorio de sesión |
| `user_id` | BIGINT FK | Usuario propietario |
| `expires_at` | DATETIME(3) | Expiración |
| `created_at` | DATETIME(3) | Fecha de creación |

La sesión tiene una duración de **7 días**. El token se guarda en la cookie `pos_session` con `HttpOnly`, `SameSite=Lax` y `Secure` en producción. El valor de la cookie se firma con HMAC-SHA256 usando `SESSION_SECRET`.

---

## 5. Permisos implementados

| Clave | Descripción |
|---|---|
| `dashboard.view` | Ver inicio y resumen |
| `orders.view` | Ver pedidos |
| `orders.create` | Crear pedidos |
| `orders.status` | Cambiar estados de pedido |
| `orders.pay` | Marcar pedidos como pagados |
| `orders.cancel` | Cancelar pedidos |
| `kitchen.view` | Ver cocina |
| `kitchen.status` | Avanzar estados en cocina |
| `delivery.view` | Ver delivery |
| `delivery.status` | Gestionar reparto y entregas |
| `reservations.view` | Ver reservas |
| `reservations.manage` | Crear y editar reservas |
| `customers.view` | Ver clientes |
| `customers.manage` | Crear y editar clientes |
| `reports.view` | Ver reportes y exportar |
| `products.view` | Ver productos y categorías |
| `products.manage` | Gestionar productos y categorías |
| `tables.view` | Ver mesas y QR |
| `tables.manage` | Gestionar mesas y QR |
| `settings.manage` | Editar configuración del negocio |
| `users.manage` | Gestionar usuarios y roles (solo administrador) |
| `maintenance.clear` | Limpiar base de datos (solo administrador) |

Los permisos `users.manage` y `maintenance.clear` están marcados como exclusivos del administrador y no pueden asignarse a otros roles.

---

## 6. Roles preconfigurados

| Permiso | Administrador | Cajero | Cocinero | Mesero | Repartidor |
|---|:---:|:---:|:---:|:---:|:---:|
| Inicio | ✓ | ✓ | — | ✓ | — |
| Ver pedidos | ✓ | ✓ | — | ✓ | — |
| Crear pedidos | ✓ | ✓ | — | ✓ | — |
| Cambiar estado | ✓ | ✓ | — | ✓ | — |
| Pagar pedidos | ✓ | ✓ | — | — | — |
| Cancelar pedidos | ✓ | ✓ | — | — | — |
| Cocina | ✓ | — | ✓ | — | — |
| Delivery | ✓ | — | — | — | ✓ |
| Reservas | ✓ | ✓ | — | ✓ | — |
| Clientes | ✓ | ✓ | — | ✓ | — |
| Reportes | ✓ | ✓ | — | — | — |
| Ver productos | ✓ | ✓ | — | ✓ | — |
| Gestionar productos | ✓ | — | — | — | — |
| Ver mesas | ✓ | ✓ | — | ✓ | — |
| Gestionar mesas | ✓ | — | — | — | — |
| Configuración | ✓ | — | — | — | — |
| Usuarios y roles | ✓ | — | — | — | — |
| Limpieza de BD | ✓ | — | — | — | — |

El rol **Administrador** siempre conserva todos los permisos y no puede quedarse sin acceso.

---

## 7. Endpoints principales

### Autenticación

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/login` | Inicia sesión y entrega cookie |
| GET | `/api/auth/me` | Devuelve usuario, rol y permisos |
| POST | `/api/auth/logout` | Cierra la sesión actual |

### Roles

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/roles/catalog` | Catálogo de permisos agrupados |
| GET | `/api/roles` | Lista de roles |
| POST | `/api/roles` | Crea rol; exige contraseña del administrador |
| PUT | `/api/roles/:id` | Edita nombre y permisos |

### Usuarios

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/users` | Lista de usuarios |
| POST | `/api/users` | Crea usuario |
| PUT | `/api/users/:id` | Edita usuario, rol, estado y contraseña |

Las rutas de usuarios y roles están protegidas con `requireAdmin`.

---

## 8. Reglas de autorización de pedidos

El cambio de estado de un pedido valida permisos específicos:

| Estado destino | Permisos aceptados |
|---|---|
| `paid` | `orders.pay` |
| `cancelled` | `orders.cancel` |
| `delivered` | `orders.status`, `kitchen.status` o `delivery.status` |
| `out_for_delivery` | `orders.status`, `kitchen.status` o `delivery.status` |
| `pending`, `preparing`, `ready` | `orders.status`, `kitchen.status` o `delivery.status` |

Esto evita que un cocinero marque pagos o que un repartidor cancele pedidos.

---

## 9. Interfaz de usuario

### Nuevas páginas

- **`/login`**: inicio de sesión con marca y logo configurables.
- **`/usuarios`**: administración de roles y usuarios, visible solo para el administrador.

### Administración de roles

- Nombre del rol editable.
- Permisos agrupados por módulo.
- Interruptores accesibles para activar o desactivar permisos.
- Contraseña del administrador obligatoria al crear un rol.
- El rol administrador mantiene todos los permisos fijos.

### Administración de usuarios

- Crear usuarios con rol y contraseña.
- Editar nombre, rol y estado.
- Cambiar contraseña; si se deja vacía, se conserva la actual.
- Editar la propia cuenta del administrador.
- Activar o desactivar usuarios con confirmación.
- Validación para conservar al menos un administrador activo.

### Adaptación por permisos

- El menú lateral se filtra automáticamente.
- Productos, Mesas, Clientes y Reservas se muestran en modo lectura si el rol no tiene permiso de gestión.
- Los botones de pago, cancelación, cocina y reparto se ocultan cuando el rol no puede ejecutar la acción.
- La limpieza de base de datos solo se muestra al administrador.

---

## 10. Archivos principales

### Backend — nuevos

```text
backend/src/auth/password.js
backend/src/auth/permissions.js
backend/src/auth/session.js
backend/src/middleware/auth.js
backend/src/db/authSetup.js
backend/src/modules/auth/auth.routes.js
backend/src/modules/roles/roles.routes.js
backend/src/modules/users/users.routes.js
```

### Backend — modificados

```text
backend/src/app.js
backend/src/server.js
backend/src/utils/http.js
backend/src/modules/orders/orders.routes.js
backend/src/modules/categories/categories.routes.js
backend/src/modules/products/products.routes.js
backend/src/modules/tables/tables.routes.js
backend/src/modules/customers/customers.routes.js
backend/src/modules/reservations/reservations.routes.js
backend/src/modules/reports/reports.routes.js
backend/src/modules/settings/settings.routes.js
backend/src/modules/maintenance/maintenance.routes.js
```

### Frontend — nuevos

```text
frontend/src/auth/AuthContext.jsx
frontend/src/pages/Login.jsx
frontend/src/pages/Usuarios.jsx
```

### Frontend — modificados

```text
frontend/src/main.jsx
frontend/src/App.jsx
frontend/src/api/client.js
frontend/src/styles.css
frontend/src/pages/Dashboard.jsx
frontend/src/pages/Pedidos.jsx
frontend/src/pages/Cocina.jsx
frontend/src/pages/Delivery.jsx
frontend/src/pages/Configuracion.jsx
frontend/src/pages/Productos.jsx
frontend/src/pages/Mesas.jsx
frontend/src/pages/Clientes.jsx
frontend/src/pages/Reservas.jsx
README.md
```

---

## 11. Verificación realizada

- `npm run build` del frontend: **correcto**.
- `node --check` de todos los archivos del backend: **correcto**.
- Pruebas de API:
  - Login con `admin` y la contraseña definida en `SEED_ADMIN_PASSWORD`.
  - Consulta de sesión con `/api/auth/me`.
  - Cierre de sesión y rechazo posterior con `401`.
  - Creación de rol sin contraseña: rechazada con `403`.
  - Creación de rol con contraseña incorrecta: rechazada con `403`.
  - Creación de rol con contraseña correcta: exitosa.
  - Creación de usuario y login con su rol.
  - Rechazo de acceso a usuarios para rol cocinero.
  - Rechazo de pago para rol cocinero.
  - Rechazo de edición de configuración para rol cocinero.
  - Protección del último administrador activo.
  - Cambio de contraseña y login con la nueva contraseña.

Los datos de prueba utilizados durante la verificación fueron eliminados al finalizar.

---

## 12. Limitaciones y recomendaciones

1. **Sin límite de intentos de login.** Se recomienda añadir bloqueo temporal o rate limiting para producción.
2. **Cambio de contraseña no revoca sesiones existentes.** Sería recomendable invalidar las demás sesiones del usuario al cambiar su contraseña.
3. **Cookie sin flag `Secure`.** Es correcto para HTTP local; en producción con HTTPS debe activarse `Secure`.
4. **Sin bitácora de auditoría.** No se registra quién creó, editó o desactivó usuarios y roles.
5. **Roles sin eliminación.** No se implementó borrar roles; solo creación y edición. Un rol con usuarios asignados requeriría reasignación previa.
6. **Permisos planos.** No existe herencia entre roles ni permisos por sucursal; el modelo actual es suficiente para un POS local.

---

## 13. Conclusión

El módulo de autenticación y autorización quedó operativo de extremo a extremo. La protección no depende únicamente de la interfaz: cada endpoint valida la sesión y los permisos correspondientes. La administración de roles y usuarios queda centralizada en el administrador, con contraseñas cifradas y confirmación explícita para la creación de roles.
