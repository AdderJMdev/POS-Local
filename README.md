# POS Local (MVP + Fase 2)

Replica local simplificada de un POS de restaurante con autenticación y permisos por rol, usando Node.js + MySQL.

## Incluye
- **MVP**: configuración, categorías/productos, mesas con QR, carta pública, pedidos, cocina en tiempo real.
- **Fase 2**: pedidos para llevar y delivery local, clientes (factura simple), reservas básicas, reportes + export CSV, tasa de impuesto configurable.
- **Acceso**: inicio de sesión, usuarios y roles con permisos configurables. El administrador puede crear roles, editar usuarios y cambiar contraseñas.

## Cuenta inicial
Al iniciar el backend por primera vez se crea automáticamente el administrador:

- Usuario: `admin`
- Contraseña: `123456`

Cambia la contraseña desde **Usuarios y roles** después del primer ingreso.

### Roles preconfigurados
- **Administrador**: acceso total.
- **Cajero**: pedidos, pagos, clientes, reservas, reportes y consulta de productos/mesas.
- **Cocinero**: solo pantalla de cocina.
- **Mesero**: pedidos, clientes, reservas y consulta de productos/mesas.
- **Repartidor**: solo delivery y entregas.

## Requisitos
- Node.js 22+
- MySQL 8 en local

## Configuración
```bash
cp .env.example .env
npm install
npm install --prefix backend
npm install --prefix frontend
npm run db:setup
npm run db:seed
```

Ajusta `.env` (usuario/clave MySQL, `APP_BASE_URL` para QR).

> Las tablas de usuarios, roles y sesiones se crean automáticamente la primera vez que se inicia el backend.

## Desarrollo
```bash
npm run dev
```
- Frontend: http://localhost:5173
- API: http://localhost:3000/api/health

## Producción local (un solo puerto)
```bash
npm run build
npm run start
```
App: http://localhost:3000

## Rutas principales
- Acceso: `/login`
- Operación: `/`, `/pedidos`, `/cocina`, `/delivery`, `/reservas`, `/clientes`, `/reportes`
- Administración: `/productos`, `/mesas`, `/configuracion`, `/usuarios`
- Carta pública por mesa (QR): `/menu/:token`
- Carta pública para llevar/delivery: `/menu`

## Estructura del proyecto
```text
pos-local/
├── backend/            API Express + MySQL + Socket.IO
│   └── src/
│       ├── auth/       Hash de contraseñas, sesiones y permisos
│       ├── db/         Conexión, esquema, seed y creación de auth
│       ├── middleware/ Autenticación y autorización
│       └── modules/    Rutas por dominio (pedidos, usuarios, roles, etc.)
├── frontend/           React + Vite + Lucide
│   └── src/
│       ├── auth/       Contexto de sesión
│       ├── components/ Componentes compartidos
│       ├── hooks/      Historial, confirmaciones, etc.
│       └── pages/      Vistas del POS y carta pública
├── .env.example
└── INFORME_TECNICO.md  Documentación del módulo de acceso y roles
```

## Scripts
Desde la raíz del proyecto:

| Comando | Descripción |
|---|---|
| `npm run dev` | Backend y frontend en desarrollo |
| `npm run build` | Compila el frontend en `frontend/dist` |
| `npm run start` | Sirve API y frontend compilado en un solo puerto |
| `npm run db:setup` | Crea la base de datos y aplica migraciones |
| `npm run db:seed` | Carga datos de ejemplo |

## Seguridad
- Las contraseñas se almacenan con hash `scrypt` y sal aleatoria.
- La sesión usa una cookie `HttpOnly` con duración de 7 días.
- Cambia la contraseña inicial de `admin` después del primer ingreso.
- No subas el archivo `.env` al repositorio; usa `.env.example` como plantilla.
