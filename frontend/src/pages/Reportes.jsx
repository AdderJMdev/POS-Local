import { useEffect, useState } from 'react';
import {
  ChartColumn, RefreshCw, Download, ClipboardList, Wallet,
  TrendingUp, Ban, CalendarDays, ShoppingBag, Package,
} from 'lucide-react';
import { api, API_BASE, money } from '../api/client.js';

const today = () => new Date().toISOString().slice(0,10);
const daysAgo = (n) => new Date(Date.now()-n*86400000).toISOString().slice(0,10);

export default function Reportes() {
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(today());
  const [data, setData] = useState(null);
  const [currency, setCurrency] = useState('PEN');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const [r,s] = await Promise.all([api.get(`/api/reports/summary?from=${from}&to=${to}`), api.get('/api/settings')]);
      setData(r); setCurrency(s?.currency_code || 'PEN'); setErr('');
    } catch(e){ setErr(e.message); }
  };
  useEffect(()=>{ load(); }, []);

  const exportCsv = () => { window.open(`${API_BASE}/api/reports/export.csv?from=${from}&to=${to}`, '_blank'); };
  const channelLabel = { table:'Mesa', takeaway:'Para llevar', delivery:'Delivery' };

  return (
    <div>
      <div className="page-header">
        <div><h1 className="page-title"><ChartColumn size={26} aria-hidden="true" />Reportes</h1><div className="muted">Ventas y actividad (local)</div></div>
        <div className="row">
          <input type="date" value={from} onChange={e=>setFrom(e.target.value)} />
          <input type="date" value={to} onChange={e=>setTo(e.target.value)} />
          <button className="btn secondary" onClick={load}><RefreshCw size={16} aria-hidden="true" />Aplicar</button>
          <button className="btn" onClick={exportCsv}><Download size={16} aria-hidden="true" />Exportar CSV</button>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {data && (
        <>
          <div className="grid cards">
            <div className="card"><h3 className="stat-title"><ClipboardList size={18} aria-hidden="true" />Pedidos</h3><div className="stat">{data.summary.orders_count}</div><div className="muted">En el periodo</div></div>
            <div className="card"><h3 className="stat-title"><Wallet size={18} aria-hidden="true" />Ventas pagadas</h3><div className="stat">{money(data.summary.paid_total_cents, currency)}</div><div className="muted">Solo pedidos pagados</div></div>
            <div className="card"><h3 className="stat-title"><TrendingUp size={18} aria-hidden="true" />Total bruto</h3><div className="stat">{money(data.summary.gross_total_cents, currency)}</div><div className="muted">Sin cancelados</div></div>
            <div className="card"><h3 className="stat-title"><Ban size={18} aria-hidden="true" />Cancelados</h3><div className="stat">{data.summary.cancelled_count}</div><div className="muted">Pedidos cancelados</div></div>
          </div>

          <div className="split" style={{marginTop:16}}>
            <div className="card">
              <h3 className="section-title"><CalendarDays size={18} aria-hidden="true" />Ventas por día</h3>
              <div className="table-wrap"><table><thead><tr><th>Día</th><th>Pedidos</th><th>Pagado</th></tr></thead>
                <tbody>
                  {data.byDay.map(d => <tr key={String(d.day)}><td>{String(d.day).slice(0,10)}</td><td>{d.orders_count}</td><td>{money(d.paid_total_cents, currency)}</td></tr>)}
                  {data.byDay.length===0 && <tr><td colSpan="3" className="muted">Sin datos.</td></tr>}
                </tbody></table></div>
            </div>
            <div className="card">
              <h3 className="section-title"><ShoppingBag size={18} aria-hidden="true" />Por canal</h3>
              <div className="table-wrap"><table><thead><tr><th>Canal</th><th>Pedidos</th><th>Pagado</th></tr></thead>
                <tbody>
                  {data.byChannel.map(c => <tr key={c.channel}><td>{channelLabel[c.channel] || c.channel}</td><td>{c.orders_count}</td><td>{money(c.paid_total_cents, currency)}</td></tr>)}
                  {data.byChannel.length===0 && <tr><td colSpan="3" className="muted">Sin datos.</td></tr>}
                </tbody></table></div>
            </div>
          </div>

          <div className="card" style={{marginTop:16}}>
            <h3 className="section-title"><Package size={18} aria-hidden="true" />Productos más vendidos</h3>
            <div className="table-wrap"><table><thead><tr><th>Producto</th><th>Cantidad</th><th>Total</th></tr></thead>
              <tbody>
                {data.topProducts.map((p,i)=><tr key={i}><td>{p.product_name}</td><td>{p.qty}</td><td>{money(p.total_cents, currency)}</td></tr>)}
                {data.topProducts.length===0 && <tr><td colSpan="3" className="muted">Sin datos.</td></tr>}
              </tbody></table></div>
          </div>
        </>
      )}
    </div>
  );
}
