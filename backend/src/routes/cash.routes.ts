import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { branchWhere, resolveBranchFilter } from '../utils/branchScope';

const router = Router();

router.use(authenticate);

// Obtiene la sesión de caja actualmente abierta (si existe) para la sucursal actual
router.get(
  '/current',
  asyncHandler(async (req, res) => {
    const session = await prisma.cashSession.findFirst({
      where: { status: 'OPEN', ...branchWhere(req.user!) },
      include: { openedBy: { select: { id: true, name: true } } },
      orderBy: { openedAt: 'desc' },
    });
    res.json(session);
  })
);

const openSchema = z.object({ initialAmount: z.number().nonnegative() });

router.post(
  '/open',
  asyncHandler(async (req, res) => {
    const existing = await prisma.cashSession.findFirst({ where: { status: 'OPEN', ...branchWhere(req.user!) } });
    if (existing) throw new HttpError(400, 'Ya existe una caja abierta');

    const { initialAmount } = openSchema.parse(req.body);

    const session = await prisma.cashSession.create({
      data: { initialAmount, openedById: req.user!.id, branchId: req.user!.branchId },
    });

    res.status(201).json(session);
  })
);

const movementSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.number().positive(),
  description: z.string().min(1),
});

router.post(
  '/:id/movements',
  asyncHandler(async (req, res) => {
    const session = await prisma.cashSession.findUnique({ where: { id: req.params.id } });
    if (!session) throw new HttpError(404, 'Sesión de caja no encontrada');
    if (session.status !== 'OPEN') throw new HttpError(400, 'La caja ya está cerrada');

    const data = movementSchema.parse(req.body);

    const movement = await prisma.cashMovement.create({
      data: { ...data, cashSessionId: session.id, userId: req.user!.id },
    });

    res.status(201).json(movement);
  })
);

router.get(
  '/:id/movements',
  asyncHandler(async (req, res) => {
    const movements = await prisma.cashMovement.findMany({
      where: { cashSessionId: req.params.id },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json(movements);
  })
);

// Resumen de la caja (sin cerrarla) - útil para previsualizar el cierre
router.get(
  '/:id/summary',
  asyncHandler(async (req, res) => {
    const summary = await buildSummary(req.params.id);
    res.json(summary);
  })
);

const closeSchema = z.object({
  finalAmount: z.number().nonnegative(),
  notes: z.string().optional().nullable(),
});

router.post(
  '/:id/close',
  asyncHandler(async (req, res) => {
    const session = await prisma.cashSession.findUnique({ where: { id: req.params.id } });
    if (!session) throw new HttpError(404, 'Sesión de caja no encontrada');
    if (session.status !== 'OPEN') throw new HttpError(400, 'La caja ya está cerrada');

    const { finalAmount, notes } = closeSchema.parse(req.body);
    const summary = await buildSummary(session.id);

    const expectedCash = new Prisma.Decimal(session.initialAmount)
      .plus(summary.totalsByMethod.CASH)
      .plus(summary.manualIncome)
      .minus(summary.manualExpense);

    const difference = new Prisma.Decimal(finalAmount).minus(expectedCash);

    const updated = await prisma.cashSession.update({
      where: { id: session.id },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedById: req.user!.id,
        finalAmount,
        difference,
        notes: notes || null,
      },
      include: {
        openedBy: { select: { id: true, name: true } },
        closedBy: { select: { id: true, name: true } },
      },
    });

    res.json({ session: updated, summary, expectedCash, difference });
  })
);

router.get(
  '/history',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { branchId } = req.query as Record<string, string>;
    const sessions = await prisma.cashSession.findMany({
      where: resolveBranchFilter(req.user!, branchId),
      include: { openedBy: { select: { id: true, name: true } } },
      orderBy: { openedAt: 'desc' },
      take: 100,
    });
    res.json(sessions);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const session = await prisma.cashSession.findUnique({
      where: { id: req.params.id },
      include: { openedBy: { select: { id: true, name: true } } },
    });
    if (!session) throw new HttpError(404, 'Sesión de caja no encontrada');
    res.json(session);
  })
);

async function buildSummary(cashSessionId: string) {
  const sales = await prisma.sale.findMany({
    where: { cashSessionId, status: 'COMPLETED' },
    include: { items: true },
  });

  const totalsByMethod: Record<string, Prisma.Decimal> = {
    CASH: new Prisma.Decimal(0),
    TRANSFER: new Prisma.Decimal(0),
    QR: new Prisma.Decimal(0),
    ACCOUNT: new Prisma.Decimal(0),
    CARD_BANCARIZADA: new Prisma.Decimal(0),
    CARD_PREMIER: new Prisma.Decimal(0),
    CARD_NARANJA: new Prisma.Decimal(0),
    CARD_COMUN: new Prisma.Decimal(0),
  };

  let totalSold = new Prisma.Decimal(0);
  let registeredItemsCount = 0;
  let unregisteredItemsCount = 0;

  for (const sale of sales) {
    totalSold = totalSold.plus(sale.total);

    if (sale.paymentMethod === 'CARD' && sale.cardType) {
      const key = `CARD_${sale.cardType}`;
      totalsByMethod[key] = (totalsByMethod[key] || new Prisma.Decimal(0)).plus(sale.total);
    } else {
      totalsByMethod[sale.paymentMethod] = totalsByMethod[sale.paymentMethod].plus(sale.total);
    }

    for (const item of sale.items) {
      if (item.isUnregistered) unregisteredItemsCount += item.quantity;
      else registeredItemsCount += item.quantity;
    }
  }

  const movements = await prisma.cashMovement.findMany({ where: { cashSessionId } });
  let manualIncome = new Prisma.Decimal(0);
  let manualExpense = new Prisma.Decimal(0);
  for (const m of movements) {
    if (m.type === 'INCOME') manualIncome = manualIncome.plus(m.amount);
    else manualExpense = manualExpense.plus(m.amount);
  }

  return {
    salesCount: sales.length,
    totalSold,
    totalsByMethod,
    registeredItemsCount,
    unregisteredItemsCount,
    manualIncome,
    manualExpense,
  };
}

export default router;
