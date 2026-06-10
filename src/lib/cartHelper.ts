import { cookies } from 'next/headers';
import fs from 'fs';
import path from 'path';

export interface CartItem {
  id: number;
  properties: Record<string, any>;
  quantity: number;
  variant_id: number;
  key: string;
  title: string;
  price: number; // in cents
  original_price: number;
  discounted_price: number;
  line_price: number;
  original_line_price: number;
  total_discount: number;
  discounts: any[];
  sku: string | null;
  grams: number;
  vendor: string;
  product_id: number;
  gift_card: boolean;
  url: string;
  image: string;
  handle: string;
  requires_shipping: boolean;
  product_title: string;
  product_description: string;
  variant_title: string;
  variant_options: string[];
}

export interface CartSession {
  token: string;
  note: string | null;
  attributes: Record<string, any>;
  original_total_price: number; // in cents
  total_price: number; // in cents
  total_discount: number;
  total_weight: number;
  item_count: number;
  items: CartItem[];
}

// Fallback catalog resolver
let localCatalog: any[] = [];
try {
  const catalogPath = path.join(process.cwd(), 'products_catalog.json');
  if (fs.existsSync(catalogPath)) {
    localCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  }
} catch (err) {
  // Ignore filesystem errors
}

export interface NormalizedProduct {
  id: number;
  title: string;
  handle: string;
  description: string;
  images: string[];
  vendor: string;
  variants: Array<{
    id: number;
    price: number;
    name: string;
    public_title: string | null;
    sku: string | null;
  }>;
}

function parseNumericId(value: unknown): number {
  if (typeof value === 'string') return parseInt(value, 10);
  return Number(value);
}

export function normalizeCatalogProduct(raw: any): NormalizedProduct | null {
  if (!raw) return null;

  const id = parseNumericId(raw.id);
  const title = raw.name || raw.title || '';
  const handle = raw.slug || raw.handle || '';
  const images =
    raw.product_images?.map((img: any) => img.image_url) || raw.images || [];
  const price = Number(raw.price) || 0;

  const variants =
    Array.isArray(raw.variants) && raw.variants.length > 0
      ? raw.variants.map((v: any) => ({
          id: parseNumericId(v.id),
          price: v.price ?? Math.round(price * 100),
          name: v.name || v.public_title || title,
          public_title: v.public_title ?? null,
          sku: v.sku ?? raw.sku ?? null,
        }))
      : [
          {
            id,
            price: Math.round(price * 100),
            name: title,
            public_title: null,
            sku: raw.sku ?? null,
          },
        ];

  return {
    id,
    title,
    handle,
    description: raw.description || '',
    images,
    vendor: raw.brand || raw.vendor || 'Concious Finds Store',
    variants,
  };
}

export function findProductByHandle(handle: string): NormalizedProduct | null {
  const raw = localCatalog.find((p) => p.slug === handle || p.handle === handle);
  return raw ? normalizeCatalogProduct(raw) : null;
}

export function findProductByVariantId(variantId: number) {
  for (const raw of localCatalog) {
    const product = normalizeCatalogProduct(raw);
    if (!product) continue;

    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

export function getCartItemImageUrl(product: { handle: string; images?: string[] }): string {
  const raw = product.images?.[0];
  if (!raw) return '/cdn/shop/files/placeholder.png';
  if (raw.startsWith('data:')) {
    return `/api/products/${product.handle}/image`;
  }
  if (raw.startsWith('http') || raw.startsWith('/')) return raw;
  return `/${raw}`;
}

export function getProductImageData(
  handle: string
): { data: Buffer; contentType: string } | null {
  const product = findProductByHandle(handle);
  const raw = product?.images?.[0];
  if (!raw) return null;

  if (raw.startsWith('data:')) {
    const match = raw.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return null;
    return {
      contentType: match[1],
      data: Buffer.from(match[2], 'base64'),
    };
  }

  return null;
}

export function createEmptyCart(): CartSession {
  return {
    token: 'cart_' + Math.random().toString(36).substring(2, 15),
    note: null,
    attributes: {},
    original_total_price: 0,
    total_price: 0,
    total_discount: 0,
    total_weight: 0,
    item_count: 0,
    items: []
  };
}

export async function getCartSession(): Promise<CartSession> {
  const cookieStore = await cookies();
  const cartCookie = cookieStore.get('cart_session');
  
  if (cartCookie && cartCookie.value) {
    try {
      return JSON.parse(cartCookie.value);
    } catch (e) {
      return createEmptyCart();
    }
  }
  
  return createEmptyCart();
}

export async function saveCartSession(cart: CartSession) {
  const cookieStore = await cookies();
  
  // Recalculate totals
  cart.item_count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  cart.total_price = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  cart.original_total_price = cart.total_price;
  
  cookieStore.set('cart_session', JSON.stringify(cart), {
    maxAge: 30 * 24 * 60 * 60, // 30 days
    httpOnly: true,
    path: '/'
  });
}
