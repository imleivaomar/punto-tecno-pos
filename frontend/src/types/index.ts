export type Role = 'ADMIN' | 'CASHIER';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: Role;
  branchId: string;
  branchName: string;
}

export interface Branch {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
}

export interface ProductStock {
  id: string;
  productId: string;
  branchId: string;
  branch?: Branch;
  stock: number;
  minStock: number;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  brand?: string | null;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  stocks?: ProductStock[];
  imageUrl?: string | null;
  active: boolean;
  categoryId?: string | null;
  category?: Category | null;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  balance: number;
  active: boolean;
  accountMovements?: AccountMovement[];
}

export interface AccountMovement {
  id: string;
  customerId: string;
  saleId?: string | null;
  type: 'CHARGE' | 'PAYMENT' | 'ADJUSTMENT';
  amount: number;
  balanceAfter: number;
  description?: string | null;
  createdAt: string;
}

export type PaymentMethod = 'CASH' | 'TRANSFER' | 'QR' | 'ACCOUNT' | 'CARD';
export type CardType = 'BANCARIZADA' | 'PREMIER' | 'NARANJA' | 'COMUN';

export interface CartItem {
  key: string;
  productId?: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  isUnregistered: boolean;
  stock?: number;
}

export interface SaleItem {
  id: string;
  productId?: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  isUnregistered: boolean;
  product?: Product | null;
}

export interface Sale {
  id: string;
  date: string;
  userId: string;
  user?: { id: string; name: string };
  customerId?: string | null;
  customer?: { id: string; name: string } | null;
  subtotal: number;
  discount: number;
  surcharge: number;
  total: number;
  observations?: string | null;
  status: 'COMPLETED' | 'CANCELLED';
  paymentMethod: PaymentMethod;
  cardType?: CardType | null;
  installments?: number | null;
  amountReceived?: number | null;
  changeGiven?: number | null;
  items: SaleItem[];
}

export interface CashSession {
  id: string;
  openedAt: string;
  closedAt?: string | null;
  openedById: string;
  openedBy?: { id: string; name: string };
  initialAmount: number;
  finalAmount?: number | null;
  difference?: number | null;
  status: 'OPEN' | 'CLOSED';
  notes?: string | null;
}

export interface CashMovement {
  id: string;
  cashSessionId: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  description: string;
  userId: string;
  user?: { id: string; name: string };
  createdAt: string;
}
