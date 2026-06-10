import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import { CashMovement, CashSession } from '../types';
import { useAuth } from '../context/AuthContext';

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

export default function CashPage() {
  const { isAdmin } = useAuth();
  const [session, setSession] = useState<CashSession | null | undefined>(undefined);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [initialAmount, setInitialAmount] = useState('');
  const [movType, setMovType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [movAmount, setMovAmount] = useState('');
  const [movDescription, setMovDescription] = useState('');
  const [summary, setSummary] = useState<any>(null);
  const [showClose, setShowClose] = useState(false);
  const [finalAmount, setFinalAmount] = useState('');
  const [closeResult, setCloseResult] = useState<any>(null);
  const [error, setError] = useState('');

  function load() {
    api.get('/cash/current').then((res) => {
      setSession(res.data);
      if (res.data) {
        loadMovements(res.data.id);
        loadSummary(res.data.id);
      }
    });
  }

  function loadMovements(id: string) {
    api.get(`/cash/${id}/movements`).then((res) => setMovements(res.data));
  }

  function loadSummary(id: string) {
    api.get(`/cash/${id}/summary`).then((res) => setSummary(res.data));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleOpen(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/cash/open', { initialAmount: parseFloat(initialAmount) || 0 });
      setInitialAmount('');
      load();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al abrir la caja');
    }
  }

  async function handleMovement(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    const amount = parseFloat(movAmount);
    if (!amount || amount <= 0 || !movDescription.trim()) return;
    await api.post(`/cash/${session.id}/movements`, { type: movType, amount, description: movDescription.trim() });
    setMovAmount('');
    setMovDescription('');
    loadMovements(session.id);
    loadSummary(session.id);
  }

  async function handleClose(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setError('');
    try {
      const { data } = await api.post(`/cash/${session.id}/close`, {
        finalAmount: parseFloat(finalAmount) || 0,
      });
      setCloseResult(data);
      setShowClose(false);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al cerrar la caja');
    }
  }

  if (session === undefined) return <p>Cargando...</p>;

  if (!session) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <h1 className="text-2xl font-bold">Apertura de caja</h1>

        {closeResult && <CloseSummary result={closeResult} onClose={() => setCloseResult(null)} />}

        <div className="card">
          <p className="mb-4">No hay una caja abierta. Ingresá el monto inicial para comenzar.</p>
          <form onSubmit={handleOpen} className="space-y-3">
            <div>
              <label className="label">Monto inicial</label>
              <input className="input text-xl" type="number" min="0" step="0.01" value={initialAmount} onChange={(e) => setInitialAmount(e.target.value)} autoFocus />
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            <button type="submit" className="btn-primary btn-lg w-full">
              Abrir caja
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Caja abierta</h1>
        {isAdmin && (
          <button className="btn-danger ml-auto" onClick={() => setShowClose(true)}>
            Cerrar caja
          </button>
        )}
      </div>

      <div className="card grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Abierta por" value={session.openedBy?.name || '-'} />
        <Stat label="Fecha apertura" value={new Date(session.openedAt).toLocaleString('es-AR')} />
        <Stat label="Monto inicial" value={`$${Number(session.initialAmount).toFixed(2)}`} />
        {summary && <Stat label="Ventas registradas" value={String(summary.salesCount)} />}
      </div>

      {summary && (
        <div className="card">
          <h2 className="mb-2 text-lg font-bold">Totales por método de pago</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(summary.totalsByMethod).map(([key, val]: [string, any]) => (
              <div key={key} className="rounded-lg bg-gray-100 p-2 dark:bg-gray-700">
                <p className="text-sm text-gray-500">{PAYMENT_LABELS[key] || key}</p>
                <p className="text-lg font-bold">${Number(val).toFixed(2)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Total vendido" value={`$${Number(summary.totalSold).toFixed(2)}`} />
            <Stat label="Productos vendidos" value={String(summary.registeredItemsCount)} />
            <Stat label="Sin registrar vendidos" value={String(summary.unregisteredItemsCount)} />
            <Stat label="Ingresos / Egresos manuales" value={`+$${Number(summary.manualIncome).toFixed(2)} / -$${Number(summary.manualExpense).toFixed(2)}`} />
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="mb-2 text-lg font-bold">Movimientos de caja</h2>
        <form onSubmit={handleMovement} className="mb-3 flex flex-wrap gap-2">
          <select className="input w-40" value={movType} onChange={(e) => setMovType(e.target.value as any)}>
            <option value="INCOME">Ingreso</option>
            <option value="EXPENSE">Egreso</option>
          </select>
          <input className="input w-32" type="number" min="0" step="0.01" placeholder="Monto" value={movAmount} onChange={(e) => setMovAmount(e.target.value)} />
          <input className="input flex-1 min-w-[160px]" placeholder="Descripción" value={movDescription} onChange={(e) => setMovDescription(e.target.value)} />
          <button type="submit" className="btn-primary">
            Agregar
          </button>
        </form>

        <div className="max-h-64 space-y-2 overflow-y-auto">
          {movements.map((m) => (
            <div key={m.id} className="flex justify-between rounded-lg border border-gray-200 p-2 text-sm dark:border-gray-700">
              <div>
                <p className="font-medium">{m.description}</p>
                <p className="text-gray-500">
                  {m.user?.name} · {new Date(m.createdAt).toLocaleString('es-AR')}
                </p>
              </div>
              <p className={m.type === 'INCOME' ? 'font-bold text-green-500' : 'font-bold text-red-500'}>
                {m.type === 'INCOME' ? '+' : '-'}${Number(m.amount).toFixed(2)}
              </p>
            </div>
          ))}
          {movements.length === 0 && <p className="text-gray-500">Sin movimientos</p>}
        </div>
      </div>

      {showClose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-sm">
            <h2 className="mb-4 text-xl font-bold">Cerrar caja</h2>
            <form onSubmit={handleClose} className="space-y-3">
              <div>
                <label className="label">Monto contado en caja</label>
                <input className="input text-xl" type="number" min="0" step="0.01" value={finalAmount} onChange={(e) => setFinalAmount(e.target.value)} autoFocus />
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <div className="flex gap-3">
                <button type="button" className="btn-secondary flex-1" onClick={() => setShowClose(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-danger flex-1">
                  Confirmar cierre
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-100 p-2 dark:bg-gray-700">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}

function CloseSummary({ result, onClose }: { result: any; onClose: () => void }) {
  return (
    <div className="card border-2 border-green-500">
      <h2 className="mb-2 text-lg font-bold">Resumen de cierre anterior</h2>
      <div className="space-y-1 text-sm">
        <p>Total vendido: ${Number(result.summary.totalSold).toFixed(2)}</p>
        <p>Cantidad de ventas: {result.summary.salesCount}</p>
        <p>Efectivo esperado: ${Number(result.expectedCash).toFixed(2)}</p>
        <p>Monto contado: ${Number(result.session.finalAmount).toFixed(2)}</p>
        <p className={Number(result.difference) === 0 ? 'text-green-500' : 'text-red-500'}>
          Diferencia: ${Number(result.difference).toFixed(2)}
        </p>
      </div>
      <button className="btn-secondary mt-3 w-full" onClick={onClose}>
        Cerrar resumen
      </button>
    </div>
  );
}
