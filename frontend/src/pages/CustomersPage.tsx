import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import { Customer } from '../types';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/format';

const emptyForm = { id: '', name: '', phone: '', address: '', notes: '' };

export default function CustomersPage() {
  const { isAdmin } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');

  function loadCustomers() {
    api.get('/customers', { params: { search } }).then((res) => setCustomers(res.data));
  }

  useEffect(() => {
    const timeout = setTimeout(loadCustomers, 250);
    return () => clearTimeout(timeout);
  }, [search]);

  function openNew() {
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(c: Customer) {
    setForm({ id: c.id, name: c.name, phone: c.phone || '', address: c.address || '', notes: c.notes || '' });
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload = {
      name: form.name,
      phone: form.phone || null,
      address: form.address || null,
      notes: form.notes || null,
    };
    if (form.id) {
      await api.put(`/customers/${form.id}`, payload);
    } else {
      await api.post('/customers', payload);
    }
    setShowForm(false);
    loadCustomers();
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este cliente?')) return;
    await api.delete(`/customers/${id}`);
    loadCustomers();
  }

  async function openDetail(c: Customer) {
    const { data } = await api.get(`/customers/${c.id}`);
    setSelected(data);
    setPaymentAmount('');
  }

  async function handlePayment(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const amount = parseFloat(paymentAmount);
    if (!amount || amount <= 0) return;
    await api.post(`/customers/${selected.id}/payments`, { amount });
    await openDetail(selected);
    loadCustomers();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Clientes</h1>
        <button className="btn-primary ml-auto" onClick={openNew}>
          + Nuevo cliente
        </button>
      </div>

      <input className="input" placeholder="Buscar por nombre o teléfono..." value={search} onChange={(e) => setSearch(e.target.value)} />

      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="p-2">Nombre</th>
              <th className="p-2">Teléfono</th>
              <th className="p-2">Dirección</th>
              <th className="p-2">Saldo</th>
              <th className="p-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id} className="border-b border-gray-100 dark:border-gray-800">
                <td className="p-2">{c.name}</td>
                <td className="p-2">{c.phone || '-'}</td>
                <td className="p-2">{c.address || '-'}</td>
                <td className="p-2">
                  <span className={Number(c.balance) > 0 ? 'font-bold text-red-500' : ''}>{formatCurrency(c.balance)}</span>
                </td>
                <td className="p-2 space-x-2">
                  <button className="btn-secondary px-3 py-1" onClick={() => openDetail(c)}>
                    Cuenta corriente
                  </button>
                  <button className="btn-secondary px-3 py-1" onClick={() => openEdit(c)}>
                    Editar
                  </button>
                  {isAdmin && (
                    <button className="btn-danger px-3 py-1" onClick={() => handleDelete(c.id)}>
                      Eliminar
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {customers.length === 0 && <p className="p-4 text-center text-gray-500">No hay clientes</p>}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-md">
            <h2 className="mb-4 text-xl font-bold">{form.id ? 'Editar cliente' : 'Nuevo cliente'}</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="label">Nombre</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="label">Teléfono</label>
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="label">Dirección</label>
                <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div>
                <label className="label">Observaciones</label>
                <input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" className="btn-secondary flex-1" onClick={() => setShowForm(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="mb-1 text-xl font-bold">{selected.name}</h2>
            <p className="mb-4 text-lg">
              Saldo actual: <span className={Number(selected.balance) > 0 ? 'font-bold text-red-500' : 'font-bold text-green-500'}>{formatCurrency(selected.balance)}</span>
            </p>

            <form onSubmit={handlePayment} className="mb-4 flex gap-2">
              <input
                className="input"
                type="number"
                step="0.01"
                min="0"
                placeholder="Monto a abonar"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
              <button type="submit" className="btn-success whitespace-nowrap">
                Registrar pago
              </button>
            </form>

            <h3 className="mb-2 font-semibold">Historial de movimientos</h3>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {(selected.accountMovements || []).map((m) => (
                <div key={m.id} className="flex justify-between rounded-lg border border-gray-200 p-2 text-sm dark:border-gray-700">
                  <div>
                    <p className="font-medium">{m.description}</p>
                    <p className="text-gray-500">{new Date(m.createdAt).toLocaleString('es-AR')}</p>
                  </div>
                  <div className="text-right">
                    <p className={m.type === 'PAYMENT' ? 'text-green-500' : 'text-red-500'}>
                      {m.type === 'PAYMENT' ? '-' : '+'}
                      {formatCurrency(Math.abs(Number(m.amount)))}
                    </p>
                    <p className="text-gray-500">Saldo: {formatCurrency(m.balanceAfter)}</p>
                  </div>
                </div>
              ))}
              {(selected.accountMovements || []).length === 0 && <p className="text-gray-500">Sin movimientos</p>}
            </div>

            <button className="btn-secondary mt-4 w-full" onClick={() => setSelected(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
