import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { getCardSurchargePercent } from '../utils/cardSurcharge';
import { branchWhere } from '../utils/branchScope';

const router = Router();

router.use(authenticate);

const itemSchema = z.object({
  productId: z.string().optional().nullable(),
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPrice: z.number().nonnegative(),
  isUnregistered: z.boolean().default(false),
});

const saleSchema = z.object({
  customerId: z.string().optional().nullable(),
  items: z.array(itemSchema).min(1),
  discount: z.number().nonnegative().default(0),
  observations: z.string().optional().nullable(),
  paymentMethod: z.enum(['CASH', 'TRANSFER', 'QR', 'ACCOUNT', 'CARD']),
  cardType: z.enum(['BANCARIZADA', 'PREMIER', 'NARANJA', 'COMUN']).optional().nullable(),
  installments: z.number().int().positive().optional().nullable(),
  amountReceived: z.number().nonnegative().optional().nullable(),
  cashSessionId: z.string().optional().nullable(),
});

// GET /api/sales?dateFrom=&dateTo=&customerId=&paymentMethod=&userId=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { dateFrom, dateTo, customerId, paymentMethod, userId, page = '1', pageSize = '50' } = req.query as Record<
      string,
      string
    >;

    const where: any = { ...branchWhere(req.user!) };

    // Cajeros solo ven las ventas del día actual y propias
    if (req.user!.role === 'CASHIER') {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      where.date = { gte: startOfDay };
      where.userId = req.user!.id;
    } else {
      if (dateFrom || dateTo) {
        where.date = {};
        if (dateFrom) where.date.gte = new Date(dateFrom);
        if (dateTo) where.date.lte = new Date(dateTo);
      }
      if (userId) where.userId = userId;
    }

    if (customerId) where.customerId = customerId;
    if (paymentMethod) where.paymentMethod = paymentMethod;

    const take = Math.min(parseInt(pageSize, 10) || 50, 200);
    const skip = (Math.max(parseInt(page, 10) || 1, 1) - 1) * take;

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          user: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          items: true,
        },
        orderBy: { date: 'desc' },
        take,
        skip,
      }),
      prisma.sale.count({ where }),
    ]);

    res.json({ sales, total, page: Number(page), pageSize: take });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const sale = await prisma.sale.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true } },
        customer: true,
        items: { include: { product: true } },
      },
    });
    if (!sale) throw new HttpError(404, 'Venta no encontrada');

    if (req.user!.role === 'CASHIER' && sale.userId !== req.user!.id) {
      throw new HttpError(403, 'No tiene permisos para ver esta venta');
    }

    res.json(sale);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = saleSchema.parse(req.body);

    if (data.paymentMethod === 'ACCOUNT' && !data.customerId) {
      throw new HttpError(400, 'Debe seleccionar un cliente para venta a cuenta corriente');
    }

    if (data.paymentMethod === 'CARD' && (!data.cardType || !data.installments)) {
      throw new HttpError(400, 'Debe indicar tipo de tarjeta y cantidad de cuotas');
    }

    // Calcular subtotal
    let subtotal = new Prisma.Decimal(0);
    for (const item of data.items) {
      subtotal = subtotal.plus(new Prisma.Decimal(item.unitPrice).times(item.quantity));
    }

    const discount = new Prisma.Decimal(data.discount || 0);
    let totalBeforeSurcharge = subtotal.minus(discount);
    if (totalBeforeSurcharge.isNegative()) totalBeforeSurcharge = new Prisma.Decimal(0);

    // Recargo por tarjeta
    let surcharge = new Prisma.Decimal(0);
    if (data.paymentMethod === 'CARD') {
      const percent = getCardSurchargePercent(data.cardType as any, data.installments as number);
      surcharge = totalBeforeSurcharge.times(percent).dividedBy(100);
    }

    const total = totalBeforeSurcharge.plus(surcharge);

    let changeGiven: Prisma.Decimal | null = null;
    if (data.paymentMethod === 'CASH') {
      if (data.amountReceived == null) throw new HttpError(400, 'Debe indicar el monto recibido');
      const received = new Prisma.Decimal(data.amountReceived);
      if (received.lessThan(total)) throw new HttpError(400, 'El monto recibido es menor al total');
      changeGiven = received.minus(total);
    }

    // Validar stock de productos registrados (en la sucursal actual)
    const branchId = req.user!.branchId;
    const productIds = data.items.filter((i) => !i.isUnregistered && i.productId).map((i) => i.productId as string);
    const products = productIds.length
      ? await prisma.product.findMany({ where: { id: { in: productIds } }, include: { stocks: { where: { branchId } } } })
      : [];
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of data.items) {
      if (!item.isUnregistered && item.productId) {
        const product = productMap.get(item.productId);
        if (!product) throw new HttpError(404, `Producto no encontrado: ${item.description}`);
        const stock = product.stocks[0]?.stock ?? 0;
        if (stock < item.quantity) {
          throw new HttpError(400, `Stock insuficiente para "${product.name}" (disponible: ${stock})`);
        }
      }
    }

    const sale = await prisma.$transaction(async (tx) => {
      const created = await tx.sale.create({
        data: {
          userId: req.user!.id,
          customerId: data.customerId || null,
          subtotal,
          discount,
          surcharge,
          total,
          observations: data.observations || null,
          paymentMethod: data.paymentMethod,
          cardType: data.cardType || null,
          installments: data.installments || null,
          amountReceived: data.amountReceived ?? null,
          changeGiven,
          cashSessionId: data.cashSessionId || null,
          branchId,
          items: {
            create: data.items.map((item) => ({
              productId: item.isUnregistered ? null : item.productId || null,
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: new Prisma.Decimal(item.unitPrice).times(item.quantity),
              isUnregistered: item.isUnregistered,
            })),
          },
        },
        include: { items: true },
      });

      // Descontar stock de la sucursal actual
      for (const item of data.items) {
        if (!item.isUnregistered && item.productId) {
          await tx.productStock.update({
            where: { productId_branchId: { productId: item.productId, branchId } },
            data: { stock: { decrement: item.quantity } },
          });
        }
      }

      // Cuenta corriente
      if (data.paymentMethod === 'ACCOUNT' && data.customerId) {
        const customer = await tx.customer.findUnique({ where: { id: data.customerId } });
        if (!customer) throw new HttpError(404, 'Cliente no encontrado');
        const newBalance = new Prisma.Decimal(customer.balance).plus(total);

        await tx.customer.update({ where: { id: customer.id }, data: { balance: newBalance } });
        await tx.accountMovement.create({
          data: {
            customerId: customer.id,
            saleId: created.id,
            type: 'CHARGE',
            amount: total,
            balanceAfter: newBalance,
            description: `Venta #${created.id.substring(0, 8)}`,
          },
        });
      }

      return created;
    });

    res.status(201).json(sale);
  })
);

// Cancelar venta: repone stock y revierte cuenta corriente
router.post(
  '/:id/cancel',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const sale = await prisma.sale.findUnique({ where: { id: req.params.id }, include: { items: true } });
    if (!sale) throw new HttpError(404, 'Venta no encontrada');
    if (sale.status === 'CANCELLED') throw new HttpError(400, 'La venta ya está cancelada');

    const branchId = sale.branchId || req.user!.branchId;

    await prisma.$transaction(async (tx) => {
      await tx.sale.update({ where: { id: sale.id }, data: { status: 'CANCELLED' } });

      for (const item of sale.items) {
        if (!item.isUnregistered && item.productId) {
          await tx.productStock.upsert({
            where: { productId_branchId: { productId: item.productId, branchId } },
            update: { stock: { increment: item.quantity } },
            create: { productId: item.productId, branchId, stock: item.quantity, minStock: 5 },
          });
        }
      }

      if (sale.paymentMethod === 'ACCOUNT' && sale.customerId) {
        const customer = await tx.customer.findUnique({ where: { id: sale.customerId } });
        if (customer) {
          const newBalance = new Prisma.Decimal(customer.balance).minus(sale.total);
          await tx.customer.update({ where: { id: customer.id }, data: { balance: newBalance } });
          await tx.accountMovement.create({
            data: {
              customerId: customer.id,
              saleId: sale.id,
              type: 'ADJUSTMENT',
              amount: sale.total.negated(),
              balanceAfter: newBalance,
              description: `Cancelación de venta #${sale.id.substring(0, 8)}`,
            },
          });
        }
      }
    });

    res.json({ success: true });
  })
);

// Elimina todas las ventas de un día (y sus items) para la sucursal actual
router.delete(
  '/by-date',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { date } = req.query as Record<string, string>;
    if (!date) throw new HttpError(400, 'Debe indicar la fecha (YYYY-MM-DD)');

    const start = new Date(date);
    if (isNaN(start.getTime())) throw new HttpError(400, 'Fecha inválida');
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const result = await prisma.sale.deleteMany({
      where: {
        ...branchWhere(req.user!),
        date: { gte: start, lt: end },
      },
    });

    res.json({ deleted: result.count });
  })
);

export default router;
