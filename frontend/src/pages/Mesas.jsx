import { useEffect, useState } from 'react';
import { Armchair, Plus, QrCode, ExternalLink, Copy, RefreshCw, Power, Printer } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Mesas() {
  const { can } = useAuth();
  const canManage = can('tables.manage');
  const [tables, setTables] = useState([]);
  const [name, setName] = useState('');
  const [seats, setSeats] = useState('');
  const [qr, setQr] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => setTables(await api.get('/api/tables'));
  useEffect(() => { load().catch(e=>setErr(e.message)); }, []);

  const create = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post('/api/tables', { name, seats: seats ? Number(seats) : null });
      setName(''); setSeats(''); setMsg('Mesa creada.');
      await load();
    } catch (e) { setErr(e.message); }
  };

  const toggle = async (t) => { await api.put(`/api/tables/${t.id}`, { ...t, active: !t.active }); await load(); };
  const regen = async (t) => {
    if (!confirm(`¿Regenerar QR de "${t.name}"? El QR anterior dejará de funcionar.`)) return;
    await api.post(`/api/tables/${t.id}/regenerate-token`, {}); await load();
    if (qr?.id === t.id) showQr({ ...t });
  };
  const showQr = async (t) => { try { setQr(await api.get(`/api/tables/${t.id}/qr`)); } catch(e){ setErr(e.message); } };
  const copy = async (url) => { try { await navigator.clipboard.writeText(url); setMsg('Enlace copiado.'); } catch { setMsg('No se pudo copiar automáticamente.'); } };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title"><Armchair size={26} aria-hidden="true" />Mesas</h1><div className="muted">Crea mesas y genera códigos QR para la carta</div></div></div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="split">
        <div className="card">
          <h3 className="section-title"><Armchair size={18} aria-hidden="true" />Mesas registradas</h3>
          {canManage && <>
            <form onSubmit={create}>
              <div className="form-grid">
                <div><label>Nombre</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Ej. Mesa 1" required /></div>
                <div><label>Asientos (opcional)</label><input type="number" min="1" value={seats} onChange={e=>setSeats(e.target.value)} /></div>
              </div>
              <div style={{marginTop:12}}><button className="btn" type="submit"><Plus size={16} aria-hidden="true" />Crear mesa</button></div>
            </form>
            <hr className="sep" />
          </>}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Mesa</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {tables.map(t => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.name}</strong>
                      <div className="small-muted">{t.seats ? `${t.seats} asientos` : 'Sin asientos'}</div>
                    </td>
                    <td><span className={`badge ${t.active ? 'ready':'cancelled'}`}>{t.active ? 'Activa' : 'Inactiva'}</span></td>
                    <td className="row">
                      <button className="btn small secondary" onClick={()=>showQr(t)}><QrCode size={14} aria-hidden="true" />Ver QR</button>
                      <a className="btn small secondary" href={t.menu_url} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden="true" />Abrir carta</a>
                      <button className="btn small secondary" onClick={()=>copy(t.menu_url)}><Copy size={14} aria-hidden="true" />Copiar enlace</button>
                      {canManage && <button className="btn small secondary" onClick={()=>regen(t)}><RefreshCw size={14} aria-hidden="true" />Regenerar QR</button>}
                      {canManage && <button className="btn small secondary" onClick={()=>toggle(t)}><Power size={14} aria-hidden="true" />{t.active ? 'Desactivar':'Activar'}</button>}
                    </td>
                  </tr>
                ))}
                {tables.length === 0 && <tr><td colSpan="3" className="muted">No hay mesas.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 className="section-title"><QrCode size={18} aria-hidden="true" />Código QR</h3>
          {!qr && <div className="muted">Selecciona “Ver QR” en una mesa.</div>}
          {qr && (
            <div>
              <div style={{marginBottom:8}}><strong>{qr.name}</strong></div>
              <img src={qr.qrDataUrl} alt={`QR ${qr.name}`} style={{width:280,maxWidth:'100%',border:'1px solid #eee',borderRadius:8,background:'#fff'}} />
              <div className="small-muted" style={{marginTop:8, wordBreak:'break-all'}}>{qr.url}</div>
              <div className="row" style={{marginTop:12}}>
                <button className="btn secondary" onClick={()=>window.print()}><Printer size={16} aria-hidden="true" />Imprimir</button>
                <button className="btn secondary" onClick={()=>copy(qr.url)}><Copy size={16} aria-hidden="true" />Copiar enlace</button>
                <a className="btn secondary" href={qr.url} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Abrir carta</a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
