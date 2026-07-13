import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, username: true, roles: true, active: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
    res.json(users);
  })
);

const ROLE_ENUM = z.enum(['ADMIN', 'CASHIER', 'VENDEDOR', 'REPOSITOR']);

const createUserSchema = z.object({
  name: z.string().min(1),
  username: z.string().min(3),
  password: z.string().min(4),
  roles: z.array(ROLE_ENUM).min(1).default(['CASHIER']),
});

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = createUserSchema.parse(req.body);
    const hashed = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: { ...data, password: hashed },
      select: { id: true, name: true, username: true, roles: true, active: true, createdAt: true },
    });
    res.status(201).json(user);
  })
);

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  username: z.string().min(3).optional(),
  password: z.string().min(4).optional(),
  roles: z.array(ROLE_ENUM).min(1).optional(),
  active: z.boolean().optional(),
});

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = updateUserSchema.parse(req.body);
    const { password, ...rest } = data;
    const updateData: any = { ...rest };
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: updateData,
      select: { id: true, name: true, username: true, roles: true, active: true, createdAt: true },
    });
    res.json(user);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    // Baja lógica para preservar trazabilidad de ventas
    await prisma.user.update({ where: { id: req.params.id }, data: { active: false } });
    res.status(204).send();
  })
);

export default router;
