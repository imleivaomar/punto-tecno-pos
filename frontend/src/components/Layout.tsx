import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { roleLabel } from '../utils/roleLabel';
import logo from '../logo/logo.png';

const navItemClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-lg px-4 py-3 text-lg font-medium transition-colors ${
    isActive
      ? 'bg-brand-600 text-white'
      : 'text-gray-700 hover:bg-gray-200 dark:text-gray-200 dark:hover:bg-gray-700'
  }`;

export default function Layout() {
  const { user, logout, isAdmin, isVendedor, isRepositor } = useAuth();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-2 border-b border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800 md:h-screen md:w-56 md:border-b-0 md:border-r">
        <div className="mb-2 flex items-center gap-2 px-2">
          <img src={logo} alt="Punto Tecno" className="h-10 w-10 rounded-full object-cover" />
          <div>
            <h1 className="text-xl font-bold text-brand-600">Punto Tecno</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {user?.name} · {user && roleLabel(user.role)}
            </p>
            <p className="text-xs text-gray-400 dark:text-gray-500">📍 {user?.branchName}</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          <NavLink to="/" end className={navItemClass}>
            🛒 Venta
          </NavLink>
          {(isRepositor || isAdmin) && (
            <NavLink to="/stock" className={navItemClass}>
              📥 Stock
            </NavLink>
          )}
          {!isVendedor && (
            <>
              {isAdmin && (
                <NavLink to="/products" className={navItemClass}>
                  📦 Productos
                </NavLink>
              )}
              <NavLink to="/customers" className={navItemClass}>
                👤 Clientes
              </NavLink>
              <NavLink to="/cash" className={navItemClass}>
                💰 Caja
              </NavLink>
              <NavLink to="/sales" className={navItemClass}>
                🧾 Ventas
              </NavLink>
              <NavLink to="/review" className={navItemClass}>
                ✅ Revisión
              </NavLink>
              {isAdmin && (
                <NavLink to="/reports" className={navItemClass}>
                  📊 Reportes
                </NavLink>
              )}
              {isAdmin && (
                <NavLink to="/users" className={navItemClass}>
                  🧑‍💼 Usuarios
                </NavLink>
              )}
              {isAdmin && (
                <NavLink to="/backup" className={navItemClass}>
                  🗄 Backup
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="flex flex-col gap-2">
          <button onClick={toggle} className="btn-secondary">
            {dark ? '☀️ Modo claro' : '🌙 Modo oscuro'}
          </button>
          <button onClick={handleLogout} className="btn-danger">
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-3 md:p-4">
        <Outlet />
      </main>
    </div>
  );
}
