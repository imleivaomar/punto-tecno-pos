import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import { Branch, Category, Product } from '../types';
import CurrencyInput from '../components/CurrencyInput';
import { formatCurrency } from '../utils/format';

const emptyForm = {
  id: '',
  code: '',
  name: '',
  brand: '',
  categoryId: '',
  costPrice: '',
  salePrice: '',
  imageUrl: '',
  stocks: {} as Record<string, { stock: string; minStock: string }>,
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showImportForm, setShowImportForm] = useState(false);
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState<any>(null);
  const [importError, setImportError] = useState('');

  function loadProducts() {
    api.get('/products', { params: { search, category: categoryFilter, pageSize: 100 } }).then((res) => setProducts(res.data.products));
  }

  function loadCategories() {
    api.get('/categories').then((res) => setCategories(res.data));
  }

  function loadBranches() {
    api.get('/branches').then((res) => setBranches(res.data));
  }

  function loadLowStock() {
    api.get('/products/low-stock').then((res) => setLowStock(res.data));
  }

  useEffect(() => {
    loadCategories();
    loadBranches();
    loadLowStock();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(loadProducts, 250);
    return () => clearTimeout(timeout);
  }, [search, categoryFilter]);

  function emptyStocks() {
    const stocks: Record<string, { stock: string; minStock: string }> = {};
    for (const b of branches) stocks[b.id] = { stock: '0', minStock: '5' };
    return stocks;
  }

  function openNew() {
    setForm({ ...emptyForm, stocks: emptyStocks() });
    setShowForm(true);
    setError('');
  }

  function openEdit(p: Product) {
    const stocks: Record<string, { stock: string; minStock: string }> = {};
    for (const b of branches) {
      const existing = p.stocks?.find((s) => s.branchId === b.id);
      stocks[b.id] = { stock: String(existing?.stock ?? 0), minStock: String(existing?.minStock ?? 5) };
    }
    setForm({
      id: p.id,
      code: p.code,
      name: p.name,
      brand: p.brand || '',
      categoryId: p.categoryId || '',
      costPrice: String(p.costPrice),
      salePrice: String(p.salePrice),
      imageUrl: p.imageUrl || '',
      stocks,
    });
    setShowForm(true);
    setError('');
  }

  function handleImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, imageUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const payload = {
      code: form.code,
      name: form.name,
      brand: form.brand || null,
      categoryId: form.categoryId || null,
      costPrice: parseFloat(form.costPrice) || 0,
      salePrice: parseFloat(form.salePrice) || 0,
      imageUrl: form.imageUrl || null,
      stocks: Object.entries(form.stocks).map(([branchId, s]) => ({
        branchId,
        stock: parseInt(s.stock, 10) || 0,
        minStock: parseInt(s.minStock, 10) || 0,
      })),
    };

    try {
      if (form.id) {
        await api.put(`/products/${form.id}`, payload);
      } else {
        await api.post('/products', payload);
      }
      setShowForm(false);
      loadProducts();
      loadLowStock();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al guardar el producto');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este producto?')) return;
    await api.delete(`/products/${id}`);
    loadProducts();
    loadLowStock();
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    await api.post('/categories', { name: newCategory.trim() });
    setNewCategory('');
    setShowCategoryForm(false);
    loadCategories();
  }

  async function handleImport(e: FormEvent) {
    e.preventDefault();
    setImportError('');
    setImportResult(null);

    const lines = importText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) {
      setImportError('No hay productos para importar');
      return;
    }

    try {
      const items = lines.map((line) => {
        const [code, name, brand, categoryName, costPrice, salePrice, stock, minStock] = line.split(',').map((v) => v.trim());
        return {
          code,
          name,
          brand: brand || null,
          categoryName: categoryName || null,
          costPrice: parseFloat(costPrice) || 0,
          salePrice: parseFloat(salePrice) || 0,
          stock: parseInt(stock, 10) || 0,
          minStock: minStock ? parseInt(minStock, 10) : 5,
        };
      });

      const res = await api.post('/products/bulk', items);
      setImportResult(res.data.results);
      loadProducts();
      loadLowStock();
    } catch (err: any) {
      setImportError(err.response?.data?.error || 'Error al importar productos');
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Productos</h1>
        <div className="ml-auto flex gap-2">
          <button className="btn-secondary" onClick={() => setShowCategoryForm(true)}>
            + Categoría
          </button>
          <button className="btn-secondary" onClick={() => setShowImportForm(true)}>
            ⬆️ Importar lote
          </button>
          <button className="btn-primary" onClick={openNew}>
            + Nuevo producto
          </button>
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="card border border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-900/30">
          <h2 className="mb-2 text-lg font-bold text-amber-700 dark:text-amber-400">⚠️ Productos con poco stock</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-amber-200 dark:border-amber-700">
                  <th className="p-1">Código</th>
                  <th className="p-1">Nombre</th>
                  <th className="p-1">Stock actual</th>
                  <th className="p-1">Stock mínimo</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.map((p) => (
                  <tr key={p.id} className="border-b border-amber-100 dark:border-amber-800">
                    <td className="p-1">{p.code}</td>
                    <td className="p-1">{p.name}</td>
                    <td className="p-1 font-bold text-red-600 dark:text-red-400">{p.stock}</td>
                    <td className="p-1">{p.minStock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card flex flex-wrap gap-2">
        <input
          className="input flex-1 min-w-[200px]"
          placeholder="Buscar por código, nombre o marca..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="input flex-1 min-w-[160px]" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="p-2">Foto</th>
              <th className="p-2">Código</th>
              <th className="p-2">Nombre</th>
              <th className="p-2">Marca</th>
              <th className="p-2">Categoría</th>
              <th className="p-2">Costo</th>
              <th className="p-2">Venta</th>
              <th className="p-2">Stock</th>
              <th className="p-2">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-gray-100 dark:border-gray-800">
                <td className="p-2">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} className="h-10 w-10 rounded object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded bg-gray-200 text-gray-400 dark:bg-gray-700">
                      📦
                    </div>
                  )}
                </td>
                <td className="p-2">{p.code}</td>
                <td className="p-2">{p.name}</td>
                <td className="p-2">{p.brand || '-'}</td>
                <td className="p-2">{p.category?.name || '-'}</td>
                <td className="p-2">{formatCurrency(p.costPrice)}</td>
                <td className="p-2">{formatCurrency(p.salePrice)}</td>
                <td className="p-2">
                  <span className={p.stock <= p.minStock ? 'text-red-500 font-bold' : ''}>{p.stock}</span>
                </td>
                <td className="p-2 space-x-2">
                  <button className="btn-secondary px-3 py-1" onClick={() => openEdit(p)}>
                    Editar
                  </button>
                  <button className="btn-danger px-3 py-1" onClick={() => handleDelete(p.id)}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {products.length === 0 && <p className="p-4 text-center text-gray-500">No hay productos</p>}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <h2 className="mb-4 text-xl font-bold">{form.id ? 'Editar producto' : 'Nuevo producto'}</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Código</label>
                  <input className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
                </div>
                <div>
                  <label className="label">Marca</label>
                  <input className="input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label">Nombre</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="label">Categoría</label>
                <select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                  <option value="">Sin categoría</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Precio compra</label>
                  <CurrencyInput
                    className="input"
                    value={form.costPrice}
                    onChange={(v) => setForm({ ...form, costPrice: v })}
                    placeholder="$0"
                    required
                  />
                </div>
                <div>
                  <label className="label">Precio venta</label>
                  <CurrencyInput
                    className="input"
                    value={form.salePrice}
                    onChange={(v) => setForm({ ...form, salePrice: v })}
                    placeholder="$0"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Stock por sucursal</label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {branches.map((b) => (
                    <div key={b.id} className="rounded-lg border border-gray-200 p-2 dark:border-gray-700">
                      <p className="mb-2 text-sm font-semibold">📍 {b.name}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="label">Stock</label>
                          <input
                            className="input"
                            type="number"
                            step="1"
                            min="0"
                            value={form.stocks[b.id]?.stock ?? '0'}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                stocks: {
                                  ...form.stocks,
                                  [b.id]: { ...(form.stocks[b.id] ?? { stock: '0', minStock: '5' }), stock: e.target.value },
                                },
                              })
                            }
                          />
                        </div>
                        <div>
                          <label className="label">Stock mínimo</label>
                          <input
                            className="input"
                            type="number"
                            step="1"
                            min="0"
                            value={form.stocks[b.id]?.minStock ?? '5'}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                stocks: {
                                  ...form.stocks,
                                  [b.id]: { ...(form.stocks[b.id] ?? { stock: '0', minStock: '5' }), minStock: e.target.value },
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="label">Foto</label>
                <input className="input" type="file" accept="image/*" onChange={handleImageChange} />
              </div>
              {form.imageUrl && (
                <div className="flex items-center gap-3">
                  <img src={form.imageUrl} alt="Vista previa" className="h-16 w-16 rounded object-cover" />
                  <button type="button" className="btn-secondary px-3 py-1" onClick={() => setForm({ ...form, imageUrl: '' })}>
                    Quitar foto
                  </button>
                </div>
              )}

              {error && <p className="text-sm text-red-500">{error}</p>}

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

      {showCategoryForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-sm">
            <h2 className="mb-4 text-xl font-bold">Nueva categoría</h2>
            <form onSubmit={handleAddCategory} className="space-y-3">
              <input className="input" autoFocus value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Nombre de la categoría" />
              <div className="flex gap-3">
                <button type="button" className="btn-secondary flex-1" onClick={() => setShowCategoryForm(false)}>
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

      {showImportForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="mb-2 text-xl font-bold">Importar productos en lote</h2>
            <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
              Pegá un producto por línea, separando los valores con comas, en este orden:
              <br />
              <code className="text-xs">código, nombre, marca, categoría, precio compra, precio venta, stock, stock mínimo</code>
              <br />
              Marca, categoría y stock mínimo son opcionales. Si el código ya existe, se actualiza el producto.
              <br />
              El stock cargado corresponde a la sucursal en la que estás trabajando ahora.
            </p>
            <form onSubmit={handleImport} className="space-y-3">
              <textarea
                className="input min-h-[180px] font-mono text-sm"
                placeholder={'P001, Mouse inalámbrico, Logitech, Periféricos, 5000, 9000, 10, 3\nP002, Teclado USB,, Periféricos, 8000, 14000, 5'}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />

              {importError && <p className="text-sm text-red-500">{importError}</p>}

              {importResult && (
                <div className="max-h-40 overflow-y-auto rounded border border-gray-200 p-2 text-sm dark:border-gray-700">
                  {importResult.map((r: any, i: number) => (
                    <p
                      key={i}
                      className={
                        r.status === 'error' ? 'text-red-500' : r.status === 'created' ? 'text-green-600' : 'text-blue-500'
                      }
                    >
                      {r.code}: {r.status === 'created' ? 'creado' : r.status === 'updated' ? 'actualizado' : `error - ${r.error}`}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  className="btn-secondary flex-1"
                  onClick={() => {
                    setShowImportForm(false);
                    setImportText('');
                    setImportResult(null);
                    setImportError('');
                  }}
                >
                  Cerrar
                </button>
                <button type="submit" className="btn-primary flex-1">
                  Importar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
