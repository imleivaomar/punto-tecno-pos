import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const defaultPassword = await bcrypt.hash('1234', 10);

  const users = [
    { name: 'Jose', username: 'jose', role: 'ADMIN' as const },
    { name: 'Omar', username: 'omar', role: 'CASHIER' as const },
    { name: 'Sol', username: 'sol', role: 'CASHIER' as const },
    { name: 'Anto', username: 'anto', role: 'CASHIER' as const },
    { name: 'Agustina', username: 'agustina', role: 'CASHIER' as const },
    { name: 'Sara', username: 'sara', role: 'CASHIER' as const },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: { ...user, password: defaultPassword },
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
    await prisma.product.upsert({ where: { code: product.code }, update: {}, create: product as any });
  }

  console.log('Seed completado correctamente.');
  console.log('Usuarios creados (contraseña por defecto: 1234):');
  users.forEach((u) => console.log(`  - ${u.username} (${u.role})`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
