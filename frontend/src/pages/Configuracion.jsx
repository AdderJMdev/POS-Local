import { useEffect, useState } from 'react';
import { Settings, Store, Save, ImagePlus, Database, Trash2 } from 'lucide-react';
import { api, assetUrl } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

const CURRENCIES = [
  ['PEN', 'Sol peruano (PEN)'],
  ['USD', 'Dólar estadounidense (USD)'],
];

const notifySettingsUpdated = () => window.dispatchEvent(new Event('settings:updated'));

export default function Configuracion() {
  const { isAdmin } = useAuth();
  const [form, setForm] = useState({ business_name: '', currency_code: 'PEN', tax_included: true, tax_rate: 0, address: '', phone: '' });
  const [logo, setLogo] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [sections, setSections] = useState([]);
  const [clearing, setClearing] = useState('');

  const load = async () => {
    try { const s = await api.get('/api/settings'); if (s) setForm({ ...s, tax_included: !!s.tax_included, tax_rate: Number(s.tax_rate ?? 0) }); }
    catch (e) { setErr(e.message); }
  };
  const loadSections = async () => {
    try { const data = await api.get('/api/maintenance/sections'); setSections(data.sections || []); }
    catch { /* la sección de limpieza no bloquea la configuración */ }
  };
  useEffect(() => {
    load();
    if (isAdmin) loadSections();
  }, [isAdmin]);

  const save = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try { await api.put('/api/settings', form); setMsg('Configuración guardada.'); notifySettingsUpdated(); }
    catch (e) { setErr(e.message); }
  };

  const uploadLogo = async (e) => {
    e.preventDefault(); if (!logo) return;
    setErr(''); setMsg('');
    try {
      const fd = new FormData(); fd.append('logo', logo);
      const s = await api.post('/api/settings/logo', fd);
      setForm(f => ({ ...f, logo_path: s.logo_path }));
      setMsg('Logo actualizado.');
      notifySettingsUpdated();
    } catch (e) { setErr(e.message); }
  };

  const clearSection = async (section) => {
    const ok = window.confirm(
      `¿Eliminar todos los datos de "${section.label}"?\n\nSe borrarán ${section.count} registro${section.count === 1 ? '' : 's'} de forma permanente. Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    setClearing(section.key); setErr(''); setMsg('');
    try {
      await api.post('/api/maintenance/clear', { section: section.key });
      setMsg(`Datos de ${section.label} eliminados.`);
      await loadSections();
    } catch (e) { setErr(e.message); }
    finally { setClearing(''); }
  };

  return (
    <div>
      <div className="page-header"><div><h1 className="page-title"><Settings size={26} aria-hidden="true" />Configuración</h1><div className="muted">Datos del negocio (modo local)</div></div></div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}
      <div className="split">
        <form className="card" onSubmit={save}>
          <h3 className="section-title"><Store size={18} aria-hidden="true" />Negocio</h3>
          <div className="form-grid">
            <div><label>Nombre del negocio</label><input value={form.business_name || ''} onChange={e=>setForm({...form,business_name:e.target.value})} required /></div>
            <div><label>Moneda</label>
              <select value={CURRENCIES.some(([code]) => code === form.currency_code) ? form.currency_code : 'PEN'} onChange={e=>setForm({...form,currency_code:e.target.value})}>
                {CURRENCIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </div>
            <div><label>Teléfono</label><input value={form.phone || ''} onChange={e=>setForm({...form,phone:e.target.value})} /></div>
            <div><label>Dirección</label><input value={form.address || ''} onChange={e=>setForm({...form,address:e.target.value})} /></div>
            <div><label>Tasa de impuesto (%)</label><input type="number" min="0" max="100" step="0.01" value={form.tax_rate ?? 0} onChange={e=>setForm({...form,tax_rate:e.target.value})} /></div>
          </div>
          <div style={{marginTop:12}}>
            <label style={{display:'flex',gap:8,alignItems:'center'}}>
              <input type="checkbox" checked={!!form.tax_included} onChange={e=>setForm({...form,tax_included:e.target.checked})} style={{width:'auto'}} />
              Precios con impuestos incluidos
            </label>
            <div className="small-muted" style={{marginTop:6}}>Si la tasa es mayor a 0, el total se calcula automáticamente (incluido o agregado según esta opción).</div>
          </div>
          <div style={{marginTop:14}}><button className="btn" type="submit"><Save size={16} aria-hidden="true" />Guardar cambios</button></div>
        </form>
        <form className="card" onSubmit={uploadLogo}>
          <h3 className="section-title"><ImagePlus size={18} aria-hidden="true" />Logo</h3>
          {form.logo_path ? <img src={assetUrl(form.logo_path)} alt="Logo" style={{maxWidth:180,maxHeight:120,objectFit:'contain',border:'1px solid var(--line)',borderRadius:8,background:'var(--color-surface-strong)'}} /> : <div className="muted">Sin logo</div>}
          <div style={{marginTop:12}}>
            <label>Subir logo</label>
            <input type="file" accept="image/*" onChange={e=>setLogo(e.target.files?.[0] || null)} />
          </div>
          <div style={{marginTop:12}}><button className="btn secondary" type="submit" disabled={!logo}><ImagePlus size={16} aria-hidden="true" />Subir logo</button></div>
        </form>
      </div>
      {isAdmin && <div className="card" style={{ marginTop: 16 }}>
        <h3 className="section-title"><Database size={18} aria-hidden="true" />Limpiar base de datos</h3>
        <div className="small-muted" style={{ marginBottom: 12 }}>
          Elimina permanentemente los datos de una sección. La configuración del negocio y el logo no se modifican.
        </div>
        <div className="clear-grid">
          {sections.map(s => (
            <div key={s.key} className="clear-item">
              <div>
                <strong>{s.label}</strong>
                <div className="small-muted">{s.description} · {s.count} registro{s.count === 1 ? '' : 's'}</div>
              </div>
              <button
                type="button"
                className="btn small danger"
                disabled={clearing === s.key || s.count === 0}
                onClick={() => clearSection(s)}
              >
                <Trash2 size={14} aria-hidden="true" />{clearing === s.key ? 'Limpiando...' : 'Limpiar'}
              </button>
            </div>
          ))}
          {sections.length === 0 && <div className="muted">No se pudieron cargar las secciones.</div>}
        </div>
      </div>}
    </div>
  );
}
