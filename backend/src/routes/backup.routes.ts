import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.use(requireRole('ADMIN'));

// Orden de creación según dependencias (de padres a hijos)
const TABLES = [
  'branches',
  'categories',
  'users',
  'products',
  'productStocks',
  'customers',
  'cashSessions',
  'sales',
  'saleItems',
  'cashMovements',
  'accountMovements',
] as const;

router.get(
  '/export',
  asyncHandler(async (_req, res) => {
    const data = {
      branches: await prisma.branch.findMany(),
      categories: await prisma.category.findMany(),
      users: await prisma.user.findMany(),
      products: await prisma.product.findMany(),
      productStocks: await prisma.productStock.findMany(),
      customers: await prisma.customer.findMany(),
      cashSessions: await prisma.cashSession.findMany(),
      sales: await prisma.sale.findMany(),
      saleItems: await prisma.saleItem.findMany(),
      cashMovements: await prisma.cashMovement.findMany(),
      accountMovements: await prisma.accountMovement.findMany(),
    };

    const fileName = `backup-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.json({ exportedAt: new Date().toISOString(), data });
  })
);

const backupSchema = z.object({
  exportedAt: z.string(),
  data: z.object(
    Object.fromEntries(TABLES.map((t) => [t, z.array(z.record(z.any()))])) as Record<
      (typeof TABLES)[number],
      z.ZodArray<z.ZodRecord<z.ZodString, z.ZodAny>>
    >
  ),
});

const MODEL_BY_TABLE = {
  branches: 'branch',
  categories: 'category',
  users: 'user',
  products: 'product',
  productStocks: 'productStock',
  customers: 'customer',
  cashSessions: 'cashSession',
  sales: 'sale',
  saleItems: 'saleItem',
  cashMovements: 'cashMovement',
  accountMovements: 'accountMovement',
} as const;

router.post(
  '/import',
  asyncHandler(async (req, res) => {
    const { data } = backupSchema.parse(req.body);

    await prisma.$transaction(
      async (tx) => {
        // Borrar en orden inverso de dependencias
        for (const table of [...TABLES].reverse()) {
          const model = MODEL_BY_TABLE[table];
          await (tx as any)[model].deleteMany({});
        }

        // Volver a crear en orden de dependencias
        for (const table of TABLES) {
          const rows = data[table];
          if (rows.length === 0) continue;
          const model = MODEL_BY_TABLE[table];
          await (tx as any)[model].createMany({ data: rows, skipDuplicates: true });
        }
      },
      { timeout: 120000 }
    );

    res.json({ success: true });
  })
);

export default router;
