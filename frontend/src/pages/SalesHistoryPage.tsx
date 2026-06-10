import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Sale } from '../types';
import { useAuth } from '../context/AuthContext';

const PAYMENT_LABELS: Record<string, string> = {
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
  QR: 'QR',
  ACCOUNT: 'Cuenta corriente',
  CARD: 'Tarjeta',
};

const CARD_LABELS: Record<string, string> = {
  BANCARIZADA: 'Bancarizada',
  PREMIER: 'Premier',
  NARANJA: 'Naranja',
  COMUN: 'Común',
};

export default function SalesHistoryPage() {
  const { isAdmin } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [selected, setSelected] = useState<Sale | null>(null);

  function load() {
    const params: Record<string, string> = {};
    if (isAdmin) {
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
    }
    if (paymentMethod) params.paymentMethod = paymentMethod;
    api.get('/sales', { params }).then((res) => setSales(res.data.sales));
  }

  useEffect(() => {
    load();
  }, [dateFrom, dateTo, paymentMethod]);

  async function handleCancel(id: string) {
    if (!confirm('¿Cancelar esta venta? Se repondrá el stock y se revertirá la cuenta corriente si corresponde.')) return;
    await api.post(`/sales/${id}/cancel`);
    load();
    setSelected(null);
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Historial de ventas</h1>
      {!isAdmin && <p className="text-sm text-gray-500">Como cajero, solo podés ver las ventas del día de hoy.</p>}

      <div className="card flex flex-wrap gap-2">
        {isAdmin && (
          <>
            <div>
              <label className="label">Desde</label>
              <input className="input" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label className="label">Hasta</label>
              <input className="input" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </>
        )}
        <div>
          <label className="label">Método de pago</label>
          <select className="input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(PAYMENT_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="p-2">Fecha</th>
              <th className="p-2">Vendedor</th>
              <th className="p-2">Cliente</th>
              <th className="p-2">Método</th>
              <th className="p-2">Total</th>
              <th className="p-2">Estado</th>
              <th className="p-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id} className="border-b border-gray-100 dark:border-gray-800">
                <td className="p-2">{new Date(s.date).toLocaleString('es-AR')}</td>
                <td className="p-2">{s.user?.name}</td>
                <td className="p-2">{s.customer?.name || '-'}</td>
                <td className="p-2">
                  {PAYMENT_LABELS[s.paymentMethod]}
                  {s.cardType ? ` (${CARD_LABELS[s.cardType]} - ${s.installments}c)` : ''}
                </td>
                <td className="p-2 font-bold">${Number(s.total).toFixed(2)}</td>
                <td className="p-2">
                  <span className={s.status === 'CANCELLED' ? 'text-red-500' : 'text-green-500'}>
                    {s.status === 'CANCELLED' ? 'Cancelada' : 'Completada'}
                  </span>
                </td>
                <td className="p-2">
                  <button className="btn-secondary px-3 py-1" onClick={() => setSelected(s)}>
                    Ver detalle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {sales.length === 0 && <p className="p-4 text-center text-gray-500">No hay ventas</p>}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="mb-2 text-xl font-bold">Detalle de venta</h2>
            <p className="text-sm text-gray-500">{new Date(selected.date).toLocaleString('es-AR')}</p>
            <p className="text-sm text-gray-500">
              Vendedor: {selected.user?.name} {selected.customer && `· Cliente: ${selected.customer.name}`}
            </p>

            <div className="my-3 space-y-1">
              {selected.items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span>
                    {item.quantity} x {item.description} {item.isUnregistered && <em className="text-orange-500">(sin registrar)</em>}
                  </span>
                  <span>${Number(item.subtotal).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 border-t border-gray-200 pt-2 dark:border-gray-700">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${Number(selected.subtotal).toFixed(2)}</span>
              </div>
              {Number(selected.discount) > 0 && (
                <div className="flex justify-between text-green-500">
                  <span>Descuento</span>
                  <span>-${Number(selected.discount).toFixed(2)}</span>
                </div>
              )}
              {Number(selected.surcharge) > 0 && (
                <div className="flex justify-between text-orange-500">
                  <span>Recargo</span>
                  <span>+${Number(selected.surcharge).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-xl font-bold">
                <span>Total</span>
                <span>${Number(selected.total).toFixed(2)}</span>
              </div>
              {selected.paymentMethod === 'CASH' && (
                <>
                  <div className="flex justify-between">
                    <span>Recibido</span>
                    <span>${Number(selected.amountReceived).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Vuelto</span>
                    <span>${Number(selected.changeGiven).toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>

            {selected.observations && <p className="mt-2 text-sm italic text-gray-500">"{selected.observations}"</p>}

            <div className="mt-4 flex gap-3">
              <button className="btn-secondary flex-1" onClick={() => setSelected(null)}>
                Cerrar
              </button>
              {isAdmin && selected.status !== 'CANCELLED' && (
                <button className="btn-danger flex-1" onClick={() => handleCancel(selected.id)}>
                  Cancelar venta
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
