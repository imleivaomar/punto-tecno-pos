interface Props {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  autoFocus?: boolean;
  required?: boolean;
}

// Formatea un número con punto como separador de miles y coma como decimal (es-AR)
function formatNumber(value: string): string {
  if (!value) return '';
  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [intPart, decPart] = unsigned.split('.');
  const formattedInt = (intPart || '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = negative ? '-' : '';
  if (decPart !== undefined) return `${sign}${formattedInt},${decPart}`;
  return `${sign}${formattedInt}`;
}

// Convierte el valor formateado a un string numérico estándar (con punto decimal)
function parseInput(formatted: string): string {
  let cleaned = formatted.replace(/[^0-9.,-]/g, '');
  const negative = cleaned.startsWith('-');
  cleaned = cleaned.replace(/-/g, '');

  const lastComma = cleaned.lastIndexOf(',');
  let result: string;
  if (lastComma === -1) {
    result = cleaned.replace(/\./g, '');
  } else {
    const intPart = cleaned.slice(0, lastComma).replace(/\./g, '').replace(/,/g, '');
    const decPart = cleaned.slice(lastComma + 1).replace(/[.,]/g, '');
    result = `${intPart}.${decPart}`;
  }

  return (negative ? '-' : '') + result;
}

export default function CurrencyInput({ value, onChange, className, placeholder, autoFocus, required }: Props) {
  return (
    <input
      className={className}
      inputMode="decimal"
      value={formatNumber(value)}
      onChange={(e) => onChange(parseInput(e.target.value))}
      placeholder={placeholder}
      autoFocus={autoFocus}
      required={required}
    />
  );
}
