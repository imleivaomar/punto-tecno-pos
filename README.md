# Punto Tecno - POS System

Sistema de Punto de Venta (POS) completo con gestión de productos, ventas, usuarios y reportes.

## 🚀 Características

- Gestión de productos y stock por sucursal
- Sistema de ventas y caja
- Reportes detallados
- Autenticación por roles (Admin, Gerente, Cajero)
- Interfaz moderna con React + TypeScript
- Backend robusto con Express y Prisma

## 📋 Requisitos

- Node.js 18+
- PostgreSQL 12+

## 🔧 Instalación Local

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Editar .env con tus credenciales
npx prisma migrate dev
npm run dev
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
# Editar .env con la URL del backend
npm run dev
```

## 🌐 Deployment

### Base de datos (Neon)

1. Ir a https://neon.tech
2. Crear cuenta gratuita
3. Crear nuevo proyecto
4. Copiar DATABASE_URL y guardar en variables de entorno

### Backend (Render)

1. Ir a https://render.com
2. Conectar repositorio GitHub
3. Crear nuevo "Web Service"
4. Seleccionar rama main
5. Configurar variables de entorno:
   - DATABASE_URL (desde Neon)
   - JWT_SECRET (generar una nueva)
   - FRONTEND_URL (URL de Vercel)
   - NODE_ENV=production
6. Build: npm install && npm run build && npx prisma migrate deploy
7. Start: npm start

### Frontend (Vercel)

1. Ir a https://vercel.com
2. Conectar repositorio GitHub
3. Seleccionar carpeta raíz: frontend
4. Configurar variable: VITE_API_URL (URL de Render)
5. Deploy

## 📁 Estructura del Proyecto

.
├── backend/          # API Express + Prisma
│   ├── src/
│   ├── prisma/
│   └── package.json
├── frontend/         # React + TypeScript + Vite
│   ├── src/
│   └── package.json
└── docker-compose.yml

## 📝 Variables de Entorno

Ver .env.example en cada carpeta para los templates de configuración.

## 👥 Roles de Usuario

- **Admin**: Acceso completo
- **Gerente**: Gestión de ventas y reportes
- **Cajero**: Operaciones de caja

## 📄 Licencia

MIT
