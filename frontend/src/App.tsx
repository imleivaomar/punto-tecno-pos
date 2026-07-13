import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import POSPage from './pages/POSPage';
import ProductsPage from './pages/ProductsPage';
import CustomersPage from './pages/CustomersPage';
import CashPage from './pages/CashPage';
import SalesHistoryPage from './pages/SalesHistoryPage';
import ReviewPage from './pages/ReviewPage';
import ReportsPage from './pages/ReportsPage';
import UsersPage from './pages/UsersPage';
import StockPage from './pages/StockPage';
import BackupPage from './pages/BackupPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<POSPage />} />

          <Route element={<ProtectedRoute roles={['ADMIN', 'REPOSITOR']} />}>
            <Route path="/stock" element={<StockPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN', 'CASHIER']} />}>
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/cash" element={<CashPage />} />
            <Route path="/sales" element={<SalesHistoryPage />} />
            <Route path="/review" element={<ReviewPage />} />
          </Route>

          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/backup" element={<BackupPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
