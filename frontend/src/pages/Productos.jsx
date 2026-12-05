import { useEffect, useState } from 'react';
import { Package, Plus, Save, X, Pencil, Tag, Power, ImagePlus } from 'lucide-react';
import { api, assetUrl, money } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

const empty = { name: '', category_id: '', description: '', price: '', active: true };

export default function Productos() {
  const { can } = useAuth();
  const canManage = can('products.manage');
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(empty);
  const [catForm, setCatForm] = useState({ name: '', sort_order: 0 });
  const [editing, setEditing] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [currency, setCurrency] = useState('PEN');

  const load = async () => {
    const [c, p, s] = await Promise.all([api.get('/api/categories'), api.get('/api/products'), api.get('/api/settings')]);
    setCategories(c); setProducts(p); setCurrency(s?.currency_code || 'PEN');
  };
  useEffect(() => { load().catch(e=>setErr(e.message)); }, []);

  const saveCategory = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await api.post('/api/categories', { ...catForm, sort_order: Number(catForm.sort_order||0) }); setCatForm({ name:'', sort_order:0 }); setMsg('Categoría creada.'); await load(); }
    catch(e){ setErr(e.message); }
  };

  const saveProduct = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const payload = { ...form, price: Number(form.price), category_id: form.category_id ? Number(form.category_id) : null };
      if (editing) await api.put(`/api/products/${editing}`, payload);
      else await api.post('/api/products', payload);
      setForm(empty); setEditing(null); setMsg(editing ? 'Producto actualizado.' : 'Producto creado.');
      await load();
    } catch(e){ setErr(e.message); }
  };

  const edit = (p) => { setEditing(p.id); setForm({ name:p.name, category_id:p.category_id||'', description:p.description||'', price:(p.price_cents/100).toFixed(2), active:!!p.active }); };
  const toggle = async (p) => { await api.put(`/api/products/${p.id}`, { ...p, active: !p.active, price: p.price_cents/100 }); await load(); };
  const uploadImage = async (p, file) => { if (!file) return; const fd=new FormData(); fd.append('image', file); await api.post(`/api/products/${p.id}/image`, fd); await load(); };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title"><Package size={26} aria-hidden="true" />Productos</h1><div className="muted">Categorías y carta</div></div></div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="split" style={canManage ? undefined : { gridTemplateColumns: '1fr' }}>
        {canManage && <div className="card">
          <h3 className="section-title">{editing ? <Pencil size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}{editing ? 'Editar producto' : 'Nuevo producto'}</h3>
          <form onSubmit={saveProduct}>
            <div className="form-grid">
              <div><label>Nombre</label><input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required /></div>
              <div><label>Precio</label><input type="number" step="0.01" min="0" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} required /></div>
              <div><label>Categoría</label>
                <select value={form.category_id} onChange={e=>setForm({...form,category_id:e.target.value})}>
                  <option value="">Sin categoría</option>
                  {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div><label>Estado</label>
                <select value={form.active ? '1':'0'} onChange={e=>setForm({...form,active:e.target.value==='1'})}>
                  <option value="1">Activo</option><option value="0">Inactivo</option>
                </select>
              </div>
            </div>
            <div style={{marginTop:10}}><label>Descripción</label><textarea rows="2" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} /></div>
            <div className="row" style={{marginTop:12}}>
              <button className="btn" type="submit">{editing ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}{editing ? 'Guardar cambios' : 'Crear producto'}</button>
              {editing && <button type="button" className="btn secondary" onClick={()=>{setEditing(null);setForm(empty);}}><X size={16} aria-hidden="true" />Cancelar</button>}
            </div>
          </form>
        </div>}
        <div className="card">
          <h3 className="section-title"><Tag size={18} aria-hidden="true" />Categorías</h3>
          {canManage && <form onSubmit={saveCategory}>
            <div className="form-grid">
              <div><label>Nombre</label><input value={catForm.name} onChange={e=>setCatForm({...catForm,name:e.target.value})} required /></div>
              <div><label>Orden</label><input type="number" value={catForm.sort_order} onChange={e=>setCatForm({...catForm,sort_order:e.target.value})} /></div>
            </div>
            <div style={{marginTop:12}}><button className="btn secondary" type="submit"><Plus size={16} aria-hidden="true" />Agregar categoría</button></div>
          </form>}
          {canManage && <hr className="sep" />}
          <div className="list">
            {categories.map(c => <div key={c.id} className="item-row"><div><strong>{c.name}</strong> <span className="small-muted">#{c.sort_order}</span></div><span className="small-muted">{c.active ? 'Activa' : 'Inactiva'}</span></div>)}
            {categories.length === 0 && <div className="muted">Sin categorías.</div>}
          </div>
        </div>
      </div>

      <div className="card" style={{marginTop:16}}>
        <h3 className="section-title"><Package size={18} aria-hidden="true" />Lista de productos</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Estado</th><th>Imagen</th><th>Acciones</th></tr></thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong>{p.description && <div className="small-muted">{p.description}</div>}</td>
                  <td>{p.category_name || '-'}</td>
                  <td>{money(p.price_cents, currency)}</td>
                  <td><span className={`badge ${p.active ? 'ready':'cancelled'}`}>{p.active ? 'Activo':'Inactivo'}</span></td>
                  <td>
                    {p.image_path ? <img src={assetUrl(p.image_path)} alt="" style={{width:44,height:44,objectFit:'cover',borderRadius:6}} /> : <span className="small-muted">Sin imagen</span>}
                    {canManage && <div className="row" style={{marginTop:4}}><ImagePlus size={14} aria-hidden="true" /><input type="file" accept="image/*" style={{fontSize:11}} onChange={e=>uploadImage(p, e.target.files?.[0])} /></div>}
                  </td>
                  <td className="row">
                    {canManage && <button className="btn small secondary" onClick={()=>edit(p)}><Pencil size={14} aria-hidden="true" />Editar</button>}
                    {canManage && <button className="btn small secondary" onClick={()=>toggle(p)}><Power size={14} aria-hidden="true" />{p.active ? 'Desactivar':'Activar'}</button>}
                  </td>
                </tr>
              ))}
              {products.length === 0 && <tr><td colSpan="6" className="muted">No hay productos.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
