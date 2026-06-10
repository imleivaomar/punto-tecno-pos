import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';

const router = Router();

router.use(authenticate);

// GET /api/customers?search=&withDebt=true
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, withDebt } = req.query as Record<string, string>;
    const where: any = { active: true };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (withDebt === 'true') {
      where.balance = { gt: 0 };
    }

    const customers = await prisma.customer.findMany({ where, orderBy: { name: 'asc' } });
    res.json(customers);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.findUnique({
      where: { id: req.params.id },
      include: {
        accountMovements: { orderBy: { createdAt: 'desc' }, take: 100 },
      },
    });
    if (!customer) return res.status(404).json({ error: 'Cliente no encontrado' });
    res.json(customer);
  })
);

const customerSchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = customerSchema.parse(req.body);
    const customer = await prisma.customer.create({ data });
    res.status(201).json(customer);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = customerSchema.partial().parse(req.body);
    const customer = await prisma.customer.update({ where: { id: req.params.id }, data });
    res.json(customer);
  })
);

router.delete(
  '/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    await prisma.customer.update({ where: { id: req.params.id }, data: { active: false } });
    res.status(204).send();
  })
);

// Registrar un pago / abono a la cuenta corriente del cliente
const paymentSchema = z.object({
  amount: z.number().positive(),
  description: z.string().optional(),
});

router.post(
  '/:id/payments',
  asyncHandler(async (req, res) => {
    const { amount, description } = paymentSchema.parse(req.body);

    const customer = await prisma.customer.findUnique({ where: { id: req.params.id } });
    if (!customer) throw new HttpError(404, 'Cliente no encontrado');

    const newBalance = new Prisma.Decimal(customer.balance).minus(amount);

    const [, movement] = await prisma.$transaction([
      prisma.customer.update({ where: { id: customer.id }, data: { balance: newBalance } }),
      prisma.accountMovement.create({
        data: {
          customerId: customer.id,
          type: 'PAYMENT',
          amount,
          balanceAfter: newBalance,
          description: description || 'Pago / abono a cuenta corriente',
        },
      }),
    ]);

    res.status(201).json(movement);
  })
);

export default router;
