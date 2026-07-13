import { Router } from 'express';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { prisma } from '../prisma';
import { asyncHandler } from '../utils/asyncHandler';
import { authenticate, AuthUser, requireRole } from '../middleware/auth';
import { resolveBranchFilter } from '../utils/branchScope';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

function parseDateRange(query: Record<string, string>, user: AuthUser) {
  const where: any = { status: 'COMPLETED', ...resolveBranchFilter(user, query.branchId) };
  if (query.dateFrom || query.dateTo) {
    where.date = {};
    if (query.dateFrom) where.date.gte = new Date(query.dateFrom);
    if (query.dateTo) where.date.lte = new Date(query.dateTo);
  }
  return where;
}

// Ventas agrupadas por día
router.get(
  '/sales-by-day',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({ where, select: { date: true, total: true } });

    const grouped = new Map<string, Prisma.Decimal>();
    for (const sale of sales) {
      const key = sale.date.toISOString().substring(0, 10);
      grouped.set(key, (grouped.get(key) || new Prisma.Decimal(0)).plus(sale.total));
    }

    const result = Array.from(grouped.entries())
      .map(([date, total]) => ({ date, total }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json(result);
  })
);

// Ventas agrupadas por mes
router.get(
  '/sales-by-month',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({ where, select: { date: true, total: true } });

    const grouped = new Map<string, Prisma.Decimal>();
    for (const sale of sales) {
      const key = sale.date.toISOString().substring(0, 7);
      grouped.set(key, (grouped.get(key) || new Prisma.Decimal(0)).plus(sale.total));
    }

    const result = Array.from(grouped.entries())
      .map(([month, total]) => ({ month, total }))
      .sort((a, b) => a.month.localeCompare(b.month));

    res.json(result);
  })
);

// Productos más vendidos
router.get(
  '/top-products',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({ where, include: { items: true } });

    const grouped = new Map<string, { description: string; quantity: number; total: Prisma.Decimal; isUnregistered: boolean }>();
    for (const sale of sales) {
      for (const item of sale.items) {
        const key = item.productId || `unregistered:${item.description}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.quantity += item.quantity;
          existing.total = existing.total.plus(item.subtotal);
        } else {
          grouped.set(key, {
            description: item.description,
            quantity: item.quantity,
            total: new Prisma.Decimal(item.subtotal),
            isUnregistered: item.isUnregistered,
          });
        }
      }
    }

    const result = Array.from(grouped.values()).sort((a, b) => b.quantity - a.quantity);
    res.json(result.slice(0, 50));
  })
);

// Métodos de pago más utilizados
router.get(
  '/payment-methods',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({ where, select: { paymentMethod: true, cardType: true, total: true } });

    const grouped = new Map<string, { count: number; total: Prisma.Decimal }>();
    for (const sale of sales) {
      const key = sale.paymentMethod === 'CARD' ? `CARD_${sale.cardType}` : sale.paymentMethod;
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
        existing.total = existing.total.plus(sale.total);
      } else {
        grouped.set(key, { count: 1, total: new Prisma.Decimal(sale.total) });
      }
    }

    const result = Array.from(grouped.entries()).map(([method, data]) => ({ method, ...data }));
    res.json(result.sort((a, b) => b.count - a.count));
  })
);

// Clientes con deuda
router.get(
  '/customers-debt',
  asyncHandler(async (_req, res) => {
    const customers = await prisma.customer.findMany({
      where: { balance: { gt: 0 }, active: true },
      orderBy: { balance: 'desc' },
    });
    res.json(customers);
  })
);

// Ganancia estimada (precio de venta - precio de costo) sobre productos registrados
router.get(
  '/profit',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({ where, include: { items: { include: { product: true } } } });

    let revenue = new Prisma.Decimal(0);
    let cost = new Prisma.Decimal(0);

    for (const sale of sales) {
      revenue = revenue.plus(sale.total);
      for (const item of sale.items) {
        if (item.product) {
          cost = cost.plus(new Prisma.Decimal(item.product.costPrice).times(item.quantity));
        }
      }
    }

    res.json({ revenue, cost, profit: revenue.minus(cost) });
  })
);

// Export Excel del listado de ventas
router.get(
  '/export/sales.xlsx',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({
      where,
      include: { user: true, customer: true, items: true },
      orderBy: { date: 'desc' },
    });

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Ventas');

    sheet.columns = [
      { header: 'Fecha', key: 'date', width: 20 },
      { header: 'Vendedor', key: 'user', width: 20 },
      { header: 'Cliente', key: 'customer', width: 20 },
      { header: 'Método de pago', key: 'paymentMethod', width: 18 },
      { header: 'Subtotal', key: 'subtotal', width: 14 },
      { header: 'Descuento', key: 'discount', width: 14 },
      { header: 'Recargo', key: 'surcharge', width: 14 },
      { header: 'Total', key: 'total', width: 14 },
      { header: 'Estado', key: 'status', width: 12 },
    ];

    for (const sale of sales) {
      sheet.addRow({
        date: sale.date.toLocaleString('es-AR'),
        user: sale.user?.name,
        customer: sale.customer?.name || '-',
        paymentMethod: sale.cardType ? `${sale.paymentMethod} (${sale.cardType})` : sale.paymentMethod,
        subtotal: Number(sale.subtotal),
        discount: Number(sale.discount),
        surcharge: Number(sale.surcharge),
        total: Number(sale.total),
        status: sale.status,
      });
    }

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="ventas.xlsx"');

    await workbook.xlsx.write(res);
    res.end();
  })
);

// Export PDF del listado de ventas
router.get(
  '/export/sales.pdf',
  asyncHandler(async (req, res) => {
    const where = parseDateRange(req.query as Record<string, string>, req.user!);
    const sales = await prisma.sale.findMany({
      where,
      include: { user: true, customer: true },
      orderBy: { date: 'desc' },
      take: 500,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="ventas.pdf"');

    const doc = new PDFDocument({ margin: 30, size: 'A4' });
    doc.pipe(res);

    doc.fontSize(16).text('Punto Tecno - Reporte de Ventas', { align: 'center' });
    doc.moveDown();

    doc.fontSize(9);
    for (const sale of sales) {
      const method = sale.cardType ? `${sale.paymentMethod} (${sale.cardType})` : sale.paymentMethod;
      doc.text(
        `${sale.date.toLocaleString('es-AR')} | ${sale.user.name} | ${sale.customer?.name || '-'} | ${method} | Total: $${Number(
          sale.total
        ).toFixed(2)} | ${sale.status}`
      );
    }

    doc.end();
  })
);

export default router;
