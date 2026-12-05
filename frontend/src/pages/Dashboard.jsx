import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { House, Clock, ChefHat, CheckCircle2, Wallet, Package, Armchair, Settings } from 'lucide-react';
import { api, money } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Dashboard() {
  const { can } = useAuth();
  const [stats, setStats] = useState({ pending: 0, preparing: 0, ready: 0, sales: 0, currency: 'PEN' });
  useEffect(() => {
    (async () => {
      try {
        const [orders, settings] = await Promise.all([api.get('/api/orders'), api.get('/api/settings')]);
        const today = new Date().toDateString();
        const sales = orders.filter(o => o.status === 'paid' && new Date(o.created_at).toDateString() === today)
          .reduce((s, o) => s + Number(o.total_cents || 0), 0);
        setStats({
          pending: orders.filter(o => o.status === 'pending').length,
          preparing: orders.filter(o => o.status === 'preparing').length,
          ready: orders.filter(o => o.status === 'ready').length,
          sales,
          currency: settings?.currency_code || 'PEN',
        });
      } catch { /* ignore */ }
    })();
  }, []);

  const Card = ({ to, label, value, sub, icon: Icon }) => (
    <Link to={to} className="card" style={{ display: 'block' }}>
      <h3 className="stat-title"><Icon size={18} aria-hidden="true" />{label}</h3>
      <div className="stat">{value}</div>
      {sub && <div className="muted">{sub}</div>}
    </Link>
  );

  const QuickLink = ({ to, label, sub, icon: Icon }) => (
    <Link className="card quick-link" to={to}>
      <span className="quick-link-icon"><Icon size={22} aria-hidden="true" /></span>
      <span>
        <strong>{label}</strong>
        <span className="muted" style={{ display: 'block' }}>{sub}</span>
      </span>
    </Link>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><House size={26} aria-hidden="true" />Inicio</h1>
          <div className="muted">Resumen rápido del POS local</div>
        </div>
      </div>
      {can('orders.view') && <div className="grid cards">
        <Card to="/pedidos" label="Pendientes" value={stats.pending} sub="Pedidos por preparar" icon={Clock} />
        <Card to="/pedidos" label="En preparación" value={stats.preparing} sub="En cocina" icon={ChefHat} />
        <Card to="/pedidos" label="Listos" value={stats.ready} sub="Por entregar" icon={CheckCircle2} />
        <Card to="/pedidos" label="Ventas de hoy" value={money(stats.sales, stats.currency)} sub="Pedidos pagados" icon={Wallet} />
      </div>}
      <div className="grid cards" style={{ marginTop: 16 }}>
        {can('kitchen.view') && <QuickLink to="/cocina" label="Cocina" sub="Ver pedidos activos en tiempo real" icon={ChefHat} />}
        {can('products.view') && <QuickLink to="/productos" label="Productos" sub="Gestionar categorías y carta" icon={Package} />}
        {can('tables.view') && <QuickLink to="/mesas" label="Mesas y QR" sub="Crear mesas y generar códigos QR" icon={Armchair} />}
        {can('settings.manage') && <QuickLink to="/configuracion" label="Configuración" sub="Datos del negocio y moneda" icon={Settings} />}
      </div>
    </div>
  );
}
