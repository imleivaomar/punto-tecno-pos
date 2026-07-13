import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import { Role } from '../types';
import { roleLabel } from '../utils/roleLabel';

interface UserRow {
  id: string;
  name: string;
  username: string;
  roles: Role[];
  active: boolean;
}

const ALL_ROLES: Role[] = ['VENDEDOR', 'CASHIER', 'REPOSITOR', 'ADMIN'];

const emptyForm = { id: '', name: '', username: '', password: '', roles: ['CASHIER'] as Role[] };

export default function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  function load() {
    api.get('/users').then((res) => setUsers(res.data));
  }

  useEffect(() => {
    load();
  }, []);

  function openNew() {
    setForm(emptyForm);
    setShowForm(true);
    setError('');
  }

  function openEdit(u: UserRow) {
    setForm({ id: u.id, name: u.name, username: u.username, password: '', roles: u.roles });
    setShowForm(true);
    setError('');
  }

  function toggleRole(role: Role) {
    setForm((f) => ({
      ...f,
      roles: f.roles.includes(role) ? f.roles.filter((r) => r !== role) : [...f.roles, role],
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (form.roles.length === 0) {
      setError('Debe seleccionar al menos un rol');
      return;
    }
    try {
      if (form.id) {
        const payload: any = { name: form.name, username: form.username, roles: form.roles };
        if (form.password) payload.password = form.password;
        await api.put(`/users/${form.id}`, payload);
      } else {
        if (!form.password) {
          setError('La contraseña es obligatoria para nuevos usuarios');
          return;
        }
        await api.post('/users', { name: form.name, username: form.username, password: form.password, roles: form.roles });
      }
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al guardar el usuario');
    }
  }

  async function handleToggleActive(u: UserRow) {
    if (u.active) {
      if (!confirm(`¿Dar de baja a ${u.name}?`)) return;
      await api.delete(`/users/${u.id}`);
    } else {
      await api.put(`/users/${u.id}`, { active: true });
    }
    load();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Usuarios</h1>
        <button className="btn-primary ml-auto" onClick={openNew}>
          + Nuevo usuario
        </button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="p-2">Nombre</th>
              <th className="p-2">Usuario</th>
              <th className="p-2">Rol</th>
              <th className="p-2">Estado</th>
              <th className="p-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-gray-100 dark:border-gray-800">
                <td className="p-2">{u.name}</td>
                <td className="p-2">{u.username}</td>
                <td className="p-2">{u.roles.map(roleLabel).join(', ')}</td>
                <td className="p-2">
                  <span className={u.active ? 'text-green-500' : 'text-red-500'}>{u.active ? 'Activo' : 'Inactivo'}</span>
                </td>
                <td className="p-2 space-x-2">
                  <button className="btn-secondary px-3 py-1" onClick={() => openEdit(u)}>
                    Editar
                  </button>
                  <button className={u.active ? 'btn-danger px-3 py-1' : 'btn-success px-3 py-1'} onClick={() => handleToggleActive(u)}>
                    {u.active ? 'Dar de baja' : 'Reactivar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-md">
            <h2 className="mb-4 text-xl font-bold">{form.id ? 'Editar usuario' : 'Nuevo usuario'}</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="label">Nombre</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="label">Usuario (login)</label>
                <input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
              </div>
              <div>
                <label className="label">Contraseña {form.id && '(dejar vacío para no cambiar)'}</label>
                <input className="input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div>
                <label className="label">Roles</label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_ROLES.map((r) => (
                    <label key={r} className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 dark:border-gray-700">
                      <input type="checkbox" checked={form.roles.includes(r)} onChange={() => toggleRole(r)} />
                      {roleLabel(r)}
                    </label>
                  ))}
                </div>
              </div>

              {error && <p className="text-sm text-red-500">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button type="button" className="btn-secondary flex-1" onClick={() => setShowForm(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
