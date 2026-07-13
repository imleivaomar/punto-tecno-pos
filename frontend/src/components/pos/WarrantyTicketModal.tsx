interface Props {
  saleId: string;
  date: string;
  expiresAt?: string | null;
  customerName?: string | null;
  items: { key: string; description: string; quantity: number }[];
  onClose: () => void;
}

export default function WarrantyTicketModal({ saleId, date, expiresAt, customerName, items, onClose }: Props) {
  const issueDate = new Date(date);
  const expiryDate = expiresAt ? new Date(expiresAt) : new Date(issueDate);
  if (!expiresAt) expiryDate.setDate(expiryDate.getDate() + 7);

  function handlePrint() {
    window.print();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-transparent">
      <div className="card w-full max-w-md print:shadow-none">
        <div id="warranty-ticket" className="space-y-2">
          <h2 className="text-center text-xl font-bold">Ticket de garantía</h2>
          <p className="text-center text-sm text-gray-500">Punto Tecno</p>
          <hr className="border-gray-300 dark:border-gray-600" />
          <p>
            <span className="font-semibold">Venta:</span> #{saleId.substring(0, 8)}
          </p>
          {customerName && (
            <p>
              <span className="font-semibold">Cliente:</span> {customerName}
            </p>
          )}
          <p>
            <span className="font-semibold">Fecha de compra:</span> {issueDate.toLocaleDateString('es-AR')}
          </p>
          <p>
            <span className="font-semibold">Garantía válida hasta:</span> {expiryDate.toLocaleDateString('es-AR')} (7 días)
          </p>
          <hr className="border-gray-300 dark:border-gray-600" />
          <div className="space-y-1">
            {items.map((item) => (
              <div key={item.key} className="flex justify-between text-sm">
                <span>
                  {item.quantity} x {item.description}
                </span>
              </div>
            ))}
          </div>
          <hr className="border-gray-300 dark:border-gray-600" />
          <p className="text-xs text-gray-500">
            Esta garantía cubre fallas de fábrica durante 7 días desde la fecha de compra. No cubre daños por mal uso, golpes,
            humedad o intervención de terceros. Presentar este ticket junto con el producto.
          </p>
        </div>

        <div className="mt-4 flex gap-3 print:hidden">
          <button className="btn-secondary flex-1" onClick={onClose}>
            Cerrar
          </button>
          <button className="btn-primary flex-1" onClick={handlePrint}>
            🖨 Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}
