import { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck, Users, Plus, Save, X, UserCog, KeyRound, Pencil, BadgeCheck,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useConfirmDialog } from '../hooks/useConfirmDialog.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const emptyRole = { name: '', permissions: [], admin_password: '' };
const emptyUser = { username: '', password: '', role_id: '', active: true };

function Switch({ checked, onChange, label, disabled }) {
  return (
    <label className={`switch-row${disabled ? ' disabled' : ''}`}>
      <span className="switch">
        <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
        <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
      </span>
      <span>{label}</span>
    </label>
  );
}

export default function Usuarios() {
  const { user: currentUser, refresh } = useAuth();
  const [groups, setGroups] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [roleForm, setRoleForm] = useState(emptyRole);
  const [editingRole, setEditingRole] = useState(null);
  const [userForm, setUserForm] = useState(emptyUser);
  const [editingUser, setEditingUser] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const { confirm, dialogProps } = useConfirmDialog();

  const load = async () => {
    const [catalog, roleData, userData] = await Promise.all([
      api.get('/api/roles/catalog'),
      api.get('/api/roles'),
      api.get('/api/users'),
    ]);
    setGroups(catalog.groups || []);
    setRoles(roleData.roles || []);
    setUsers(userData.users || []);
  };

  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  const roleById = useMemo(() => new Map(roles.map((role) => [role.id, role])), [roles]);

  const flash = (text) => { setMsg(text); setErr(''); };
  const fail = (e) => { setErr(e.message); setMsg(''); };

  const toggled = (list, key) => (
    list.includes(key) ? list.filter((item) => item !== key) : [...list, key]
  );

  const startCreateRole = () => { setEditingRole(null); setRoleForm(emptyRole); setErr(''); setMsg(''); };
  const startEditRole = (role) => {
    setEditingRole(role);
    setRoleForm({ name: role.name, permissions: role.permissions || [], admin_password: '' });
    setErr(''); setMsg('');
  };
  const cancelRole = () => { setEditingRole(null); setRoleForm(emptyRole); };

  const saveRole = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr(''); setMsg('');
    try {
      if (editingRole) {
        await api.put(`/api/roles/${editingRole.id}`, {
          name: roleForm.name,
          permissions: roleForm.permissions,
        });
        flash('Rol actualizado.');
      } else {
        if (!roleForm.admin_password) throw new Error('Ingresa tu contraseña de administrador para confirmar la creación del rol.');
        await api.post('/api/roles', {
          name: roleForm.name,
          permissions: roleForm.permissions,
          admin_password: roleForm.admin_password,
        });
        flash('Rol creado.');
      }
      setRoleForm(emptyRole);
      setEditingRole(null);
      await load();
    } catch (e) { fail(e); }
    finally { setSaving(false); }
  };

  const startCreateUser = () => { setEditingUser(null); setUserForm(emptyUser); setErr(''); setMsg(''); };
  const startEditUser = (account) => {
    setEditingUser(account);
    setUserForm({ username: account.username, password: '', role_id: account.role_id, active: account.active });
    setErr(''); setMsg('');
  };
  const cancelUser = () => { setEditingUser(null); setUserForm(emptyUser); };

  const saveUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr(''); setMsg('');
    try {
      if (editingUser) {
        const payload = {
          username: userForm.username,
          role_id: Number(userForm.role_id),
          active: !!userForm.active,
        };
        if (userForm.password) payload.password = userForm.password;
        await api.put(`/api/users/${editingUser.id}`, payload);
        flash('Usuario actualizado.');
      } else {
        await api.post('/api/users', {
          username: userForm.username,
          password: userForm.password,
          role_id: Number(userForm.role_id),
          active: !!userForm.active,
        });
        flash('Usuario creado.');
      }
      setUserForm(emptyUser);
      setEditingUser(null);
      await load();
      await refresh();
    } catch (e) { fail(e); }
    finally { setSaving(false); }
  };

  const toggleUserActive = async (account, active) => {
    if (account.active === active) return;
    if (!active) {
      const ok = await confirm({
        title: 'Desactivar usuario',
        message: `El usuario "${account.username}" no podrá iniciar sesión hasta que lo actives de nuevo.`,
        confirmLabel: 'Aceptar',
        cancelLabel: 'Cancelar',
        tone: 'warning',
      });
      if (!ok) return;
    }
    try {
      await api.put(`/api/users/${account.id}`, { active });
      flash(active ? 'Usuario activado.' : 'Usuario desactivado.');
      await load();
    } catch (e) { fail(e); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title"><ShieldCheck size={26} aria-hidden="true" />Usuarios y roles</h1>
          <div className="muted">Solo el administrador puede crear roles, usuarios y cambiar contraseñas.</div>
        </div>
      </div>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}

      <div className="split admin-split">
        <section className="card">
          <h3 className="section-title"><ShieldCheck size={18} aria-hidden="true" />Roles y permisos</h3>
          <div className="small-muted" style={{ marginBottom: 12 }}>
            Activa con los interruptores lo que cada rol puede ver y hacer. El nombre es editable.
          </div>

          <div className="role-list">
            {roles.map((role) => (
              <div key={role.id} className="role-row">
                <div>
                  <strong>{role.name}</strong>
                  {role.is_admin && <span className="badge paid" style={{ marginLeft: 8 }}>Administrador</span>}
                  <div className="small-muted">
                    {role.is_admin ? 'Acceso total' : `${role.permissions.length} permisos`} · {role.user_count} usuario{role.user_count === 1 ? '' : 's'}
                  </div>
                </div>
                <button type="button" className="btn small secondary" onClick={() => startEditRole(role)}>
                  <Pencil size={14} aria-hidden="true" />Editar
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={saveRole} className="role-editor">
            <h4>{editingRole ? `Editar rol: ${editingRole.name}` : 'Nuevo rol'}</h4>
            <div className="form-grid">
              <div>
                <label>Nombre del rol</label>
                <input
                  value={roleForm.name}
                  onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                  placeholder="Ej. Supervisor de salón"
                  required
                  minLength={2}
                />
              </div>
            </div>

            {groups.map((group) => {
              const assignable = group.permissions.filter((permission) => !permission.adminOnly);
              if (!assignable.length) return null;
              return (
                <div key={group.key} className="perm-group">
                  <div className="perm-group-title">{group.label}</div>
                  <div className="perm-grid">
                    {assignable.map((permission) => (
                      <Switch
                        key={permission.key}
                        label={permission.label}
                        checked={roleForm.permissions.includes(permission.key)}
                        disabled={!!editingRole?.is_admin}
                        onChange={() => setRoleForm((form) => ({ ...form, permissions: toggled(form.permissions, permission.key) }))}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {editingRole?.is_admin && (
              <div className="small-muted" style={{ marginTop: 8 }}>
                El rol administrador siempre conserva todos los permisos.
              </div>
            )}

            {!editingRole && (
              <div className="auth-field" style={{ marginTop: 12 }}>
                <label><KeyRound size={14} aria-hidden="true" /> Contraseña del administrador (confirmación)</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={roleForm.admin_password}
                  onChange={(e) => setRoleForm({ ...roleForm, admin_password: e.target.value })}
                  placeholder="Confirma con tu contraseña"
                />
              </div>
            )}

            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" type="submit" disabled={saving}>
                {editingRole ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                {saving ? 'Guardando...' : editingRole ? 'Guardar rol' : 'Crear rol'}
              </button>
              {(editingRole || roleForm.name || roleForm.permissions.length > 0) && (
                <button type="button" className="btn secondary" onClick={cancelRole}><X size={16} aria-hidden="true" />Cancelar</button>
              )}
            </div>
          </form>
        </section>

        <section className="card">
          <h3 className="section-title"><Users size={18} aria-hidden="true" />Usuarios</h3>
          <div className="role-list">
            {users.map((account) => (
              <div key={account.id} className="role-row">
                <div>
                  <strong>{account.username}</strong>
                  {account.id === currentUser?.id && <span className="badge ready" style={{ marginLeft: 8 }}>Tú</span>}
                  <div className="small-muted">
                    {account.role_name} · {account.active ? 'Activo' : 'Inactivo'}
                  </div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Switch
                    label="Activo"
                    checked={account.active}
                    disabled={account.id === currentUser?.id || (account.is_admin && account.active)}
                    onChange={(value) => toggleUserActive(account, value)}
                  />
                  <button type="button" className="btn small secondary" onClick={() => startEditUser(account)}>
                    <Pencil size={14} aria-hidden="true" />Editar
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={saveUser} className="role-editor">
            <h4>{editingUser ? `Editar usuario: ${editingUser.username}` : 'Nuevo usuario'}</h4>
            <div className="form-grid">
              <div>
                <label>Usuario</label>
                <input
                  value={userForm.username}
                  onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                  autoComplete="off"
                  required
                  minLength={3}
                />
              </div>
              <div>
                <label>{editingUser ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label>
                <input
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  autoComplete="new-password"
                  placeholder={editingUser ? 'Dejar en blanco para no cambiar' : 'Mínimo 6 caracteres'}
                  required={!editingUser}
                  minLength={6}
                />
              </div>
              <div>
                <label>Rol</label>
                <select
                  value={userForm.role_id}
                  onChange={(e) => setUserForm({ ...userForm, role_id: e.target.value })}
                  required
                >
                  <option value="">Selecciona rol</option>
                  {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
                </select>
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <Switch
                label="Usuario activo (puede iniciar sesión)"
                checked={userForm.active}
                onChange={(value) => setUserForm({ ...userForm, active: value })}
              />
            </div>
            {editingUser?.id === currentUser?.id && (
              <div className="small-muted" style={{ marginTop: 8 }}>
                Estás editando tu propia cuenta. Si cambias tu contraseña, úsala la próxima vez que inicies sesión.
              </div>
            )}
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" type="submit" disabled={saving}>
                {editingUser ? <Save size={16} aria-hidden="true" /> : <UserCog size={16} aria-hidden="true" />}
                {saving ? 'Guardando...' : editingUser ? 'Guardar usuario' : 'Crear usuario'}
              </button>
              {(editingUser || userForm.username || userForm.password) && (
                <button type="button" className="btn secondary" onClick={cancelUser}><X size={16} aria-hidden="true" />Cancelar</button>
              )}
            </div>
          </form>

          <div className="small-muted" style={{ marginTop: 14, display: 'flex', gap: 6, alignItems: 'center' }}>
            <BadgeCheck size={15} aria-hidden="true" />
            Los permisos del rol se aplican al recargar la sesión del usuario.
          </div>
        </section>
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
