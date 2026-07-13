import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Sale } from '../types';
import PaymentModal, { PaymentResult } from '../components/pos/PaymentModal';
import WarrantyTicketModal from '../components/pos/WarrantyTicketModal';
import { formatCurrency } from '../utils/format';

export default function ReviewPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [approving, setApproving] = useState<Sale | null>(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [warrantyTicket, setWarrantyTicket] = useState<{
    saleId: string;
    date: string;
    expiresAt?: string | null;
    customerName?: string | null;
    items: { key: string; description: string; quantity: number }[];
  } | null>(null);

  function load() {
    api.get('/sales/pending').then((res) => setSales(res.data));
  }

  useEffect(() => {
    load();
  }, []);

  async function handleApprove(payment: PaymentResult) {
    if (!approving) return;
    const { data } = await api.post(`/sales/${approving.id}/approve`, {
      paymentMethod: payment.paymentMethod,
      cardType: payment.cardType,
      installments: payment.installments,
      amountReceived: payment.amountReceived,
      customerId: payment.customerId,
      confirmWarranty: payment.warranty,
    });

    if (data.warrantyConfirmed) {
      setWarrantyTicket({
        saleId: data.id,
        date: data.date,
        expiresAt: data.warrantyExpiresAt,
        customerName: approving.customer?.name,
        items: approving.items.map((item) => ({ key: item.id, description: item.description, quantity: item.quantity })),
      });
    }

    setApproving(null);
    setSuccessMsg('Venta aprobada correctamente');
    setTimeout(() => setSuccessMsg(''), 4000);
    load();
  }

  async function handleReject(sale: Sale) {
    if (!confirm('¿Rechazar esta venta? Quedará cancelada.')) return;
    setError('');
    try {
      await api.post(`/sales/${sale.id}/reject`);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al rechazar la venta');
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Revisión de ventas</h1>

      {successMsg && (
        <div className="rounded-lg bg-green-100 p-2 text-sm text-green-800 dark:bg-green-900 dark:text-green-200">
          {successMsg}
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}

      {sales.length === 0 && <p className="text-gray-500">No hay ventas pendientes de revisión</p>}

      <div className="space-y-3">
        {sales.map((sale) => (
          <div key={sale.id} className="card">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">
                  Vendedor: {sale.user?.name} {sale.customer && `· Cliente: ${sale.customer.name}`}
                </p>
                <p className="text-sm text-gray-500">{new Date(sale.date).toLocaleString('es-AR')}</p>
                {sale.warrantyRequested && (
                  <span className="mt-1 inline-block rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                    🛡 Garantía solicitada
                  </span>
                )}
              </div>
              <p className="text-xl font-bold">{formatCurrency(sale.total)}</p>
            </div>

            <div className="mb-2 space-y-1">
              {sale.items.map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span>
                    {item.quantity} x {item.description}
                  </span>
                  <span>{formatCurrency(item.subtotal)}</span>
                </div>
              ))}
            </div>

            {sale.observations && <p className="mb-2 text-sm text-gray-500">Obs: {sale.observations}</p>}

            <div className="flex gap-3">
              <button className="btn-success btn-lg flex-1" onClick={() => setApproving(sale)}>
                ✅ Aprobar
              </button>
              <button className="btn-danger btn-lg flex-1" onClick={() => handleReject(sale)}>
                ✕ Rechazar
              </button>
            </div>
          </div>
        ))}
      </div>

      {approving && (
        <PaymentModal
          total={Number(approving.subtotal) - Number(approving.discount)}
          initialWarranty={approving.warrantyRequested}
          onClose={() => setApproving(null)}
          onConfirm={handleApprove}
        />
      )}

      {warrantyTicket && (
        <WarrantyTicketModal
          saleId={warrantyTicket.saleId}
          date={warrantyTicket.date}
          expiresAt={warrantyTicket.expiresAt}
          customerName={warrantyTicket.customerName}
          items={warrantyTicket.items}
          onClose={() => setWarrantyTicket(null)}
        />
      )}
    </div>
  );
}
