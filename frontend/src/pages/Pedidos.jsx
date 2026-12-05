import { useEffect, useState } from 'react';
import { connectSocket } from '../api/socket.js';
import {
  ClipboardList, RefreshCw, Plus, Trash2, Play, CheckCircle2,
  Truck, Check, Wallet, Ban, Send,
} from 'lucide-react';
import { api, money } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useOrderStatusHistory } from '../hooks/useOrderStatusHistory.js';
import { useConfirmDialog } from '../hooks/useConfirmDialog.js';
import UndoRedoToolbar from '../components/UndoRedoToolbar.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const STATUS = [
  ['pending','Pendiente'], ['preparing','Preparando'], ['ready','Listo'],
  ['out_for_delivery','En reparto'], ['delivered','Entregado'], ['paid','Pagado'], ['cancelled','Cancelado'],
];
const CHANNELS = { table:'Mesa', takeaway:'Para llevar', delivery:'Delivery' };
const label = (s) => STATUS.find(x=>x[0]===s)?.[1] || s;

export default function Pedidos() {
  const { can } = useAuth();
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('');
  const [channelFilter, setChannelFilter] = useState('');
  const [err, setErr] = useState('');
  const [currency, setCurrency] = useState('PEN');
  const [tables, setTables] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [newOrder, setNewOrder] = useState({ channel:'takeaway', table_id:'', customer_id:'', customer_name:'', customer_phone:'', delivery_address:'', customerNote:'', items:[] });
  const [itemDraft, setItemDraft] = useState({ productId:'', quantity:1 });

  const load = async () => {
    const params = new URLSearchParams();
    if (filter) params.set('status', filter);
    if (channelFilter) params.set('channel', channelFilter);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const [o, s] = await Promise.all([api.get(`/api/orders${qs}`), api.get('/api/settings')]);
    setOrders(o); setCurrency(s?.currency_code || 'PEN');
    if (!can('orders.create')) { setTables([]); setProducts([]); setCustomers([]); return; }
    const [t, p, c] = await Promise.allSettled([api.get('/api/tables'), api.get('/api/products?active=true'), api.get('/api/customers')]);
    setTables(t.status === 'fulfilled' ? t.value.filter(x => x.active) : []);
    setProducts(p.status === 'fulfilled' ? p.value : []);
    setCustomers(c.status === 'fulfilled' ? c.value : []);
  };
  useEffect(() => { load().catch(e=>setErr(e.message)); }, [filter, channelFilter]);

  useEffect(() => {
    const socket = connectSocket();
    const refresh = () => load().catch(()=>{});
    socket.on('orders:created', refresh);
    socket.on('orders:updated', refresh);
    return () => socket.close();
  }, [filter]);

  const { confirm, dialogProps } = useConfirmDialog();
  const { history, setStatus, undoStatus, redoStatus } = useOrderStatusHistory(load, setErr, confirm);

  const addItem = () => {
    const pid = Number(itemDraft.productId); const qty = Number(itemDraft.quantity);
    if (!pid || qty <= 0) return;
    setNewOrder(o => ({...o, items: [...o.items, { productId: pid, quantity: qty }]}));
    setItemDraft({ productId:'', quantity:1 });
  };
  const removeItem = (idx) => setNewOrder(o => ({...o, items: o.items.filter((_,i)=>i!==idx)}));
  const createOrder = async (e) => {
    e.preventDefault(); setErr('');
    try {
      if (!newOrder.items.length) throw new Error('Agrega al menos un producto.');
      const payload = { ...newOrder, table_id: newOrder.table_id ? Number(newOrder.table_id) : null, customer_id: newOrder.customer_id ? Number(newOrder.customer_id) : null };
      await api.post('/api/orders', payload);
      setNewOrder({ channel:'takeaway', table_id:'', customer_id:'', customer_name:'', customer_phone:'', delivery_address:'', customerNote:'', items:[] });
      await load();
    } catch(e) { setErr(e.message); }
  };
  const productName = (id) => products.find(p=>p.id===Number(id))?.name || `Producto ${id}`;

  return (
    <div>
      <div className="page-header">
        <div><h1 className="page-title"><ClipboardList size={26} aria-hidden="true" />Pedidos</h1><div className="muted">Gestión de pedidos (mesa / para llevar / delivery)</div></div>
        <div className="row">
          <select value={channelFilter} onChange={e=>setChannelFilter(e.target.value)} style={{minWidth:180}}>
            <option value="">Todos los canales</option>
            <option value="table">Mesa</option><option value="takeaway">Para llevar</option><option value="delivery">Delivery</option>
          </select>
          <select value={filter} onChange={e=>setFilter(e.target.value)} style={{minWidth:200}}>
            <option value="">Todos los estados</option>
            {STATUS.map(([v,l])=><option key={v} value={v}>{l}</option>)}
          </select>
          <button className="btn secondary" onClick={()=>load()}><RefreshCw size={16} aria-hidden="true" />Actualizar</button>
        </div>
      </div>
      {err && <div className="error">{err}</div>}

      {can('orders.create') && <form className="card" onSubmit={createOrder} style={{marginBottom:16}}>
        <h3 className="section-title"><Plus size={18} aria-hidden="true" />Nuevo pedido manual</h3>
        <div className="form-grid">
          <div><label>Canal</label>
            <select value={newOrder.channel} onChange={e=>setNewOrder({...newOrder, channel:e.target.value})}>
              <option value="takeaway">Para llevar</option><option value="table">Mesa</option><option value="delivery">Delivery</option>
            </select>
          </div>
          {newOrder.channel==='table' && <div><label>Mesa</label>
            <select value={newOrder.table_id} onChange={e=>setNewOrder({...newOrder, table_id:e.target.value})}>
              <option value="">Selecciona mesa</option>
              {tables.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>}
          <div><label>Cliente guardado (opcional)</label>
            <select value={newOrder.customer_id} onChange={e=>{const id=e.target.value; const c=customers.find(x=>String(x.id)===String(id)); setNewOrder({...newOrder, customer_id:id, customer_name:c?.name||newOrder.customer_name, customer_phone:c?.phone||newOrder.customer_phone});}}>
              <option value="">Sin cliente</option>
              {customers.map(c=><option key={c.id} value={c.id}>{c.name}{c.phone?` (${c.phone})`:''}</option>)}
            </select>
          </div>
          <div><label>Nombre cliente</label><input value={newOrder.customer_name} onChange={e=>setNewOrder({...newOrder, customer_name:e.target.value})} /></div>
          <div><label>Teléfono</label><input value={newOrder.customer_phone} onChange={e=>setNewOrder({...newOrder, customer_phone:e.target.value})} /></div>
          {newOrder.channel==='delivery' && <div><label>Dirección de entrega</label><input value={newOrder.delivery_address} onChange={e=>setNewOrder({...newOrder, delivery_address:e.target.value})} placeholder="Calle, número, colonia..." /></div>}
        </div>
        <div style={{marginTop:10}}><label>Nota</label><input value={newOrder.customerNote} onChange={e=>setNewOrder({...newOrder, customerNote:e.target.value})} /></div>
        <div className="row" style={{marginTop:12, alignItems:'end'}}>
          <div style={{minWidth:260}}><label>Producto</label>
            <select value={itemDraft.productId} onChange={e=>setItemDraft({...itemDraft, productId:e.target.value})}>
              <option value="">Selecciona producto</option>
              {products.map(p=><option key={p.id} value={p.id}>{p.name} ({money(p.price_cents, currency)})</option>)}
            </select>
          </div>
          <div style={{width:120}}><label>Cantidad</label><input type="number" min="1" value={itemDraft.quantity} onChange={e=>setItemDraft({...itemDraft, quantity:e.target.value})} /></div>
          <button type="button" className="btn secondary" onClick={addItem}><Plus size={16} aria-hidden="true" />Agregar producto</button>
        </div>
        {newOrder.items.length>0 && <div style={{marginTop:10}}>
          {newOrder.items.map((it,idx)=>(
            <div key={idx} className="item-row"><div><span className="order-item-text">{it.quantity}x {productName(it.productId)}</span></div><button type="button" className="btn small danger" onClick={()=>removeItem(idx)}><Trash2 size={14} aria-hidden="true" />Quitar</button></div>
          ))}
        </div>}
        <div style={{marginTop:12}}><button className="btn" type="submit"><Send size={16} aria-hidden="true" />Crear pedido</button></div>
      </form>}
      {can('orders.status', 'orders.pay', 'orders.cancel', 'kitchen.status', 'delivery.status') && <UndoRedoToolbar history={history} onUndo={undoStatus} onRedo={redoStatus} label={label} />}
      <div className="list">
        {orders.map(o => (
          <div key={o.id} className={`card order-card ${o.status}`}>
            <div className="row" style={{justifyContent:'space-between'}}>
              <div className="row">
                <h3 style={{margin:0}}>Pedido #{o.id}</h3>
                <span className={`badge ${o.status}`}>{label(o.status)}</span>
                <span className="muted">{CHANNELS[o.channel] || o.channel}{o.table_name ? ` · ${o.table_name}` : ''}</span>
              </div>
              <div><strong>{money(o.total_cents, currency)}</strong></div>
            </div>
            <div className="small-muted" style={{marginTop:6}}>
              {new Date(o.created_at).toLocaleString('es-PE')}
              {o.customer_name ? ` · Cliente: ${o.customer_name}` : ''}
              {o.customer_phone ? ` (${o.customer_phone})` : ''}
              {o.delivery_address ? ` · Entrega: ${o.delivery_address}` : ''}
              {o.customer_note ? ` · Nota: ${o.customer_note}` : ''}
            </div>
            <div style={{marginTop:10}}>
              {(o.items||[]).map(it => (
                <div key={it.id} className="item-row">
                  <div><span className="order-item-text"><strong>{it.quantity}x</strong> {it.product_name}</span> {it.item_note && <span className="small-muted">({it.item_note})</span>}</div>
                  <div className="muted">{money(it.line_total_cents, currency)}</div>
                </div>
              ))}
            </div>
            <div className="row" style={{marginTop:12}}>
              {can('orders.status') && o.status === 'pending' && <button className="btn small" onClick={()=>setStatus(o,'preparing')}><Play size={14} aria-hidden="true" />Preparar</button>}
              {can('orders.status') && o.status === 'preparing' && <button className="btn small" onClick={()=>setStatus(o,'ready')}><CheckCircle2 size={14} aria-hidden="true" />Marcar listo</button>}
              {can('orders.status', 'delivery.status') && o.status === 'ready' && o.channel === 'delivery' && <button className="btn small" onClick={()=>setStatus(o,'out_for_delivery')}><Truck size={14} aria-hidden="true" />En reparto</button>}
              {can('orders.status', 'kitchen.status', 'delivery.status') && o.status === 'ready' && o.channel !== 'delivery' && <button className="btn small" onClick={()=>setStatus(o,'delivered')}><Check size={14} aria-hidden="true" />Entregado</button>}
              {can('orders.status', 'kitchen.status', 'delivery.status') && o.status === 'out_for_delivery' && <button className="btn small" onClick={()=>setStatus(o,'delivered')}><Check size={14} aria-hidden="true" />Entregado</button>}
              {can('orders.pay') && (o.status === 'ready' || o.status === 'delivered' || o.status === 'out_for_delivery') && <button className="btn small" onClick={()=>setStatus(o,'paid')}><Wallet size={14} aria-hidden="true" />Marcar pagado</button>}
              {can('orders.cancel') && ['pending','preparing','ready','out_for_delivery'].includes(o.status) && <button className="btn small danger" onClick={()=>setStatus(o,'cancelled')}><Ban size={14} aria-hidden="true" />Cancelar</button>}
            </div>
          </div>
        ))}
        {orders.length === 0 && <div className="card muted">No hay pedidos para mostrar.</div>}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
