import { FormEvent, useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { api } from '../api/client';
import { CashMovement, CashSession } from '../types';
import CurrencyInput from '../components/CurrencyInput';
import { formatCurrency } from '../utils/format';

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
  const [session, setSession] = useState<CashSession | null | undefined>(undefined);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [initialAmount, setInitialAmount] = useState('10000');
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
      setInitialAmount('10000');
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
              <CurrencyInput className="input text-xl" value={initialAmount} onChange={setInitialAmount} autoFocus placeholder="$0" />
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
        <button className="btn-danger ml-auto" onClick={() => setShowClose(true)}>
          Cerrar caja
        </button>
      </div>

      <div className="card grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Abierta por" value={session.openedBy?.name || '-'} />
        <Stat label="Fecha apertura" value={new Date(session.openedAt).toLocaleString('es-AR')} />
        <Stat label="Monto inicial" value={formatCurrency(session.initialAmount)} />
        {summary && <Stat label="Ventas registradas" value={String(summary.salesCount)} />}
      </div>

      {summary && (
        <div className="card">
          <h2 className="mb-2 text-lg font-bold">Totales por método de pago</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.entries(summary.totalsByMethod).map(([key, val]: [string, any]) => (
              <div key={key} className="rounded-lg bg-gray-100 p-2 dark:bg-gray-700">
                <p className="text-sm text-gray-500">{PAYMENT_LABELS[key] || key}</p>
                <p className="text-lg font-bold">{formatCurrency(val as any)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Total vendido" value={formatCurrency(summary.totalSold)} />
            <Stat label="Productos vendidos" value={String(summary.registeredItemsCount)} />
            <Stat label="Sin registrar vendidos" value={String(summary.unregisteredItemsCount)} />
            <Stat
              label="Ingresos / Egresos manuales"
              value={`+${formatCurrency(summary.manualIncome)} / -${formatCurrency(summary.manualExpense)}`}
            />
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
          <CurrencyInput className="input w-32" value={movAmount} onChange={setMovAmount} placeholder="Monto" />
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
                {m.type === 'INCOME' ? '+' : '-'}
                {formatCurrency(m.amount)}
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
                <CurrencyInput className="input text-xl" value={finalAmount} onChange={setFinalAmount} autoFocus placeholder="$0" />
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
  const ref = useRef<HTMLDivElement>(null);
  const [working, setWorking] = useState(false);

  const closedAt = new Date(result.session.closedAt);
  const turno = closedAt.getHours() < 14 ? 'Mañana' : 'Tarde';
  const cajero = result.session.closedBy?.name || '-';
  const totals = result.summary.totalsByMethod;
  const totalCash = Number(totals.CASH) || 0;
  const totalTransfer = Number(totals.TRANSFER) || 0;
  const totalQR = Number(totals.QR) || 0;
  const totalCard =
    (Number(totals.CARD_BANCARIZADA) || 0) +
    (Number(totals.CARD_PREMIER) || 0) +
    (Number(totals.CARD_NARANJA) || 0) +
    (Number(totals.CARD_COMUN) || 0);
  const totalSold = Number(result.summary.totalSold) || 0;

  function handlePrint() {
    window.print();
  }

  async function handleShareOrDownload() {
    if (!ref.current) return;
    setWorking(true);
    try {
      const canvas = await html2canvas(ref.current);
      canvas.toBlob(async (blob) => {
        if (!blob) {
          setWorking(false);
          return;
        }
        const fileName = `cierre-${closedAt.toISOString().slice(0, 10)}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: 'Resumen de cierre' });
          } catch {
            // el usuario canceló el share
          }
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          a.click();
          URL.revokeObjectURL(url);
        }
        setWorking(false);
      }, 'image/jpeg');
    } catch {
      setWorking(false);
    }
  }

  return (
    <div className="card border-2 border-green-500 print:static print:border-0">
      <div ref={ref} id="close-summary" className="space-y-2 bg-white p-2 dark:bg-gray-800">
        <h2 className="text-lg font-bold">Resumen de cierre de caja</h2>
        <div className="space-y-1 text-sm">
          <p>
            <span className="font-semibold">Fecha:</span> {closedAt.toLocaleDateString('es-AR')}
          </p>
          <p>
            <span className="font-semibold">Turno:</span> {turno}
          </p>
          <p>
            <span className="font-semibold">Cajero:</span> {cajero}
          </p>
          <hr className="border-gray-300 dark:border-gray-600" />
          <p>
            <span className="font-semibold">Total efectivo:</span> {formatCurrency(totalCash)}
          </p>
          <p>
            <span className="font-semibold">Total Transferencia:</span> {formatCurrency(totalTransfer)}
          </p>
          <p>
            <span className="font-semibold">Total QR:</span> {formatCurrency(totalQR)}
          </p>
          <p>
            <span className="font-semibold">Total tarjeta:</span> {formatCurrency(totalCard)}
          </p>
          <hr className="border-gray-300 dark:border-gray-600" />
          <p className="text-lg font-bold">Total: {formatCurrency(totalSold)}</p>
          <hr className="border-gray-300 dark:border-gray-600" />
          <p>Efectivo esperado: {formatCurrency(result.expectedCash)}</p>
          <p>Monto contado: {formatCurrency(result.session.finalAmount)}</p>
          <p className={Number(result.difference) === 0 ? 'text-green-500' : 'text-red-500'}>
            Diferencia: {formatCurrency(result.difference)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 print:hidden">
        <button className="btn-secondary flex-1" onClick={onClose}>
          Cerrar resumen
        </button>
        <button className="btn-secondary flex-1" onClick={handlePrint}>
          🖨 Imprimir
        </button>
        <button className="btn-primary flex-1" onClick={handleShareOrDownload} disabled={working}>
          {working ? 'Generando...' : '📤 Compartir / Descargar imagen'}
        </button>
      </div>
    </div>
  );
}
