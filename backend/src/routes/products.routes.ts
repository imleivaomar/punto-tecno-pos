import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// Agrega stock/minStock de la sucursal actual a un producto, junto con el detalle por sucursal
function withBranchStock<T extends { stocks: { branchId: string; branchName?: string; stock: number; minStock: number }[] }>(
  product: T,
  branchId: string
) {
  const current = product.stocks.find((s) => s.branchId === branchId);
  return {
    ...product,
    stock: current?.stock ?? 0,
    minStock: current?.minStock ?? 5,
  };
}

const stocksInclude = { stocks: { include: { branch: true } } } as const;

// GET /api/products?search=&category=&page=&pageSize=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, category, page = '1', pageSize = '50' } = req.query as Record<string, string>;

    const where: any = { active: true };

    if (search) {
      where.OR = [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (category) {
      where.categoryId = category;
    }

    const take = Math.min(parseInt(pageSize, 10) || 50, 200);
    const skip = (Math.max(parseInt(page, 10) || 1, 1) - 1) * take;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { category: true, ...stocksInclude },
        orderBy: { name: 'asc' },
        take,
        skip,
      }),
      prisma.product.count({ where }),
    ]);

    const branchId = req.user!.branchId;
    res.json({ products: products.map((p) => withBranchStock(p, branchId)), total, page: Number(page), pageSize: take });
  })
);

// Productos con stock igual o por debajo del mínimo configurado, para la sucursal actual
router.get(
  '/low-stock',
  asyncHandler(async (req, res) => {
    const branchId = req.user!.branchId;
    const products = await prisma.product.findMany({
      where: { active: true },
      include: { category: true, ...stocksInclude },
      orderBy: { name: 'asc' },
    });
    const withStock = products.map((p) => withBranchStock(p, branchId));
    const lowStock = withStock.filter((p) => p.stock <= p.minStock);
    lowStock.sort((a, b) => a.stock - b.stock);
    res.json(lowStock);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { category: true, ...stocksInclude },
    });
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(withBranchStock(product, req.user!.branchId));
  })
);

const stockSchema = z.object({
  branchId: z.string(),
  stock: z.number().int().nonnegative().default(0),
  minStock: z.number().int().nonnegative().default(5),
});

const productSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  brand: z.string().optional().nullable(),
  costPrice: z.number().nonnegative(),
  salePrice: z.number().nonnegative(),
  imageUrl: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  stocks: z.array(stockSchema).optional(),
});

// Crea las filas de stock por sucursal para un producto recién creado
async function createStocksForProduct(productId: string, stocks?: z.infer<typeof stockSchema>[]) {
  const branches = await prisma.branch.findMany();
  const stockMap = new Map((stocks || []).map((s) => [s.branchId, s]));

  await prisma.productStock.createMany({
    data: branches.map((b) => {
      const s = stockMap.get(b.id);
      return {
        productId,
        branchId: b.id,
        stock: s?.stock ?? 0,
        minStock: s?.minStock ?? 5,
      };
    }),
  });
}

const addStockSchema = z.object({
  amount: z.number().int(),
});

// Suma (o resta) stock de un producto en la sucursal del usuario actual
router.post(
  '/:id/stock',
  requireRole('ADMIN', 'REPOSITOR'),
  asyncHandler(async (req, res) => {
    const { amount } = addStockSchema.parse(req.body);
    const branchId = req.user!.branchId;

    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });

    await prisma.productStock.upsert({
      where: { productId_branchId: { productId: req.params.id, branchId } },
      update: { stock: { increment: amount } },
      create: { productId: req.params.id, branchId, stock: Math.max(amount, 0), minStock: 5 },
    });

    const full = await prisma.product.findUnique({ where: { id: req.params.id }, include: { category: true, ...stocksInclude } });
    res.json(withBranchStock(full!, branchId));
  })
);

router.post(
  '/',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { stocks, ...data } = productSchema.parse(req.body);
    const product = await prisma.product.create({ data });
    await createStocksForProduct(product.id, stocks);
    const full = await prisma.product.findUnique({ where: { id: product.id }, include: { category: true, ...stocksInclude } });
    res.status(201).json(withBranchStock(full!, req.user!.branchId));
  })
);

// Importación masiva: crea o actualiza productos por código (stock para la sucursal del usuario actual)
const bulkProductSchema = z.array(
  productSchema
    .omit({ stocks: true })
    .extend({ categoryName: z.string().optional().nullable(), stock: z.number().int().nonnegative().optional(), minStock: z.number().int().nonnegative().optional() })
);

router.post(
  '/bulk',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const items = bulkProductSchema.parse(req.body);
    const branchId = req.user!.branchId;

    const results: { code: string; status: 'created' | 'updated' | 'error'; error?: string }[] = [];

    for (const item of items) {
      try {
        const { categoryName, stock, minStock, ...data } = item;
        let categoryId = data.categoryId ?? undefined;

        if (categoryName) {
          const category = await prisma.category.upsert({
            where: { name: categoryName },
            create: { name: categoryName },
            update: {},
          });
          categoryId = category.id;
        }

        const existing = await prisma.product.findUnique({ where: { code: data.code } });
        let productId: string;

        if (existing) {
          await prisma.product.update({ where: { code: data.code }, data: { ...data, categoryId } });
          productId = existing.id;
          results.push({ code: data.code, status: 'updated' });
        } else {
          const created = await prisma.product.create({ data: { ...data, categoryId } as any });
          productId = created.id;
          await createStocksForProduct(productId);
          results.push({ code: data.code, status: 'created' });
        }

        if (stock !== undefined || minStock !== undefined) {
          await prisma.productStock.upsert({
            where: { productId_branchId: { productId, branchId } },
            update: {
              ...(stock !== undefined ? { stock } : {}),
              ...(minStock !== undefined ? { minStock } : {}),
            },
            create: { productId, branchId, stock: stock ?? 0, minStock: minStock ?? 5 },
          });
        }
      } catch (err: any) {
        results.push({ code: item.code, status: 'error', error: err.message });
      }
    }

    res.status(201).json({ results });
  })
);

router.put(
  '/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { stocks, ...data } = productSchema.partial().parse(req.body);

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data,
    });

    if (stocks) {
      for (const s of stocks) {
        await prisma.productStock.upsert({
          where: { productId_branchId: { productId: product.id, branchId: s.branchId } },
          update: { stock: s.stock, minStock: s.minStock },
          create: { productId: product.id, branchId: s.branchId, stock: s.stock, minStock: s.minStock },
        });
      }
    }

    const full = await prisma.product.findUnique({ where: { id: product.id }, include: { category: true, ...stocksInclude } });
    res.json(withBranchStock(full!, req.user!.branchId));
  })
);

router.delete(
  '/:id',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    // Baja lógica: mantiene trazabilidad en ventas anteriores
    await prisma.product.update({ where: { id: req.params.id }, data: { active: false } });
    res.status(204).send();
  })
);

export default router;
