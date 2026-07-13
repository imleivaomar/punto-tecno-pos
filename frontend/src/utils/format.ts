export function formatCurrency(value: number | string | null | undefined): string {
  const n = Number(value) || 0;
  return `$ ${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
