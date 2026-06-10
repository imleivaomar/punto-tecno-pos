import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import { Category, Product } from '../types';

const emptyForm = {
  id: '',
  code: '',
  name: '',
  brand: '',
  categoryId: '',
  costPrice: '',
  salePrice: '',
  stock: '',
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [showCategoryForm, setShowCategoryForm] = useState(false);

  function loadProducts() {
    api.get('/products', { params: { search, category: categoryFilter, pageSize: 100 } }).then((res) => setProducts(res.data.products));
  }

  function loadCategories() {
    api.get('/categories').then((res) => setCategories(res.data));
  }

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    const timeout = setTimeout(loadProducts, 250);
    return () => clearTimeout(timeout);
  }, [search, categoryFilter]);

  function openNew() {
    setForm(emptyForm);
    setShowForm(true);
    setError('');
  }

  function openEdit(p: Product) {
    setForm({
      id: p.id,
      code: p.code,
      name: p.name,
      brand: p.brand || '',
      categoryId: p.categoryId || '',
      costPrice: String(p.costPrice),
      salePrice: String(p.salePrice),
      stock: String(p.stock),
    });
    setShowForm(true);
    setError('');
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
      stock: parseInt(form.stock, 10) || 0,
    };

    try {
      if (form.id) {
        await api.put(`/products/${form.id}`, payload);
      } else {
        await api.post('/products', payload);
      }
      setShowForm(false);
      loadProducts();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al guardar el producto');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este producto?')) return;
    await api.delete(`/products/${id}`);
    loadProducts();
  }

  async function handleAddCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    await api.post('/categories', { name: newCategory.trim() });
    setNewCategory('');
    setShowCategoryForm(false);
    loadCategories();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Productos</h1>
        <div className="ml-auto flex gap-2">
          <button className="btn-secondary" onClick={() => setShowCategoryForm(true)}>
            + Categoría
          </button>
          <button className="btn-primary" onClick={openNew}>
            + Nuevo producto
          </button>
        </div>
      </div>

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
                <td className="p-2">{p.code}</td>
                <td className="p-2">{p.name}</td>
                <td className="p-2">{p.brand || '-'}</td>
                <td className="p-2">{p.category?.name || '-'}</td>
                <td className="p-2">${Number(p.costPrice).toFixed(2)}</td>
                <td className="p-2">${Number(p.salePrice).toFixed(2)}</td>
                <td className="p-2">
                  <span className={p.stock <= 0 ? 'text-red-500 font-bold' : ''}>{p.stock}</span>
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
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label">Precio compra</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Precio venta</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.salePrice}
                    onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Stock</label>
                  <input
                    className="input"
                    type="number"
                    step="1"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    required
                  />
                </div>
              </div>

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
    </div>
  );
}
