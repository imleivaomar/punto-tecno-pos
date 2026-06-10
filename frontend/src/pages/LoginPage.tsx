import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Branch } from '../types';
import logo from '../logo/logo.png';

interface LoginUser {
  id: string;
  username: string;
  name: string;
  role: 'ADMIN' | 'CASHIER';
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [users, setUsers] = useState<LoginUser[]>([]);
  const [selected, setSelected] = useState<LoginUser | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    api
      .get('/auth/branches')
      .then((res) => setBranches(res.data))
      .catch(() => setError('No se pudieron cargar las sucursales'))
      .finally(() => setLoadingBranches(false));
  }, []);

  function selectBranch(b: Branch) {
    setBranch(b);
    setError('');
    setLoadingUsers(true);
    api
      .get('/auth/users')
      .then((res) => setUsers(res.data))
      .catch(() => setError('No se pudo cargar la lista de usuarios'))
      .finally(() => setLoadingUsers(false));
  }

  function backToBranches() {
    setBranch(null);
    setUsers([]);
    setSelected(null);
    setPassword('');
    setError('');
  }

  function selectUser(u: LoginUser) {
    setSelected(u);
    setPassword('');
    setError('');
  }

  function backToUsers() {
    setSelected(null);
    setPassword('');
    setError('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected || !branch) return;
    setError('');
    setLoading(true);
    try {
      await login(branch.id, selected.username, password);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 px-4 dark:bg-gray-900">
      <div className="card w-full max-w-md">
        <img src={logo} alt="Punto Tecno" className="mx-auto mb-2 h-24 w-24 rounded-full object-cover" />
        <h1 className="mb-1 text-center text-3xl font-bold text-brand-600">Punto Tecno</h1>
        <p className="mb-6 text-center text-gray-500 dark:text-gray-400">Sistema de Punto de Venta</p>

        {!branch ? (
          <div className="space-y-3">
            <p className="text-center label">¿En qué sucursal estás?</p>
            {loadingBranches && <p className="text-center text-gray-500">Cargando sucursales...</p>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {branches.map((b) => (
                <button
                  key={b.id}
                  onClick={() => selectBranch(b)}
                  className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 p-6 transition-colors hover:border-brand-500 hover:bg-brand-50 dark:border-gray-700 dark:hover:bg-gray-700"
                >
                  <span className="text-3xl">🏬</span>
                  <span className="font-medium">{b.name}</span>
                </button>
              ))}
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
          </div>
        ) : !selected ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="label">¿Quién está usando el sistema?</p>
              <span className="text-sm text-gray-500 dark:text-gray-400">📍 {branch.name}</span>
            </div>
            {loadingUsers && <p className="text-center text-gray-500">Cargando usuarios...</p>}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => selectUser(u)}
                  className="flex flex-col items-center gap-2 rounded-xl border border-gray-200 p-4 transition-colors hover:border-brand-500 hover:bg-brand-50 dark:border-gray-700 dark:hover:bg-gray-700"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-medium">{u.name}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {u.role === 'ADMIN' ? 'Administrador' : 'Cajero'}
                  </span>
                </button>
              ))}
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button type="button" className="btn-secondary w-full" onClick={backToBranches}>
              ← Cambiar sucursal
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-xl font-bold text-white">
                {selected.name.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-bold">{selected.name}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {selected.role === 'ADMIN' ? 'Administrador' : 'Cajero'} · 📍 {branch.name}
                </p>
              </div>
            </div>
            <div>
              <label className="label">Contraseña</label>
              <input
                className="input"
                type="password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••"
              />
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <div className="flex gap-3">
              <button type="button" className="btn-secondary flex-1" onClick={backToUsers}>
                ← Cambiar usuario
              </button>
              <button type="submit" className="btn-primary flex-1" disabled={loading}>
                {loading ? 'Ingresando...' : 'Ingresar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
