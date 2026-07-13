import { Role } from '../types';

const LABELS: Record<Role, string> = {
  ADMIN: 'Administrador',
  CASHIER: 'Cajero',
  VENDEDOR: 'Vendedor',
  REPOSITOR: 'Repositor',
};

export function roleLabel(role: Role): string {
  return LABELS[role] || role;
}
