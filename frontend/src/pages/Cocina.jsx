import { useEffect, useState } from 'react';
import { connectSocket } from '../api/socket.js';
import { ChefHat, RefreshCw, Play, CheckCircle2, Check, Truck } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useOrderStatusHistory } from '../hooks/useOrderStatusHistory.js';
import { useConfirmDialog } from '../hooks/useConfirmDialog.js';
import UndoRedoToolbar from '../components/UndoRedoToolbar.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const labels = {
  pending: 'Pendiente', preparing: 'Preparando', ready: 'Listo',
  out_for_delivery: 'En reparto', delivered: 'Entregado', paid: 'Pagado', cancelled: 'Cancelado',
};
const label = (status) => labels[status] || status;
const channelLabel = { table: 'Mesa', takeaway: 'Para llevar', delivery: 'Delivery' };

export default function Cocina() {
  const { can } = useAuth();
  const [orders, setOrders] = useState([]);
  const [err, setErr] = useState('');

  const load = async () => {
    const data = await api.get('/api/orders?status=pending,preparing,ready');
    setOrders(data);
  };
  useEffect(() => { load().catch(e=>setErr(e.message)); }, []);
  useEffect(() => {
    const socket = connectSocket();
    const refresh = () => load().catch(()=>{});
    socket.on('orders:created', refresh);
    socket.on('orders:updated', refresh);
    const t = setInterval(refresh, 10000); // fallback
    return () => { socket.close(); clearInterval(t); };
  }, []);

  const { confirm, dialogProps } = useConfirmDialog();
  const { history, setStatus, undoStatus, redoStatus } = useOrderStatusHistory(load, setErr, confirm);

  return (
    <div>
      <div className="page-header">
        <div><h1 className="page-title"><ChefHat size={26} aria-hidden="true" />Cocina</h1><div className="muted">Pedidos activos en tiempo real</div></div>
        <button className="btn secondary" onClick={()=>load()}><RefreshCw size={16} aria-hidden="true" />Actualizar</button>
      </div>
      {err && <div className="error">{err}</div>}
      {can('kitchen.status') && <UndoRedoToolbar history={history} onUndo={undoStatus} onRedo={redoStatus} label={label} />}
      <div className="kitchen-grid">
        {orders.map(o => (
          <div key={o.id} className={`kitchen-card ${o.status}`}>
            <div className="row" style={{justifyContent:'space-between'}}>
              <h3>#{o.id} · {o.table_name || channelLabel[o.channel] || 'Pedido'}</h3>
              <span className={`badge ${o.status}`}>{labels[o.status] || o.status}</span>
            </div>
            <div className="small-muted">
              {new Date(o.created_at).toLocaleTimeString('es-PE', {hour:'2-digit', minute:'2-digit'})}
              {' · '}{channelLabel[o.channel] || o.channel}
              {o.customer_name ? ` · ${o.customer_name}` : ''}
            </div>
            {o.delivery_address && <div style={{marginTop:8}}><strong>Entrega:</strong> {o.delivery_address}</div>}
            {o.customer_note && <div style={{marginTop:8}}><strong>Nota:</strong> {o.customer_note}</div>}
            <ul className="kitchen-items">
              {(o.items||[]).map(it => <li key={it.id}><span className="order-item-text"><strong>{it.quantity}x</strong> {it.product_name}</span> {it.item_note ? <span className="small-muted">({it.item_note})</span> : null}</li>)}
            </ul>
            {can('kitchen.status') && <div className="row">
              {o.status === 'pending' && <button className="btn" onClick={()=>setStatus(o,'preparing')}><Play size={16} aria-hidden="true" />Empezar</button>}
              {o.status === 'preparing' && <button className="btn" onClick={()=>setStatus(o,'ready')}><CheckCircle2 size={16} aria-hidden="true" />Listo</button>}
              {o.status === 'ready' && o.channel !== 'delivery' && <button className="btn secondary" onClick={()=>setStatus(o,'delivered')}><Check size={16} aria-hidden="true" />Entregado</button>}
              {o.status === 'ready' && o.channel === 'delivery' && <button className="btn secondary" onClick={()=>setStatus(o,'out_for_delivery')}><Truck size={16} aria-hidden="true" />En reparto</button>}
            </div>}
          </div>
        ))}
        {orders.length === 0 && <div className="card muted">No hay pedidos activos en cocina.</div>}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
