import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShoppingBag, Plus, Minus, Send } from 'lucide-react';
import { api, assetUrl, money } from '../api/client.js';

export default function MenuPublico() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [cart, setCart] = useState({});
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [sending, setSending] = useState(false);
  const [channel, setChannel] = useState(token ? 'table' : 'takeaway');
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '' });

  useEffect(() => {
    (async () => {
      try {
        const d = token ? await api.get(`/api/public/menu/${token}`) : await api.get('/api/public/menu');
        setData(d);
        setChannel(token ? 'table' : 'takeaway');
      }
      catch (e) { setErr(e.message); }
    })();
  }, [token]);

  const currency = data?.business?.currency_code || 'PEN';
  const productsById = useMemo(() => new Map((data?.products || []).map(p => [p.id, p])), [data]);
  const cartItems = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ product: productsById.get(Number(id)), qty })).filter(x => x.product && x.qty > 0), [cart, productsById]);
  const subtotal = cartItems.reduce((s, it) => s + it.product.price_cents * it.qty, 0);
  const taxRate = Number(data?.business?.tax_rate || 0);
  const taxIncluded = !!data?.business?.tax_included;
  const total = (!taxRate || taxRate <= 0) ? subtotal : (taxIncluded ? subtotal : Math.round(subtotal * (1 + taxRate/100)));
  const tax = (!taxRate || taxRate <= 0) ? 0 : (taxIncluded ? (subtotal - Math.round(subtotal / (1 + taxRate/100))) : (total - subtotal));

  const add = (p) => setCart(c => ({ ...c, [p.id]: (c[p.id] || 0) + 1 }));
  const dec = (p) => setCart(c => { const n = { ...c }; n[p.id] = (n[p.id] || 0) - 1; if (n[p.id] <= 0) delete n[p.id]; return n; });

  const sendOrder = async () => {
    setErr(''); setOk('');
    if (cartItems.length === 0) { setErr('Agrega al menos un producto.'); return; }
    if (channel === 'delivery') {
      if (!customer.name.trim()) return setErr('Ingresa tu nombre para delivery.');
      if (!customer.phone.trim()) return setErr('Ingresa tu teléfono para delivery.');
      if (!customer.address.trim()) return setErr('Ingresa tu dirección para delivery.');
    }
    setSending(true);
    try {
      const payload = {
        tableToken: token || undefined,
        channel: token ? 'table' : channel,
        customer_name: customer.name || undefined,
        customer_phone: customer.phone || undefined,
        delivery_address: channel === 'delivery' ? customer.address : undefined,
        customerNote: note,
        items: cartItems.map(it => ({ productId: it.product.id, quantity: it.qty }))
      };
      const order = await api.post('/api/orders', payload);
      setCart({}); setNote(''); setCustomer({ name:'', phone:'', address:'' });
      setOk(`Pedido #${order.id} enviado. ${order.channel === 'delivery' ? 'Lo prepararemos para entrega.' : order.channel === 'takeaway' ? 'Puedes pasar a recogerlo.' : 'Lo recibirá la cocina.'}`);
    } catch (e) { setErr(e.message); }
    finally { setSending(false); }
  };

  if (err && !data) return <div className="public"><div className="error">{err}</div></div>;
  if (!data) return <div className="public"><div className="muted">Cargando carta...</div></div>;

  const { business, table, categories, products } = data;
  const byCat = categories.map(c => ({ ...c, products: products.filter(p => p.category_id === c.id) })).filter(c => c.products.length);
  const uncategorized = products.filter(p => !p.category_id);
  if (uncategorized.length) byCat.push({ id: 'none', name: 'Otros', products: uncategorized });

  return (
    <div className="public">
      <div className="public-header">
        <div className="public-brand">
          {business?.logo_path ? <img src={assetUrl(business.logo_path)} alt="Logo" /> : <div style={{width:56,height:56,borderRadius:10,background:'var(--color-matcha-cream)',color:'var(--color-text)',display:'grid',placeItems:'center',fontWeight:800}}>POS</div>}
          <div>
            <h1>{business?.business_name || 'Restaurante'}</h1>
            <div className="muted">Carta digital {table?.name ? `· ${table.name}` : '· Para llevar / Delivery'}</div>
          </div>
        </div>
        <div className="muted small-muted">{business?.address || ''} {business?.phone ? `· ${business.phone}` : ''}</div>
      </div>

      {err && <div className="error">{err}</div>}
      {ok && <div className="success">{ok}</div>}

      <div className="menu-layout">
        <div>
          {byCat.map(cat => (
            <div key={cat.id} style={{marginBottom:18}}>
              <h2 style={{margin:'0 0 10px 0'}}>{cat.name}</h2>
              <div className="products-grid">
                {cat.products.map(p => (
                  <div key={p.id} className="product-card">
                    {p.image_path ? <img src={assetUrl(p.image_path)} alt={p.name} /> : <div style={{height:140,background:'var(--color-cream)',borderRadius:8}} />}
                    <h4>{p.name}</h4>
                    {p.description && <div className="small-muted">{p.description}</div>}
                    <div className="row" style={{justifyContent:'space-between', marginTop:'auto'}}>
                      <div className="price">{money(p.price_cents, currency)}</div>
                      <button className="btn small" onClick={()=>add(p)}><Plus size={14} aria-hidden="true" />Agregar</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {byCat.length === 0 && <div className="card muted">No hay productos disponibles por ahora.</div>}
        </div>

        <div className="card cart">
          <h3 className="section-title"><ShoppingBag size={18} aria-hidden="true" />Tu pedido</h3>

          {!token && (
            <div style={{marginBottom:12}}>
              <label>Tipo de pedido</label>
              <select value={channel} onChange={e=>setChannel(e.target.value)}>
                <option value="takeaway">Para llevar</option>
                <option value="delivery">Delivery</option>
              </select>
            </div>
          )}

          {!token && (
            <>
              <div style={{marginBottom:10}}><label>Nombre {channel==='delivery' ? '*' : '(opcional)'}</label><input value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})} /></div>
              <div style={{marginBottom:10}}><label>Teléfono {channel==='delivery' ? '*' : '(opcional)'}</label><input value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})} /></div>
              {channel==='delivery' && <div style={{marginBottom:10}}><label>Dirección de entrega *</label><textarea rows="2" value={customer.address} onChange={e=>setCustomer({...customer,address:e.target.value})} /></div>}
              <hr className="sep" />
            </>
          )}

          {cartItems.length === 0 && <div className="muted">Aún no agregas productos.</div>}
          {cartItems.map(({product, qty}) => (
            <div key={product.id} className="item-row">
              <div>
                <div><strong>{product.name}</strong></div>
                <div className="small-muted">{money(product.price_cents, currency)}</div>
              </div>
              <div className="qty">
                <button onClick={()=>dec(product)} aria-label={`Quitar ${product.name}`}><Minus size={14} aria-hidden="true" /></button>
                <span>{qty}</span>
                <button onClick={()=>add(product)} aria-label={`Agregar ${product.name}`}><Plus size={14} aria-hidden="true" /></button>
              </div>
            </div>
          ))}
          <hr className="sep" />
          <label>Nota para cocina (opcional)</label>
          <textarea rows="2" value={note} onChange={e=>setNote(e.target.value)} placeholder="Ej. Sin cebolla" />
          <div style={{marginTop:12}}>
            <div className="row" style={{justifyContent:'space-between'}}><span className="muted">Subtotal</span><span>{money(subtotal, currency)}</span></div>
            {taxRate > 0 && <div className="row" style={{justifyContent:'space-between'}}><span className="muted">Impuesto ({taxRate}%) {taxIncluded ? 'incluido' : ''}</span><span>{money(tax, currency)}</span></div>}
            <div className="row" style={{justifyContent:'space-between', marginTop:6}}><strong>Total</strong><strong>{money(total, currency)}</strong></div>
          </div>
          <button className="btn" style={{width:'100%', marginTop:12}} disabled={sending || cartItems.length===0} onClick={sendOrder}>
            <Send size={16} aria-hidden="true" />{sending ? 'Enviando...' : 'Enviar pedido'}
          </button>
          <div className="small-muted" style={{marginTop:8}}>
            {token ? `El pedido se enviará a la cocina de ${table?.name}.` : channel === 'delivery' ? 'Pedido para entrega a domicilio.' : 'Pedido para recoger en el local.'}
          </div>
        </div>
      </div>
    </div>
  );
}
