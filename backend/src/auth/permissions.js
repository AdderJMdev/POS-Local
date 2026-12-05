export const PERMISSION_GROUPS = [
  {
    key: 'general',
    label: 'General',
    permissions: [
      { key: 'dashboard.view', label: 'Ver inicio y resumen' },
    ],
  },
  {
    key: 'orders',
    label: 'Pedidos',
    permissions: [
      { key: 'orders.view', label: 'Ver pedidos' },
      { key: 'orders.create', label: 'Crear pedidos' },
      { key: 'orders.status', label: 'Cambiar estados de pedido' },
      { key: 'orders.pay', label: 'Marcar pedidos como pagados' },
      { key: 'orders.cancel', label: 'Cancelar pedidos' },
    ],
  },
  {
    key: 'kitchen',
    label: 'Cocina',
    permissions: [
      { key: 'kitchen.view', label: 'Ver pantalla de cocina' },
      { key: 'kitchen.status', label: 'Avanzar estados en cocina' },
    ],
  },
  {
    key: 'delivery',
    label: 'Delivery',
    permissions: [
      { key: 'delivery.view', label: 'Ver pedidos de delivery' },
      { key: 'delivery.status', label: 'Gestionar reparto y entregas' },
    ],
  },
  {
    key: 'reservations',
    label: 'Reservas',
    permissions: [
      { key: 'reservations.view', label: 'Ver reservas' },
      { key: 'reservations.manage', label: 'Crear y editar reservas' },
    ],
  },
  {
    key: 'customers',
    label: 'Clientes',
    permissions: [
      { key: 'customers.view', label: 'Ver clientes' },
      { key: 'customers.manage', label: 'Crear y editar clientes' },
    ],
  },
  {
    key: 'reports',
    label: 'Reportes',
    permissions: [
      { key: 'reports.view', label: 'Ver reportes y exportar' },
    ],
  },
  {
    key: 'products',
    label: 'Productos',
    permissions: [
      { key: 'products.view', label: 'Ver productos y categorías' },
      { key: 'products.manage', label: 'Gestionar productos y categorías' },
    ],
  },
  {
    key: 'tables',
    label: 'Mesas',
    permissions: [
      { key: 'tables.view', label: 'Ver mesas y códigos QR' },
      { key: 'tables.manage', label: 'Gestionar mesas y códigos QR' },
    ],
  },
  {
    key: 'settings',
    label: 'Configuración',
    permissions: [
      { key: 'settings.manage', label: 'Editar configuración del negocio' },
    ],
  },
  {
    key: 'admin',
    label: 'Administración (solo administrador)',
    permissions: [
      { key: 'users.manage', label: 'Gestionar usuarios y roles', adminOnly: true },
      { key: 'maintenance.clear', label: 'Limpiar base de datos', adminOnly: true },
    ],
  },
];

export const ALL_PERMISSIONS = PERMISSION_GROUPS.flatMap((group) => group.permissions.map((item) => item.key));
export const ADMIN_ONLY_PERMISSIONS = PERMISSION_GROUPS
  .flatMap((group) => group.permissions)
  .filter((item) => item.adminOnly)
  .map((item) => item.key);
export const ASSIGNABLE_PERMISSIONS = ALL_PERMISSIONS.filter((key) => !ADMIN_ONLY_PERMISSIONS.includes(key));

export function sanitizePermissions(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item) => ASSIGNABLE_PERMISSIONS.includes(item)))];
}

export function parsePermissions(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return sanitizePermissions(parsed);
  } catch {
    return [];
  }
}

export const DEFAULT_ROLES = [
  {
    code: 'admin',
    name: 'Administrador',
    isAdmin: true,
    permissions: ALL_PERMISSIONS,
  },
  {
    code: 'cashier',
    name: 'Cajero',
    isAdmin: false,
    permissions: [
      'dashboard.view',
      'orders.view', 'orders.create', 'orders.status', 'orders.pay', 'orders.cancel',
      'reservations.view', 'reservations.manage',
      'customers.view', 'customers.manage',
      'reports.view',
      'products.view',
      'tables.view',
    ],
  },
  {
    code: 'cook',
    name: 'Cocinero',
    isAdmin: false,
    permissions: ['kitchen.view', 'kitchen.status'],
  },
  {
    code: 'waiter',
    name: 'Mesero',
    isAdmin: false,
    permissions: [
      'dashboard.view',
      'orders.view', 'orders.create', 'orders.status',
      'reservations.view', 'reservations.manage',
      'customers.view', 'customers.manage',
      'products.view',
      'tables.view',
    ],
  },
  {
    code: 'courier',
    name: 'Repartidor',
    isAdmin: false,
    permissions: ['delivery.view', 'delivery.status'],
  },
];
