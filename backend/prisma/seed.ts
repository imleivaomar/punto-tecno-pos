import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = await bcrypt.hash('1234', 10);

  const branchNames = ['Central', 'Paseo Comercial'];
  const branches: Record<string, { id: string }> = {};
  for (const name of branchNames) {
    branches[name] = await prisma.branch.upsert({ where: { name }, update: {}, create: { name } });
  }

  const users = [
    { name: 'Jose', username: 'jose', roles: ['ADMIN'] as const },
    { name: 'Omar', username: 'omar', roles: ['CASHIER'] as const },
    { name: 'Sol', username: 'sol', roles: ['CASHIER'] as const },
    { name: 'Anto', username: 'anto', roles: ['CASHIER'] as const },
    { name: 'Agustina', username: 'agustina', roles: ['CASHIER'] as const },
    { name: 'Sara', username: 'sara', roles: ['CASHIER'] as const },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: { name: user.name, username: user.username, roles: [...user.roles], password: defaultPassword },
    });
  }

  const categories = ['Celulares', 'Accesorios', 'Audio', 'Computación', 'Cargadores y Cables', 'Repuestos'];

  for (const name of categories) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  const accesorios = await prisma.category.findUnique({ where: { name: 'Accesorios' } });
  const cargadores = await prisma.category.findUnique({ where: { name: 'Cargadores y Cables' } });
  const audio = await prisma.category.findUnique({ where: { name: 'Audio' } });

  const products = [
    {
      code: '7001',
      name: 'Funda silicona iPhone 13',
      brand: 'Genérica',
      categoryId: accesorios?.id,
      costPrice: 1500,
      salePrice: 4000,
      stock: 20,
    },
    {
      code: '7002',
      name: 'Cable USB-C 1m',
      brand: 'Genérica',
      categoryId: cargadores?.id,
      costPrice: 800,
      salePrice: 2500,
      stock: 50,
    },
    {
      code: '7003',
      name: 'Auriculares Bluetooth TWS',
      brand: 'Genérica',
      categoryId: audio?.id,
      costPrice: 5000,
      salePrice: 12000,
      stock: 15,
    },
    {
      code: '7004',
      name: 'Cargador 20W USB-C',
      brand: 'Genérica',
      categoryId: cargadores?.id,
      costPrice: 3500,
      salePrice: 9000,
      stock: 30,
    },
  ];

  for (const product of products) {
    const { stock, ...productData } = product;
    const created = await prisma.product.upsert({ where: { code: product.code }, update: {}, create: productData as any });

    for (const name of branchNames) {
      await prisma.productStock.upsert({
        where: { productId_branchId: { productId: created.id, branchId: branches[name].id } },
        update: {},
        create: {
          productId: created.id,
          branchId: branches[name].id,
          stock: name === 'Central' ? stock : 0,
          minStock: 5,
        },
      });
    }
  }

  // Migración: crea el ProductStock por sucursal para productos que ya existían
  // con stock/minStock en la tabla products (antes de separar el stock por sucursal).
  // Es idempotente: si el ProductStock ya existe, no lo modifica.
  const allProducts = await prisma.product.findMany();
  for (const product of allProducts as any[]) {
    for (const name of branchNames) {
      await prisma.productStock.upsert({
        where: { productId_branchId: { productId: product.id, branchId: branches[name].id } },
        update: {},
        create: {
          productId: product.id,
          branchId: branches[name].id,
          stock: name === 'Central' ? product.stock ?? 0 : 0,
          minStock: product.minStock ?? 5,
        },
      });
    }
  }

  console.log('Seed completado correctamente.');
  console.log('Usuarios creados (contraseña por defecto: 1234):');
  users.forEach((u) => console.log(`  - ${u.username} (${u.roles.join(', ')})`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
