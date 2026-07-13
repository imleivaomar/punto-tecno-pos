import { AuthUser } from '../middleware/auth';

// Las ventas y cajas creadas antes de la separación por sucursal no tienen branchId.
// Para no perder ese historial, se las considera parte de la sucursal "Central".
export function branchWhere(user: AuthUser): Record<string, unknown> {
  if (user.branchName === 'Central') {
    return { OR: [{ branchId: user.branchId }, { branchId: null }] };
  }
  return { branchId: user.branchId };
}

// Permite a un admin consultar una sucursal específica (incluida "sin sucursal")
// pasando ?branchId=<id> o ?branchId=null. Sin ese parámetro, se usa el alcance habitual.
export function resolveBranchFilter(user: AuthUser, queryBranchId?: string): Record<string, unknown> {
  if (user.role === 'ADMIN' && queryBranchId) {
    return { branchId: queryBranchId === 'null' ? null : queryBranchId };
  }
  return branchWhere(user);
}
