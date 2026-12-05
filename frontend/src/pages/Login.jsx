import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Store, LockKeyhole, User, LogIn } from 'lucide-react';
import { api, assetUrl } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';

export default function Login() {
  const { user, login, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [err, setErr] = useState('');
  const [sending, setSending] = useState(false);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    api.get('/api/settings').then(setSettings).catch(() => {});
  }, []);

  if (!loading && user) {
    const target = location.state?.from?.pathname || '/';
    return <Navigate to={target} replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setSending(true);
    try {
      await login(form.username.trim(), form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (e) {
      setErr(e.message);
    } finally {
      setSending(false);
    }
  };

  const name = settings?.business_name?.trim() || 'POS Local';

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          {settings?.logo_path
            ? <img src={assetUrl(settings.logo_path)} alt={name} />
            : <span className="auth-brand-icon"><Store size={30} aria-hidden="true" /></span>}
          <div>
            <h1>{name}</h1>
            <div className="muted">Inicia sesión para continuar</div>
          </div>
        </div>

        {err && <div className="error">{err}</div>}

        <div className="auth-field">
          <label htmlFor="login-user">Usuario</label>
          <div className="input-icon">
            <User size={17} aria-hidden="true" />
            <input
              id="login-user"
              autoComplete="username"
              autoFocus
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="admin"
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="login-pass">Contraseña</label>
          <div className="input-icon">
            <LockKeyhole size={17} aria-hidden="true" />
            <input
              id="login-pass"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="••••••"
              required
            />
          </div>
        </div>

        <button className="btn auth-submit" type="submit" disabled={sending}>
          <LogIn size={17} aria-hidden="true" />{sending ? 'Ingresando...' : 'Ingresar'}
        </button>

        <div className="auth-hint">Acceso restringido · solicita tus credenciales al administrador.</div>
      </form>
    </div>
  );
}
