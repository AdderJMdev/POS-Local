import { useEffect, useState } from 'react';
import { connectSocket } from '../api/socket.js';
import {
  Truck, RefreshCw, Play, CheckCircle2, Check, Wallet, Ban, MapPin,
} from 'lucide-react';
import { api, money } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useOrderStatusHistory } from '../hooks/useOrderStatusHistory.js';
import { useConfirmDialog } from '../hooks/useConfirmDialog.js';
import UndoRedoToolbar from '../components/UndoRedoToolbar.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const STATUS_LIST = [
  ['pending', 'Pendiente'], ['preparing', 'Preparando'], ['ready', 'Listo'],
  ['out_for_delivery', 'En reparto'], ['delivered', 'Entregado'], ['paid', 'Pagado'], ['cancelled', 'Cancelado'],
];
const label = (status) => STATUS_LIST.find(([value]) => value === status)?.[1] || status;

export default function Delivery() {
  const { can } = useAuth();
  const [orders, setOrders] = useState([]);
  const [currency, setCurrency] = useState('PEN');
  const [filter, setFilter] = useState('active');
  const [err, setErr] = useState('');

  const load = async () => {
    const params = new URLSearchParams({ channel: 'delivery' });
    if (filter === 'active') params.set('status', 'pending,preparing,ready,out_for_delivery');
    else if (filter !== 'all') params.set('status', filter);
    const [o, s] = await Promise.all([
      api.get(`/api/orders?${params.toString()}`),
      api.get('/api/settings'),
    ]);
    setOrders(o);
    setCurrency(s?.currency_code || 'PEN');
  };

  useEffect(() => {
    load().catch(e => setErr(e.message));
  }, [filter]);

  useEffect(() => {
    const socket = connectSocket();
    const refresh = () => load().catch(() => {});
    socket.on('orders:created', refresh);
    socket.on('orders:updated', refresh);
    const t = setInterval(refresh, 15000);
    return () => { socket.close(); clearInterval(t); };
  }, [filter]);

  const { confirm, dialogProps } = useConfirmDialog();
  const { history, setStatus, undoStatus, redoStatus } = useOrderStatusHistory(load, setErr, confirm);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><Truck size={26} aria-hidden="true" />Delivery</h1>
          <div className="muted">Pedidos para entrega y reparto</div>
        </div>
        <div className="row">
          <select value={filter} onChange={e => setFilter(e.target.value)} style={{ minWidth: 190 }}>
            <option value="active">Delivery activos</option>
            <option value="all">Todos los estados</option>
            {STATUS_LIST.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
          <button className="btn secondary" onClick={() => load().catch(e => setErr(e.message))}><RefreshCw size={16} aria-hidden="true" />Actualizar</button>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {can('orders.status', 'orders.pay', 'orders.cancel', 'delivery.status', 'kitchen.status') && <UndoRedoToolbar history={history} onUndo={undoStatus} onRedo={redoStatus} label={label} />}
      <div className="list">
        {orders.map(o => (
          <div key={o.id} className={`card order-card ${o.status}`}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row">
                <h3 style={{ margin: 0 }}>Pedido #{o.id}</h3>
                <span className={`badge ${o.status}`}>{label(o.status)}</span>
                <span className="muted">Delivery</span>
              </div>
              <div><strong>{money(o.total_cents, currency)}</strong></div>
            </div>
            <div className="small-muted" style={{ marginTop: 6 }}>
              {new Date(o.created_at).toLocaleString('es-PE')}
            </div>
            {(o.customer_name || o.customer_phone || o.delivery_address || o.customer_note) && (
              <div style={{ marginTop: 8 }}>
                {(o.customer_name || o.customer_phone) && (
                  <div><strong>{o.customer_name || 'Cliente'}</strong>{o.customer_phone ? ` · ${o.customer_phone}` : ''}</div>
                )}
                {o.delivery_address && (
                  <div className="small-muted" style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <MapPin size={13} aria-hidden="true" />{o.delivery_address}
                  </div>
                )}
                {o.customer_note && <div className="small-muted">Nota: {o.customer_note}</div>}
              </div>
            )}
            <div style={{ marginTop: 10 }}>
              {(o.items || []).map(it => (
                <div key={it.id} className="item-row">
                  <div>
                    <span className="order-item-text"><strong>{it.quantity}x</strong> {it.product_name}</span>
                    {it.item_note && <span className="small-muted"> ({it.item_note})</span>}
                  </div>
                  <div className="muted">{money(it.line_total_cents, currency)}</div>
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              {can('orders.status') && o.status === 'pending' && <button className="btn small" onClick={() => setStatus(o, 'preparing')}><Play size={14} aria-hidden="true" />Preparar</button>}
              {can('orders.status') && o.status === 'preparing' && <button className="btn small" onClick={() => setStatus(o, 'ready')}><CheckCircle2 size={14} aria-hidden="true" />Marcar listo</button>}
              {can('orders.status', 'delivery.status') && o.status === 'ready' && <button className="btn small" onClick={() => setStatus(o, 'out_for_delivery')}><Truck size={14} aria-hidden="true" />En reparto</button>}
              {can('orders.status', 'delivery.status', 'kitchen.status') && o.status === 'out_for_delivery' && <button className="btn small" onClick={() => setStatus(o, 'delivered')}><Check size={14} aria-hidden="true" />Entregado</button>}
              {can('orders.pay') && ['ready', 'out_for_delivery', 'delivered'].includes(o.status) && <button className="btn small" onClick={() => setStatus(o, 'paid')}><Wallet size={14} aria-hidden="true" />Marcar pagado</button>}
              {can('orders.cancel') && ['pending', 'preparing', 'ready', 'out_for_delivery'].includes(o.status) && <button className="btn small danger" onClick={() => setStatus(o, 'cancelled')}><Ban size={14} aria-hidden="true" />Cancelar</button>}
            </div>
          </div>
        ))}
        {orders.length === 0 && <div className="card muted">No hay pedidos de delivery para mostrar.</div>}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
