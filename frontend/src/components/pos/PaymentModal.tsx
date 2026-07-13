import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { CardType, Customer, PaymentMethod } from '../../types';
import { CARD_TYPE_LABELS, getCardSurchargePercent, INSTALLMENT_OPTIONS } from '../../utils/cardSurcharge';
import CurrencyInput from '../CurrencyInput';
import { formatCurrency } from '../../utils/format';

export interface PaymentResult {
  paymentMethod: PaymentMethod;
  cardType?: CardType | null;
  installments?: number | null;
  amountReceived?: number | null;
  customerId?: string | null;
  warranty?: boolean;
}

interface Props {
  total: number; // subtotal - descuento (sin recargo)
  initialWarranty?: boolean;
  onClose: () => void;
  onConfirm: (result: PaymentResult) => Promise<void>;
}

const METHODS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'CASH', label: 'Efectivo', icon: '💵' },
  { value: 'TRANSFER', label: 'Transferencia', icon: '🏦' },
  { value: 'QR', label: 'QR', icon: '📱' },
  { value: 'ACCOUNT', label: 'Cuenta corriente', icon: '📒' },
  { value: 'CARD', label: 'Tarjeta', icon: '💳' },
];

export default function PaymentModal({ total, initialWarranty, onClose, onConfirm }: Props) {
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cardType, setCardType] = useState<CardType>('BANCARIZADA');
  const [installments, setInstallments] = useState(1);
  const [amountReceived, setAmountReceived] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [warranty, setWarranty] = useState(initialWarranty || false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (method === 'ACCOUNT') {
      api.get('/customers', { params: { search: customerSearch } }).then((res) => setCustomers(res.data));
    }
  }, [method, customerSearch]);

  const surchargePercent = method === 'CARD' ? getCardSurchargePercent(cardType, installments) : 0;
  const surchargeAmount = (total * surchargePercent) / 100;
  const finalTotal = total + surchargeAmount;
  const received = parseFloat(amountReceived) || 0;
  const change = received - finalTotal;

  async function handleConfirm() {
    setError('');

    if (method === 'CASH' && (received < finalTotal || !amountReceived)) {
      setError('El monto recibido debe ser mayor o igual al total');
      return;
    }
    if (method === 'ACCOUNT' && !customerId) {
      setError('Debe seleccionar un cliente para cuenta corriente');
      return;
    }

    setLoading(true);
    try {
      await onConfirm({
        paymentMethod: method,
        cardType: method === 'CARD' ? cardType : null,
        installments: method === 'CARD' ? installments : null,
        amountReceived: method === 'CASH' ? received : null,
        customerId: method === 'ACCOUNT' ? customerId : null,
        warranty,
      });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al registrar la venta');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <h2 className="mb-4 text-2xl font-bold">Cobrar</h2>

        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {METHODS.map((m) => (
            <button
              key={m.value}
              className={`btn flex-col py-4 ${
                method === m.value ? 'bg-brand-600 text-white' : 'btn-secondary'
              }`}
              onClick={() => setMethod(m.value)}
            >
              <span className="text-2xl">{m.icon}</span>
              <span className="text-sm">{m.label}</span>
            </button>
          ))}
        </div>

        {method === 'CARD' && (
          <div className="mb-4 space-y-3">
            <div>
              <label className="label">Tipo de tarjeta</label>
              <select
                className="input"
                value={cardType}
                onChange={(e) => {
                  setCardType(e.target.value as CardType);
                  setInstallments(1);
                }}
              >
                {Object.entries(CARD_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Cuotas</label>
              <select className="input" value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
                {INSTALLMENT_OPTIONS[cardType].map((n) => (
                  <option key={n} value={n}>
                    {n} cuota{n > 1 ? 's' : ''}
                    {getCardSurchargePercent(cardType, n) > 0 ? ` (+${getCardSurchargePercent(cardType, n)}%)` : ' (sin interés)'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {method === 'ACCOUNT' && (
          <div className="mb-4 space-y-2">
            <label className="label">Cliente</label>
            <input
              className="input"
              placeholder="Buscar cliente por nombre o teléfono..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
            />
            <div className="max-h-40 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
              {customers.map((c) => (
                <button
                  key={c.id}
                  className={`block w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 ${
                    customerId === c.id ? 'bg-brand-50 dark:bg-brand-700/30 font-semibold' : ''
                  }`}
                  onClick={() => setCustomerId(c.id)}
                >
                  {c.name} {c.balance > 0 && <span className="text-red-500">(debe {formatCurrency(c.balance)})</span>}
                </button>
              ))}
              {customers.length === 0 && <p className="p-2 text-sm text-gray-500">Sin resultados</p>}
            </div>
          </div>
        )}

        {method === 'CASH' && (
          <div className="mb-4">
            <label className="label">Monto recibido</label>
            <CurrencyInput
              className="input text-xl"
              value={amountReceived}
              onChange={setAmountReceived}
              autoFocus
              placeholder="$0"
            />
            {received > 0 && (
              <p className="mt-2 text-lg">
                Vuelto: <span className="font-bold text-green-500">{formatCurrency(Math.max(change, 0))}</span>
              </p>
            )}
          </div>
        )}

        <div className="mb-4 space-y-1 rounded-lg bg-gray-100 p-3 dark:bg-gray-700">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatCurrency(total)}</span>
          </div>
          {surchargeAmount > 0 && (
            <div className="flex justify-between text-orange-500">
              <span>Recargo ({surchargePercent}%)</span>
              <span>+{formatCurrency(surchargeAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-xl font-bold">
            <span>Total</span>
            <span>{formatCurrency(finalTotal)}</span>
          </div>
        </div>

        <label className="mb-4 flex items-center gap-2 rounded-lg border border-gray-200 p-2 dark:border-gray-700">
          <input type="checkbox" checked={warranty} onChange={(e) => setWarranty(e.target.checked)} />
          🛡 Confirmar garantía (7 días)
        </label>

        {error && <p className="mb-3 text-sm text-red-500">{error}</p>}

        <div className="flex gap-3">
          <button className="btn-secondary flex-1" onClick={onClose} disabled={loading}>
            Volver
          </button>
          <button className="btn-success btn-lg flex-1" onClick={handleConfirm} disabled={loading}>
            {loading ? 'Procesando...' : 'Confirmar cobro'}
          </button>
        </div>
      </div>
    </div>
  );
}
