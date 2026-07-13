import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { CartItem, Product } from '../types';
import { useAuth } from '../context/AuthContext';
import UnregisteredItemModal from '../components/pos/UnregisteredItemModal';
import PaymentModal, { PaymentResult } from '../components/pos/PaymentModal';
import WarrantyTicketModal from '../components/pos/WarrantyTicketModal';
import CurrencyInput from '../components/CurrencyInput';
import { formatCurrency } from '../utils/format';

export default function POSPage() {
  const { isVendedor } = useAuth();
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState('0');
  const [observations, setObservations] = useState('');
  const [showUnregistered, setShowUnregistered] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [cashSessionId, setCashSessionId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [warranty, setWarranty] = useState(false);
  const [sending, setSending] = useState(false);
  const [warrantyTicket, setWarrantyTicket] = useState<{
    saleId: string;
    date: string;
    expiresAt?: string | null;
    items: { key: string; description: string; quantity: number }[];
  } | null>(null);

  useEffect(() => {
    api.get('/cash/current').then((res) => setCashSessionId(res.data?.id || null));
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      return;
    }
    const timeout = setTimeout(() => {
      api.get('/products', { params: { search, pageSize: 20 } }).then((res) => setResults(res.data.products));
    }, 250);
    return () => clearTimeout(timeout);
  }, [search]);

  function addProduct(product: Product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          key: product.id,
          productId: product.id,
          description: product.name,
          quantity: 1,
          unitPrice: Number(product.salePrice),
          isUnregistered: false,
          stock: product.stock,
        },
      ];
    });
    setSearch('');
    setResults([]);
  }

  function addUnregistered(data: { description: string; quantity: number; unitPrice: number }) {
    setCart((prev) => [
      ...prev,
      {
        key: `unreg-${Date.now()}`,
        productId: null,
        description: data.description,
        quantity: data.quantity,
        unitPrice: data.unitPrice,
        isUnregistered: true,
      },
    ]);
  }

  function updateQuantity(key: string, quantity: number) {
    if (quantity <= 0) return removeItem(key);
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, quantity } : i)));
  }

  function removeItem(key: string) {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }

  function clearCart() {
    setCart([]);
    setDiscount('0');
    setObservations('');
    setWarranty(false);
  }

  const subtotal = cart.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
  const discountValue = parseFloat(discount) || 0;
  const total = Math.max(subtotal - discountValue, 0);

  async function handleConfirmPayment(payment: PaymentResult) {
    const items = cart.map((i) => ({
      productId: i.productId,
      description: i.description,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      isUnregistered: i.isUnregistered,
    }));

    const { data } = await api.post('/sales', {
      customerId: payment.customerId,
      items,
      discount: discountValue,
      observations: observations || null,
      paymentMethod: payment.paymentMethod,
      cardType: payment.cardType,
      installments: payment.installments,
      amountReceived: payment.amountReceived,
      cashSessionId,
      warranty: payment.warranty,
    });

    setShowPayment(false);

    if (data.warrantyConfirmed) {
      setWarrantyTicket({
        saleId: data.id,
        date: data.date,
        expiresAt: data.warrantyExpiresAt,
        items: cart.map((i) => ({ key: i.key, description: i.description, quantity: i.quantity })),
      });
    }

    clearCart();
    setSuccessMsg(`Venta registrada correctamente. Total: ${formatCurrency(data.total)}`);
    setTimeout(() => setSuccessMsg(''), 4000);
  }

  async function handleSendToCashier() {
    setSending(true);
    try {
      const items = cart.map((i) => ({
        productId: i.productId,
        description: i.description,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        isUnregistered: i.isUnregistered,
      }));

      await api.post('/sales', {
        items,
        observations: observations || null,
        warranty,
        cashSessionId,
      });

      clearCart();
      setSuccessMsg('Venta enviada a caja correctamente.');
      setTimeout(() => setSuccessMsg(''), 4000);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid h-full grid-cols-1 gap-3 lg:grid-cols-[1fr_1.4fr_1fr]">
      {/* Buscador */}
      <div className="card flex flex-col">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Buscar producto</h2>
          <Link to="/cash" className="btn-secondary px-3 py-1 text-sm">
            💰 {cashSessionId ? 'Ir a caja' : 'Abrir caja'}
          </Link>
        </div>
        <input
          className="input mb-2 text-lg"
          placeholder="Código, nombre o marca..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <div className="flex-1 space-y-2 overflow-y-auto">
          {results.map((p) => (
            <button
              key={p.id}
              className="flex w-full items-center gap-3 rounded-lg border border-gray-200 p-3 text-left hover:bg-brand-50 dark:border-gray-700 dark:hover:bg-gray-700"
              onClick={() => addProduct(p)}
              disabled={p.stock <= 0}
            >
              {p.imageUrl ? (
                <img src={p.imageUrl} alt={p.name} className="h-12 w-12 shrink-0 rounded object-cover" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-gray-200 text-gray-400 dark:bg-gray-700">
                  📦
                </div>
              )}
              <div className="flex flex-1 flex-col">
                <span className="font-semibold">{p.name}</span>
                <span className="text-sm text-gray-500">
                  Cód: {p.code} {p.brand ? `· ${p.brand}` : ''} · Stock: {p.stock}
                </span>
                <span className="text-lg font-bold text-brand-600">{formatCurrency(p.salePrice)}</span>
                {p.stock <= 0 && <span className="text-sm text-red-500">Sin stock</span>}
              </div>
            </button>
          ))}
          {search && results.length === 0 && <p className="text-gray-500">Sin resultados</p>}
        </div>

        <button className="btn-secondary mt-3 btn-lg" onClick={() => setShowUnregistered(true)}>
          ➕ Producto sin registrar
        </button>
      </div>

      {/* Carrito */}
      <div className="card flex flex-col">
        <h2 className="mb-2 text-lg font-bold">Ticket</h2>
        {!cashSessionId && (
          <div className="mb-2 rounded-lg bg-yellow-100 p-2 text-sm text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
            ⚠ No hay una caja abierta. Las ventas no quedarán asociadas a una sesión de caja.
          </div>
        )}
        <div className="flex-1 overflow-y-auto">
          {cart.length === 0 && <p className="text-gray-500">No hay productos agregados</p>}
          <div className="space-y-2">
            {cart.map((item) => (
              <div
                key={item.key}
                className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 dark:border-gray-700"
              >
                <div className="flex-1">
                  <p className="font-medium">
                    {item.description} {item.isUnregistered && <span className="text-xs text-orange-500">(sin registrar)</span>}
                  </p>
                  <p className="text-sm text-gray-500">
                    {formatCurrency(item.unitPrice)} c/u · Subtotal: {formatCurrency(item.unitPrice * item.quantity)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button className="btn-secondary px-3 py-1" onClick={() => updateQuantity(item.key, item.quantity - 1)}>
                    -
                  </button>
                  <span className="w-8 text-center text-lg font-bold">{item.quantity}</span>
                  <button className="btn-secondary px-3 py-1" onClick={() => updateQuantity(item.key, item.quantity + 1)}>
                    +
                  </button>
                </div>
                <button className="btn-danger px-3 py-1" onClick={() => removeItem(item.key)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3">
          <label className="label">Observaciones</label>
          <input
            className="input"
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Opcional"
          />
        </div>
      </div>

      {/* Resumen */}
      <div className="card flex flex-col">
        <h2 className="mb-2 text-lg font-bold">Resumen</h2>

        {successMsg && (
          <div className="mb-3 rounded-lg bg-green-100 p-2 text-sm text-green-800 dark:bg-green-900 dark:text-green-200">
            {successMsg}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex justify-between text-lg">
            <span>Subtotal</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          {!isVendedor && (
            <div>
              <label className="label">Descuento</label>
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
          )}
          <div className="flex justify-between border-t border-gray-200 pt-2 text-2xl font-bold dark:border-gray-700">
            <span>Total</span>
            <span>{formatCurrency(isVendedor ? subtotal : total)}</span>
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-gray-200 p-2 dark:border-gray-700">
            <input type="checkbox" checked={warranty} onChange={(e) => setWarranty(e.target.checked)} />
            🛡 Solicitar garantía (7 días)
          </label>
        </div>

        <div className="mt-auto flex flex-col gap-3 pt-4">
          {isVendedor ? (
            <button className="btn-success btn-lg" disabled={cart.length === 0 || sending} onClick={handleSendToCashier}>
              {sending ? 'Enviando...' : '📤 Enviar a caja'}
            </button>
          ) : (
            <button className="btn-success btn-lg" disabled={cart.length === 0} onClick={() => setShowPayment(true)}>
              💰 Cobrar
            </button>
          )}
          <button className="btn-secondary btn-lg" onClick={clearCart} disabled={cart.length === 0}>
            🗑 Limpiar carrito
          </button>
          <button className="btn-danger btn-lg" onClick={clearCart} disabled={cart.length === 0}>
            ✕ Cancelar venta
          </button>
        </div>
      </div>

      {showUnregistered && (
        <UnregisteredItemModal onClose={() => setShowUnregistered(false)} onAdd={addUnregistered} />
      )}

      {showPayment && (
        <PaymentModal total={total} initialWarranty={warranty} onClose={() => setShowPayment(false)} onConfirm={handleConfirmPayment} />
      )}

      {warrantyTicket && (
        <WarrantyTicketModal
          saleId={warrantyTicket.saleId}
          date={warrantyTicket.date}
          expiresAt={warrantyTicket.expiresAt}
          items={warrantyTicket.items}
          onClose={() => setWarrantyTicket(null)}
        />
      )}
    </div>
  );
}
