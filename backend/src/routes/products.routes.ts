import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

router.use(authenticate);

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
        include: { category: true },
        orderBy: { name: 'asc' },
        take,
        skip,
      }),
      prisma.product.count({ where }),
    ]);

    res.json({ products, total, page: Number(page), pageSize: take });
  })
);

// Productos con stock igual o por debajo del mínimo configurado
router.get(
  '/low-stock',
  asyncHandler(async (_req, res) => {
    const products = await prisma.product.findMany({
      where: { active: true },
      include: { category: true },
      orderBy: { stock: 'asc' },
    });
    const lowStock = products.filter((p) => p.stock <= p.minStock);
    res.json(lowStock);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { category: true },
    });
    if (!product) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(product);
  })
);

const productSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  brand: z.string().optional().nullable(),
  costPrice: z.number().nonnegative(),
  salePrice: z.number().nonnegative(),
  stock: z.number().int().default(0),
  minStock: z.number().int().nonnegative().default(5),
  imageUrl: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
});

router.post(
  '/',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const data = productSchema.parse(req.body);
    const product = await prisma.product.create({ data, include: { category: true } });
    res.status(201).json(product);
  })
);

// Importación masiva: crea o actualiza productos por código
const bulkProductSchema = z.array(productSchema.partial({ minStock: true }).extend({ categoryName: z.string().optional().nullable() }));

router.post(
  '/bulk',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const items = bulkProductSchema.parse(req.body);

    const results: { code: string; status: 'created' | 'updated' | 'error'; error?: string }[] = [];

    for (const item of items) {
      try {
        const { categoryName, ...data } = item;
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
        if (existing) {
          await prisma.product.update({ where: { code: data.code }, data: { ...data, categoryId } });
          results.push({ code: data.code, status: 'updated' });
        } else {
          await prisma.product.create({ data: { ...data, categoryId } as any });
          results.push({ code: data.code, status: 'created' });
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
    const data = productSchema.partial().parse(req.body);
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data,
      include: { category: true },
    });
    res.json(product);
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
