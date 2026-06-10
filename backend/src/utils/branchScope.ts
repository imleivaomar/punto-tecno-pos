import { AuthUser } from '../middleware/auth';

// Las ventas y cajas creadas antes de la separación por sucursal no tienen branchId.
// Para no perder ese historial, se las considera parte de la sucursal "Central".
export function branchWhere(user: AuthUser): Record<string, unknown> {
  if (user.branchName === 'Central') {
    return { OR: [{ branchId: user.branchId }, { branchId: null }] };
  }
  return { branchId: user.branchId };
}
