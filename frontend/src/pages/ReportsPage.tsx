import { ReactNode, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/format';
import { Branch } from '../types';

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  QR: 'QR',
  ACCOUNT: 'Cuenta corriente',
  CARD_BANCARIZADA: 'Tarjeta Bancarizada',
  CARD_PREMIER: 'Tarjeta Premier',
  CARD_NARANJA: 'Tarjeta Naranja',
  CARD_COMUN: 'Tarjeta Común',
};

export default function ReportsPage() {
  const { isAdmin, user } = useAuth();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState(user?.branchId || '');
  const [salesByDay, setSalesByDay] = useState<any[]>([]);
  const [salesByMonth, setSalesByMonth] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<any[]>([]);
  const [customersDebt, setCustomersDebt] = useState<any[]>([]);
  const [profit, setProfit] = useState<any>(null);

  useEffect(() => {
    if (isAdmin) {
      api.get('/branches').then((res) => setBranches(res.data));
    }
  }, [isAdmin]);

  function load() {
    const params: Record<string, string> = {};
    if (dateFrom) params.dateFrom = dateFrom;
    if (dateTo) params.dateTo = dateTo;
    if (isAdmin && branchId) params.branchId = branchId;

    api.get('/reports/sales-by-day', { params }).then((res) => setSalesByDay(res.data));
    api.get('/reports/sales-by-month', { params }).then((res) => setSalesByMonth(res.data));
    api.get('/reports/top-products', { params }).then((res) => setTopProducts(res.data));
    api.get('/reports/payment-methods', { params }).then((res) => setPaymentMethods(res.data));
    api.get('/reports/customers-debt').then((res) => setCustomersDebt(res.data));
    api.get('/reports/profit', { params }).then((res) => setProfit(res.data));
  }

  useEffect(() => {
    load();
  }, [dateFrom, dateTo, branchId]);

  function buildQuery() {
    const params = new URLSearchParams();
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    if (isAdmin && branchId) params.set('branchId', branchId);
    return params.toString();
  }

  async function deleteDay(date: string) {
    if (!confirm(`¿Eliminar todas las ventas del día ${date}? Esta acción no se puede deshacer.`)) return;
    await api.delete('/sales/by-date', { params: { date } });
    load();
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Reportes</h1>

      <div className="card flex flex-wrap items-end gap-2">
        <div>
          <label className="label">Desde</label>
          <input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">Hasta</label>
          <input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        {isAdmin && (
          <div>
            <label className="label">Sucursal</label>
            <select className="input" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <a className="btn-secondary" href={`/api/reports/export/sales.xlsx?${buildQuery()}`} target="_blank" rel="noreferrer">
          📊 Exportar Excel
        </a>
        <a className="btn-secondary" href={`/api/reports/export/sales.pdf?${buildQuery()}`} target="_blank" rel="noreferrer">
          📄 Exportar PDF
        </a>
      </div>

      {profit && (
        <div className="card grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Stat label="Ingresos" value={formatCurrency(profit.revenue)} />
          <Stat label="Costos" value={formatCurrency(profit.cost)} />
          <Stat label="Ganancia estimada" value={formatCurrency(profit.profit)} highlight />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 text-lg font-bold">Ventas por día</h2>
          <Table
            rows={salesByDay}
            columns={[
              { key: 'date', label: 'Fecha' },
              { key: 'total', label: 'Total', format: (v) => formatCurrency(v) },
            ]}
            actions={
              isAdmin
                ? (row) => (
                    <button className="btn-danger px-2 py-1 text-xs" onClick={() => deleteDay(row.date)}>
                      🗑 Borrar
                    </button>
                  )
                : undefined
            }
          />
        </div>

        <div className="card">
          <h2 className="mb-2 text-lg font-bold">Ventas por mes</h2>
          <Table
            rows={salesByMonth}
            columns={[
              { key: 'month', label: 'Mes' },
              { key: 'total', label: 'Total', format: (v) => formatCurrency(v) },
            ]}
          />
        </div>

        <div className="card">
          <h2 className="mb-2 text-lg font-bold">Productos más vendidos</h2>
          <Table
            rows={topProducts}
            columns={[
              { key: 'description', label: 'Producto' },
              { key: 'quantity', label: 'Cantidad' },
              { key: 'total', label: 'Total', format: (v) => formatCurrency(v) },
            ]}
          />
        </div>

        <div className="card">
          <h2 className="mb-2 text-lg font-bold">Métodos de pago más utilizados</h2>
          <Table
            rows={paymentMethods}
            columns={[
              { key: 'method', label: 'Método', format: (v) => PAYMENT_LABELS[v] || v },
              { key: 'count', label: 'Cantidad' },
              { key: 'total', label: 'Total', format: (v) => formatCurrency(v) },
            ]}
          />
        </div>

        <div className="card lg:col-span-2">
          <h2 className="mb-2 text-lg font-bold">Clientes con deuda</h2>
          <Table
            rows={customersDebt}
            columns={[
              { key: 'name', label: 'Cliente' },
              { key: 'phone', label: 'Teléfono', format: (v) => v || '-' },
              { key: 'balance', label: 'Saldo', format: (v) => formatCurrency(v) },
            ]}
          />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg p-3 ${highlight ? 'bg-green-100 dark:bg-green-900' : 'bg-gray-100 dark:bg-gray-700'}`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}

function Table({
  rows,
  columns,
  actions,
}: {
  rows: any[];
  columns: { key: string; label: string; format?: (v: any) => string }[];
  actions?: (row: any) => ReactNode;
}) {
  if (rows.length === 0) return <p className="text-gray-500">Sin datos</p>;
  return (
    <div className="max-h-72 overflow-y-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700">
            {columns.map((c) => (
              <th key={c.key} className="p-1">
                {c.label}
              </th>
            ))}
            {actions && <th className="p-1"></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-gray-100 dark:border-gray-800">
              {columns.map((c) => (
                <td key={c.key} className="p-1">
                  {c.format ? c.format(row[c.key]) : row[c.key]}
                </td>
              ))}
              {actions && <td className="p-1 text-right">{actions(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
