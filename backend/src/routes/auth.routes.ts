import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';

const router = Router();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
  branchId: z.string().min(1),
  role: z.enum(['ADMIN', 'CASHIER', 'VENDEDOR', 'REPOSITOR']).optional(),
});

// Lista pública de sucursales para la pantalla de selección de sucursal en el login.
router.get(
  '/branches',
  asyncHandler(async (_req, res) => {
    const branches = await prisma.branch.findMany({ orderBy: { name: 'asc' } });
    res.json(branches);
  })
);

// Lista pública de usuarios activos para la pantalla de selección de usuario en el login.
router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      where: { active: true },
      select: { id: true, username: true, name: true, roles: true },
      orderBy: { name: 'asc' },
    });
    res.json(users);
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { username, password, branchId, role } = loginSchema.parse(req.body);

    const branch = await prisma.branch.findUnique({ where: { id: branchId } });
    if (!branch) {
      throw new HttpError(400, 'Sucursal no válida');
    }

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !user.active) {
      throw new HttpError(401, 'Usuario o contraseña incorrectos');
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      throw new HttpError(401, 'Usuario o contraseña incorrectos');
    }

    if (user.roles.length === 0) {
      throw new HttpError(403, 'El usuario no tiene roles asignados');
    }

    let activeRole = role;
    if (!activeRole) {
      if (user.roles.length > 1) {
        throw new HttpError(400, 'Debe seleccionar un rol para iniciar sesión');
      }
      activeRole = user.roles[0];
    }
    if (!user.roles.includes(activeRole)) {
      throw new HttpError(403, 'El usuario no tiene asignado ese rol');
    }

    const payload = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: activeRole,
      roles: user.roles,
      branchId: branch.id,
      branchName: branch.name,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET as string, {
      expiresIn: process.env.JWT_EXPIRES_IN || '12h',
    } as jwt.SignOptions);

    res.json({ token, user: payload });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

export default router;
