import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import {
  House, ClipboardList, ChefHat, CalendarDays, Users, ChartColumn,
  Package, Armchair, Settings, Store, Truck, ShieldCheck, LogOut, UserRound,
} from 'lucide-react';
import { api, assetUrl } from './api/client.js';
import { useAuth } from './auth/AuthContext.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Configuracion from './pages/Configuracion.jsx';
import Productos from './pages/Productos.jsx';
import Mesas from './pages/Mesas.jsx';
import Pedidos from './pages/Pedidos.jsx';
import Cocina from './pages/Cocina.jsx';
import Delivery from './pages/Delivery.jsx';
import MenuPublico from './pages/MenuPublico.jsx';
import Clientes from './pages/Clientes.jsx';
import Reservas from './pages/Reservas.jsx';
import Reportes from './pages/Reportes.jsx';
import Usuarios from './pages/Usuarios.jsx';
import Login from './pages/Login.jsx';

const NAV = [
  { to: '/', end: true, label: 'Inicio', icon: House, permissions: ['dashboard.view'] },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardList, permissions: ['orders.view', 'orders.create'] },
  { to: '/cocina', label: 'Cocina', icon: ChefHat, permissions: ['kitchen.view'] },
  { to: '/delivery', label: 'Delivery', icon: Truck, permissions: ['delivery.view'] },
  { to: '/reservas', label: 'Reservas', icon: CalendarDays, permissions: ['reservations.view', 'reservations.manage'] },
  { to: '/clientes', label: 'Clientes', icon: Users, permissions: ['customers.view', 'customers.manage'] },
  { to: '/reportes', label: 'Reportes', icon: ChartColumn, permissions: ['reports.view'] },
  { to: '/productos', label: 'Productos', icon: Package, permissions: ['products.view', 'products.manage'] },
  { to: '/mesas', label: 'Mesas', icon: Armchair, permissions: ['tables.view', 'tables.manage'] },
  { to: '/configuracion', label: 'Configuración', icon: Settings, permissions: ['settings.manage'] },
  { to: '/usuarios', label: 'Usuarios y roles', icon: ShieldCheck, permissions: ['users.manage'], adminOnly: true },
];

function Layout({ children, settings, user, logout }) {
  const { can, isAdmin } = useAuth();
  const name = settings?.business_name?.trim() || 'POS Local';
  const visibleNav = NAV.filter((item) => (!item.adminOnly || isAdmin) && can(...item.permissions));

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          {settings?.logo_path
            ? <img className="brand-logo" src={assetUrl(settings.logo_path)} alt={name} />
            : <Store size={24} aria-hidden="true" />}
          <span className="brand-name" title={name}>{name}</span>
        </div>
        <nav>
          {visibleNav.map(({ to, end, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={end}><Icon size={18} aria-hidden="true" />{label}</NavLink>
          ))}
        </nav>
        <div className="sidebar-user">
          <span className="sidebar-user-icon"><UserRound size={18} aria-hidden="true" /></span>
          <div className="sidebar-user-info">
            <strong>{user?.username}</strong>
            <span>{user?.role?.name}</span>
          </div>
          <button type="button" className="sidebar-logout" onClick={logout} title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const { user, loading, logout, can, isAdmin } = useAuth();
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    const loadSettings = () => api.get('/api/settings').then(setSettings).catch(() => {});
    loadSettings();
    window.addEventListener('settings:updated', loadSettings);
    return () => window.removeEventListener('settings:updated', loadSettings);
  }, []);

  const isPublicMenu = location.pathname === '/menu' || location.pathname.startsWith('/menu/');
  if (isPublicMenu) {
    return (
      <Routes>
        <Route path="/menu" element={<MenuPublico />} />
        <Route path="/menu/:token" element={<MenuPublico />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  if (loading) {
    return <div className="auth-page"><div className="muted">Cargando…</div></div>;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace state={{ from: location }} />} />
      </Routes>
    );
  }

  const fallback = NAV.find((item) => (!item.adminOnly || isAdmin) && can(...item.permissions))?.to || '/login';
  const guard = (permissions, element) => (
    can(...permissions) ? element : <Navigate to={fallback} replace />
  );

  return (
    <Layout settings={settings} user={user} logout={logout}>
      <Routes>
        <Route path="/login" element={<Navigate to={fallback} replace />} />
        <Route path="/" element={guard(['dashboard.view'], <Dashboard />)} />
        <Route path="/pedidos" element={guard(['orders.view', 'orders.create'], <Pedidos />)} />
        <Route path="/cocina" element={guard(['kitchen.view'], <Cocina />)} />
        <Route path="/delivery" element={guard(['delivery.view'], <Delivery />)} />
        <Route path="/reservas" element={guard(['reservations.view', 'reservations.manage'], <Reservas />)} />
        <Route path="/clientes" element={guard(['customers.view', 'customers.manage'], <Clientes />)} />
        <Route path="/reportes" element={guard(['reports.view'], <Reportes />)} />
        <Route path="/productos" element={guard(['products.view', 'products.manage'], <Productos />)} />
        <Route path="/mesas" element={guard(['tables.view', 'tables.manage'], <Mesas />)} />
        <Route path="/configuracion" element={guard(['settings.manage'], <Configuracion />)} />
        <Route path="/usuarios" element={isAdmin ? <Usuarios /> : <Navigate to={fallback} replace />} />
        <Route path="*" element={<Navigate to={fallback} replace />} />
      </Routes>
    </Layout>
  );
}
