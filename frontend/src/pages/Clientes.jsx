import { useEffect, useState } from 'react';
import { Users, Search, Plus, Save, X, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

const empty = { name:'', phone:'', email:'', tax_id:'', address:'', notes:'' };

export default function Clientes() {
  const { can } = useAuth();
  const canManage = can('customers.manage');
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => setRows(await api.get(`/api/customers${q ? `?q=${encodeURIComponent(q)}`:''}`));
  useEffect(() => { load().catch(e=>setErr(e.message)); }, []);
  useEffect(() => { const t=setTimeout(()=>load().catch(()=>{}), 250); return ()=>clearTimeout(t); }, [q]);

  const save = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      if (editing) await api.put(`/api/customers/${editing}`, form);
      else await api.post('/api/customers', form);
      setForm(empty); setEditing(null); setMsg(editing?'Cliente actualizado.':'Cliente creado.'); await load();
    } catch(e){ setErr(e.message); }
  };
  const edit = (c) => { setEditing(c.id); setForm({ name:c.name||'', phone:c.phone||'', email:c.email||'', tax_id:c.tax_id||'', address:c.address||'', notes:c.notes||'' }); };
  const del = async (c) => { if(!confirm(`¿Eliminar cliente "${c.name}"?`)) return; await api.del(`/api/customers/${c.id}`); await load(); };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title"><Users size={26} aria-hidden="true" />Clientes</h1><div className="muted">Clientes para pedidos y factura simple</div></div>
        <div className="search-box">
          <Search size={16} aria-hidden="true" />
          <input placeholder="Buscar por nombre/teléfono/RFC..." value={q} onChange={e=>setQ(e.target.value)} />
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="split" style={canManage ? undefined : { gridTemplateColumns: '1fr' }}>
        {canManage && <form className="card" onSubmit={save}>
          <h3 className="section-title">{editing ? <Pencil size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}{editing ? 'Editar cliente' : 'Nuevo cliente'}</h3>
          <div className="form-grid">
            <div><label>Nombre *</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
            <div><label>Teléfono</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
            <div><label>Email</label><input value={form.email} onChange={e=>setForm({...form,email:e.target.value})} /></div>
            <div><label>RFC / ID fiscal</label><input value={form.tax_id} onChange={e=>setForm({...form,tax_id:e.target.value})} /></div>
          </div>
          <div style={{marginTop:10}}><label>Dirección</label><input value={form.address} onChange={e=>setForm({...form,address:e.target.value})} /></div>
          <div style={{marginTop:10}}><label>Notas</label><textarea rows="2" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} /></div>
          <div className="row" style={{marginTop:12}}>
            <button className="btn" type="submit">{editing ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{editing ? 'Guardar cambios' : 'Crear cliente'}</button>
            {editing && <button type="button" className="btn secondary" onClick={()=>{setEditing(null);setForm(empty);}}><X size={16} aria-hidden="true" />Cancelar</button>}
          </div>
        </form>}
        <div className="card">
          <h3 className="section-title"><Users size={18} aria-hidden="true" />Lista de clientes</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nombre</th><th>Contacto</th><th>RFC</th><th></th></tr></thead>
              <tbody>
                {rows.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong>{c.address && <div className="small-muted">{c.address}</div>}</td>
                    <td>{c.phone || '-'}{c.email && <div className="small-muted">{c.email}</div>}</td>
                    <td>{c.tax_id || '-'}</td>
                    <td className="row">
                      {canManage && <button className="btn small secondary" onClick={()=>edit(c)}><Pencil size={14} aria-hidden="true" />Editar</button>}
                      {canManage && <button className="btn small danger" onClick={()=>del(c)}><Trash2 size={14} aria-hidden="true" />Eliminar</button>}
                    </td>
                  </tr>
                ))}
                {rows.length===0 && <tr><td colSpan="4" className="muted">No hay clientes.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
