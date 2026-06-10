export interface CustomerProfile {
  name: string;
  email: string;
  phone?: string;
}

export interface LocalOrderItem {
  id: number;
  title: string;
  price: number;
  quantity: number;
  image: string;
  handle: string;
  variant_name: string;
}

export interface LocalOrder {
  id: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  source: string;
  total: number;
  items: LocalOrderItem[];
}

const CUSTOMER_SESSION_KEY = 'panda_customer_session';
const CUSTOMER_ORDERS_KEY = 'panda_customer_orders';

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getCustomerSession(): CustomerProfile | null {
  return readStorage<CustomerProfile | null>(CUSTOMER_SESSION_KEY, null);
}

export function saveCustomerSession(profile: CustomerProfile) {
  writeStorage(CUSTOMER_SESSION_KEY, profile);
}

export function clearCustomerSession() {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(CUSTOMER_SESSION_KEY);
}

export function getLocalOrders(): LocalOrder[] {
  return readStorage<LocalOrder[]>(CUSTOMER_ORDERS_KEY, []);
}

export function saveLocalOrders(orders: LocalOrder[]) {
  writeStorage(CUSTOMER_ORDERS_KEY, orders);
}

export function appendLocalOrder(order: Omit<LocalOrder, 'id' | 'createdAt'>) {
  const orders = getLocalOrders();
  const nextOrder: LocalOrder = {
    ...order,
    id: `order_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };

  saveLocalOrders([nextOrder, ...orders]);
  return nextOrder;
}