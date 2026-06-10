import { FormEvent, useState } from 'react';

interface Props {
  onClose: () => void;
  onAdd: (data: { description: string; quantity: number; unitPrice: number }) => void;
}

export default function UnregisteredItemModal({ onClose, onAdd }: Props) {
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const qty = parseFloat(quantity);
    const price = parseFloat(unitPrice);
    if (!description.trim() || !qty || qty <= 0 || isNaN(price) || price < 0) return;
    onAdd({ description: description.trim(), quantity: qty, unitPrice: price });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="card w-full max-w-md">
        <h2 className="mb-4 text-xl font-bold">Producto sin registrar</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">Título / Descripción</label>
            <input
              className="input"
              autoFocus
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej: Reparación pantalla"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Cantidad</label>
              <input
                className="input"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Precio unitario</label>
              <input
                className="input"
                type="number"
                min="0"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="$0.00"
              />
            </div>
          </div>

          <div className="flex gap-3">
            <button type="button" className="btn-secondary flex-1" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary flex-1">
              Agregar al ticket
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
