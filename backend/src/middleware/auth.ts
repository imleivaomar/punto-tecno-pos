import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export type RoleName = 'ADMIN' | 'CASHIER' | 'VENDEDOR' | 'REPOSITOR';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: RoleName; // rol activo de la sesión
  roles: RoleName[]; // todos los roles asignados al usuario
  branchId: string;
  branchName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No autorizado: falta token' });
  }

  const token = header.substring('Bearer '.length);

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as AuthUser;
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

export function requireRole(...roles: Array<RoleName>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'No autorizado' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tiene permisos para esta acción' });
    }
    next();
  };
}
