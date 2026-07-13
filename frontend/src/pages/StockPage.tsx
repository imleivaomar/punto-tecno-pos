import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Product } from '../types';

export default function StockPage() {
  const [search, setSearch] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');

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

  async function handleAddStock(product: Product) {
    setError('');
    const amount = parseInt(amounts[product.id], 10);
    if (!amount || amount <= 0) {
      setError('Ingrese una cantidad válida');
      return;
    }
    try {
      const { data } = await api.post(`/products/${product.id}/stock`, { amount });
      setResults((prev) => prev.map((p) => (p.id === product.id ? data : p)));
      setAmounts((prev) => ({ ...prev, [product.id]: '' }));
      setSuccessMsg(`Stock actualizado: ${data.name} → ${data.stock} unidades`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al agregar stock');
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Stock</h1>

      {successMsg && (
        <div className="rounded-lg bg-green-100 p-2 text-sm text-green-800 dark:bg-green-900 dark:text-green-200">
          {successMsg}
        </div>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}

      <div className="card">
        <input
          className="input mb-2 text-lg"
          placeholder="Buscar producto por código, nombre o marca..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />

        <div className="space-y-2">
          {results.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 p-3 dark:border-gray-700"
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
                  Cód: {p.code} {p.brand ? `· ${p.brand}` : ''} · Stock actual: {p.stock}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  className="input w-24"
                  type="number"
                  min="1"
                  placeholder="Cant."
                  value={amounts[p.id] || ''}
                  onChange={(e) => setAmounts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                />
                <button className="btn-success px-3 py-2" onClick={() => handleAddStock(p)}>
                  ➕ Agregar stock
                </button>
              </div>
            </div>
          ))}
          {search && results.length === 0 && <p className="text-gray-500">Sin resultados</p>}
          {!search && <p className="text-gray-500">Buscá un producto para agregar stock</p>}
        </div>
      </div>
    </div>
  );
}
