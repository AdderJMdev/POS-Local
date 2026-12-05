import { useEffect, useState } from 'react';
import { CalendarDays, Plus, Save, X, Pencil, Check, Armchair, Ban, Clock } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

const empty = { customer_name:'', customer_phone:'', party_size:2, reservation_at:'', table_id:'', status:'pending', notes:'' };
const labels = { pending:'Pendiente', confirmed:'Confirmada', seated:'Sentada', cancelled:'Cancelada', completed:'Completada', no_show:'No asistió' };

const toLocalInput = (value) => {
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function Reservas() {
  const { can } = useAuth();
  const canManage = can('reservations.manage');
  const [rows, setRows] = useState([]);
  const [tables, setTables] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState('');

  const load = async () => {
    const [r,t] = await Promise.all([api.get('/api/reservations'), api.get('/api/tables')]);
    setRows(r); setTables(t.filter(x=>x.active));
  };
  useEffect(()=>{ load().catch(e=>setErr(e.message)); },[]);

  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const payload = {
        ...form,
        party_size: Number(form.party_size || 1),
        table_id: form.table_id ? Number(form.table_id) : null,
        reservation_at: form.reservation_at ? new Date(form.reservation_at).toISOString() : '',
      };
      if (editing) await api.put(`/api/reservations/${editing}`, payload); else await api.post('/api/reservations', payload);
      setForm(empty); setEditing(null); await load();
    } catch(e){ setErr(e.message); }
  };
  const edit = (r) => { setEditing(r.id); setForm({ ...r, reservation_at: r.reservation_at ? toLocalInput(r.reservation_at) : '', table_id: r.table_id || '', notes: r.notes || '', customer_phone: r.customer_phone || '' }); };
  const setStatus = async (r, status) => { await api.patch(`/api/reservations/${r.id}/status`, {status}); await load(); };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title"><CalendarDays size={26} aria-hidden="true" />Reservas</h1><div className="muted">Gestión básica de reservas</div></div></div>
      {err && <div className="error">{err}</div>}
      <div className="split" style={canManage ? undefined : { gridTemplateColumns: '1fr' }}>
        {canManage && <form className="card" onSubmit={save}>
          <h3 className="section-title">{editing ? <Pencil size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}{editing ? 'Editar reserva' : 'Nueva reserva'}</h3>
          <div className="form-grid">
            <div><label>Nombre cliente *</label><input value={form.customer_name} onChange={e=>setForm({...form,customer_name:e.target.value})} required /></div>
            <div><label>Teléfono</label><input value={form.customer_phone} onChange={e=>setForm({...form,customer_phone:e.target.value})} /></div>
            <div><label>Fecha y hora *</label><input type="datetime-local" value={form.reservation_at} onChange={e=>setForm({...form,reservation_at:e.target.value})} required /></div>
            <div><label>Personas</label><input type="number" min="1" value={form.party_size} onChange={e=>setForm({...form,party_size:e.target.value})} /></div>
            <div><label>Mesa (opcional)</label>
              <select value={form.table_id} onChange={e=>setForm({...form,table_id:e.target.value})}>
                <option value="">Sin asignar</option>
                {tables.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div><label>Estado</label>
              <select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>
                {Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <div style={{marginTop:10}}><label>Notas</label><textarea rows="2" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} /></div>
          <div className="row" style={{marginTop:12}}>
            <button className="btn" type="submit">{editing ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{editing?'Guardar cambios':'Crear reserva'}</button>
            {editing && <button type="button" className="btn secondary" onClick={()=>{setEditing(null);setForm(empty);}}><X size={16} aria-hidden="true" />Cancelar</button>}
          </div>
        </form>}
        <div className="card">
          <h3 className="section-title"><Clock size={18} aria-hidden="true" />Próximas reservas</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Cliente</th><th>Mesa</th><th>Estado</th><th></th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id}>
                    <td>{new Date(r.reservation_at).toLocaleString('es-PE')}<div className="small-muted">{r.party_size} personas</div></td>
                    <td><strong>{r.customer_name}</strong>{r.customer_phone && <div className="small-muted">{r.customer_phone}</div>}</td>
                    <td>{r.table_name || '-'}</td>
                    <td><span className={`badge ${r.status==='confirmed'||r.status==='seated'?'ready':r.status==='cancelled'||r.status==='no_show'?'cancelled':'pending'}`}>{labels[r.status]||r.status}</span></td>
                    <td className="row">
                      {canManage && <button className="btn small secondary" onClick={()=>edit(r)}><Pencil size={14} aria-hidden="true" />Editar</button>}
                      {canManage && r.status==='pending' && <button className="btn small" onClick={()=>setStatus(r,'confirmed')}><Check size={14} aria-hidden="true" />Confirmar</button>}
                      {canManage && r.status==='confirmed' && <button className="btn small" onClick={()=>setStatus(r,'seated')}><Armchair size={14} aria-hidden="true" />Sentar</button>}
                      {canManage && ['pending','confirmed'].includes(r.status) && <button className="btn small danger" onClick={()=>setStatus(r,'cancelled')}><Ban size={14} aria-hidden="true" />Cancelar</button>}
                    </td>
                  </tr>
                ))}
                {rows.length===0 && <tr><td colSpan="5" className="muted">No hay reservas.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
