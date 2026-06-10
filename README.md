# Punto Tecno POS

Sistema de Punto de Venta (POS) para el local de tecnología **Punto Tecno**. Diseñado para ser
extremadamente simple, rápido e intuitivo, con soporte para productos registrados y no
registrados, múltiples métodos de pago (incluyendo recargos por tarjeta), control de caja,
cuentas corrientes de clientes y reportes.

## Demo en producción (Railway)

- **App (frontend)**: https://frontend-production-5623.up.railway.app
- **API (backend)**: https://backend-production-d334.up.railway.app/api

Usuarios de prueba (contraseña `1234` para todos):

| Usuario     | Rol     |
|-------------|---------|
| `jose`      | ADMIN   |
| `omar`      | CASHIER |
| `sol`       | CASHIER |
| `anto`      | CASHIER |
| `agustina`  | CASHIER |
| `sara`      | CASHIER |

## Arquitectura

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS (modo oscuro, responsive, táctil)
- **Backend**: Node.js + Express + TypeScript
- **Base de datos**: PostgreSQL
- **ORM**: Prisma
- **Autenticación**: JWT (roles `ADMIN` / `CASHIER`)
- **Despliegue**: Docker Compose (db + backend + frontend)

```
┌─────────────┐      HTTP/JSON       ┌─────────────┐      Prisma      ┌──────────────┐
│  Frontend    │ ───────────────────▶ │   Backend    │ ────────────────▶ │  PostgreSQL  │
│ React + Vite │ ◀─────────────────── │ Express API  │ ◀──────────────── │              │
└─────────────┘                       └─────────────┘                   └──────────────┘
```

## Estructura de carpetas

```
Punto Tecno/
├── docker-compose.yml
├── README.md
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # Modelo de datos completo
│   │   └── seed.ts            # Usuarios, categorías y productos iniciales
│   ├── src/
│   │   ├── index.ts           # Punto de entrada
│   │   ├── app.ts              # Configuración Express
│   │   ├── prisma.ts           # Cliente Prisma
│   │   ├── middleware/
│   │   │   ├── auth.ts         # Autenticación JWT y roles
│   │   │   └── errorHandler.ts
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── users.routes.ts
│   │   │   ├── categories.routes.ts
│   │   │   ├── products.routes.ts
│   │   │   ├── customers.routes.ts
│   │   │   ├── sales.routes.ts
│   │   │   ├── cash.routes.ts
│   │   │   └── reports.routes.ts
│   │   └── utils/
│   │       ├── asyncHandler.ts
│   │       └── cardSurcharge.ts # Lógica de recargos por tarjeta
│   └── Dockerfile
└── frontend/
    ├── src/
    │   ├── api/client.ts        # Cliente axios con JWT
    │   ├── context/              # Auth y Theme (modo oscuro)
    │   ├── components/
    │   │   ├── Layout.tsx
    │   │   ├── ProtectedRoute.tsx
    │   │   └── pos/
    │   │       ├── UnregisteredItemModal.tsx
    │   │       └── PaymentModal.tsx
    │   ├── pages/
    │   │   ├── LoginPage.tsx
    │   │   ├── POSPage.tsx       # Pantalla de venta rápida
    │   │   ├── ProductsPage.tsx
    │   │   ├── CustomersPage.tsx
    │   │   ├── CashPage.tsx
    │   │   ├── SalesHistoryPage.tsx
    │   │   ├── ReportsPage.tsx
    │   │   └── UsersPage.tsx
    │   └── types/
    └── Dockerfile
```

## Modelo de datos (Prisma)

Modelos principales (ver `backend/prisma/schema.prisma`):

- **User**: usuarios del sistema (cajeros y administradores)
- **Category** / **Product**: catálogo de productos con stock, precio de costo y venta
- **Customer**: clientes, con saldo de cuenta corriente
- **Sale** / **SaleItem**: ventas y sus ítems (registrados y no registrados)
- **CashSession** / **CashMovement**: apertura/cierre de caja y movimientos manuales
- **AccountMovement**: historial de cargos y pagos de cuenta corriente

Los productos no registrados se guardan como `SaleItem` con `isUnregistered = true` y
`productId = null`, sin afectar el stock, pero quedando completamente trazables dentro de la venta.

## Instalación

### Opción 1: Docker Compose (recomendada)

Requiere Docker y Docker Compose instalados.

```bash
docker compose up --build
```

Esto levanta:
- PostgreSQL en el puerto `5432`
- Backend (API) en `http://localhost:4000`
- Frontend en `http://localhost:8080`

El backend ejecuta automáticamente las migraciones (`prisma migrate deploy`) y el seed de datos
iniciales al iniciar el contenedor.

### Opción 2: Desarrollo local

#### Requisitos
- Node.js 20+
- PostgreSQL 16+

#### Backend

```bash
cd backend
cp .env.example .env
# Editar .env con los datos de tu base de datos
npm install
npx prisma migrate dev --name init
npm run seed
npm run dev
```

La API queda disponible en `http://localhost:4000`.

#### Frontend

```bash
cd frontend
npm install
npm run dev
```

La app queda disponible en `http://localhost:5173` (con proxy a `/api` hacia el backend).

## Usuarios iniciales (seed)

Contraseña por defecto para todos: **`1234`**

| Usuario     | Rol          |
|-------------|--------------|
| `jose`      | Administrador |
| `omar`      | Cajero |
| `sol`       | Cajero |
| `anto`      | Cajero |
| `agustina`  | Cajero |
| `sara`      | Cajero |

Se pueden crear nuevos cajeros/administradores desde la sección **Usuarios** (solo accesible
para administradores).

## Permisos por rol

- **Cajero (`CASHIER`)**: puede usar la pantalla de venta, cobrar, gestionar clientes y caja.
  Solo ve las ventas del día actual y propias. No tiene acceso a Productos, Reportes ni Usuarios.
- **Administrador (`ADMIN`)**: acceso completo a todas las pantallas y al historial completo de
  ventas, reportes, gestión de productos y usuarios, y cierre de caja.

## Recargos por tarjeta

Lógica implementada en `backend/src/utils/cardSurcharge.ts`:

- 1 cuota: sin recargo, en cualquier tarjeta.
- **Tarjeta Premier**: 1, 3 y 6 cuotas sin interés.
- **Tarjeta Naranja**: 3 o 6 cuotas → 20% de recargo. Más de 6 cuotas → 30%.
- **Bancarizada / Común**: 3 cuotas → 20% de recargo. 6 o más cuotas → 30%.

## API REST

Todas las rutas (excepto `/api/auth/login`) requieren el header:

```
Authorization: Bearer <token>
```

### Auth
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| POST | `/api/auth/login` | Login (`username`, `password`) → `{ token, user }` | Público |
| GET | `/api/auth/me` | Datos del usuario autenticado | Cualquiera |

### Usuarios
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | `/api/users` | Listar usuarios | ADMIN |
| POST | `/api/users` | Crear usuario | ADMIN |
| PUT | `/api/users/:id` | Editar usuario | ADMIN |
| DELETE | `/api/users/:id` | Baja lógica | ADMIN |

### Categorías
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | `/api/categories` | Listar categorías | Cualquiera |
| POST | `/api/categories` | Crear categoría | ADMIN |
| PUT | `/api/categories/:id` | Editar categoría | ADMIN |
| DELETE | `/api/categories/:id` | Eliminar categoría | ADMIN |

### Productos
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | `/api/products?search=&category=&page=&pageSize=` | Buscar/listar productos | Cualquiera |
| GET | `/api/products/:id` | Detalle de producto | Cualquiera |
| POST | `/api/products` | Crear producto | ADMIN |
| PUT | `/api/products/:id` | Editar producto | ADMIN |
| DELETE | `/api/products/:id` | Baja lógica | ADMIN |

### Clientes
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | `/api/customers?search=&withDebt=` | Listar clientes | Cualquiera |
| GET | `/api/customers/:id` | Detalle + movimientos de cuenta | Cualquiera |
| POST | `/api/customers` | Crear cliente | Cualquiera |
| PUT | `/api/customers/:id` | Editar cliente | Cualquiera |
| DELETE | `/api/customers/:id` | Baja lógica | ADMIN |
| POST | `/api/customers/:id/payments` | Registrar pago/abono | Cualquiera |

### Ventas
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | `/api/sales?dateFrom=&dateTo=&customerId=&paymentMethod=&userId=` | Listar ventas (cajeros: solo del día y propias) | Cualquiera |
| GET | `/api/sales/:id` | Detalle de venta | Cualquiera (cajero solo propias) |
| POST | `/api/sales` | Registrar venta | Cualquiera |
| POST | `/api/sales/:id/cancel` | Cancelar venta (repone stock y cuenta corriente) | ADMIN |

Body de `POST /api/sales`:
```json
{
  "customerId": "uuid | null",
  "items": [
    { "productId": "uuid | null", "description": "...", "quantity": 1, "unitPrice": 1000, "isUnregistered": false }
  ],
  "discount": 0,
  "observations": "opcional",
  "paymentMethod": "CASH | TRANSFER | QR | ACCOUNT | CARD",
  "cardType": "BANCARIZADA | PREMIER | NARANJA | COMUN | null",
  "installments": 1,
  "amountReceived": 1000,
  "cashSessionId": "uuid | null"
}
```

### Caja
| Método | Ruta | Descripción | Rol |
|--------|------|-------------|-----|
| GET | `/api/cash/current` | Sesión de caja abierta actual | Cualquiera |
| POST | `/api/cash/open` | Abrir caja (`initialAmount`) | Cualquiera |
| GET | `/api/cash/:id/movements` | Listar movimientos | Cualquiera |
| POST | `/api/cash/:id/movements` | Registrar ingreso/egreso | Cualquiera |
| GET | `/api/cash/:id/summary` | Resumen previo al cierre | Cualquiera |
| POST | `/api/cash/:id/close` | Cerrar caja (`finalAmount`, `notes`) | ADMIN |
| GET | `/api/cash/history` | Historial de cajas | ADMIN |

### Reportes (ADMIN)
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/reports/sales-by-day?dateFrom=&dateTo=` | Ventas agrupadas por día |
| GET | `/api/reports/sales-by-month?dateFrom=&dateTo=` | Ventas agrupadas por mes |
| GET | `/api/reports/top-products?dateFrom=&dateTo=` | Productos más vendidos |
| GET | `/api/reports/payment-methods?dateFrom=&dateTo=` | Métodos de pago más usados |
| GET | `/api/reports/customers-debt` | Clientes con deuda |
| GET | `/api/reports/profit?dateFrom=&dateTo=` | Ganancia estimada |
| GET | `/api/reports/export/sales.xlsx?dateFrom=&dateTo=` | Exportar ventas a Excel |
| GET | `/api/reports/export/sales.pdf?dateFrom=&dateTo=` | Exportar ventas a PDF |

## Funcionalidades destacadas de UX

- Botones grandes y táctiles, pensados para pantallas de PC, tablet y celular.
- Modo oscuro activable desde el menú lateral (persistido en `localStorage`).
- Pantalla de venta con buscador instantáneo, carrito editable y resumen siempre visible.
- Botón **"Producto sin registrar"** para vender ítems fuera de catálogo sin afectar el stock,
  manteniendo la trazabilidad en el detalle de la venta.
- Modal de cobro con cálculo automático de vuelto (efectivo) y recargo (tarjeta) en tiempo real.
