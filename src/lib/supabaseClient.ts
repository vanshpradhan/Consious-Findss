import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Fallback to local catalog for development if Supabase credentials are not provided yet
export const isSupabaseConfigured = supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('your-project-id');

export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder-project.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'placeholder-key'
);

// Fallback dynamic resolver to mock database queries using products_catalog.json when offline
function getLocalCatalog(): any[] {
  if (typeof window === 'undefined') {
    try {
      const fs = require('fs');
      const path = require('path');
      const catalogPath = path.join(process.cwd(), 'products_catalog.json');
      if (fs.existsSync(catalogPath)) {
        return JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      }
    } catch (err) {
      console.error('Error reading local catalog:', err);
    }
  }
  return [];
}

function mapProduct(p: any) {
  if (!p) return null;
  return {
    ...p,
    id: p.id,
    title: p.name || p.title,
    handle: p.slug || p.handle,
    images: p.product_images?.map((img: any) => img.image_url) || p.images || ['cdn/shop/files/placeholder.png'],
    variants: [{ id: p.id, price: p.price * 100, name: p.name || p.title }]
  };
}

export async function getProducts() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('products')
      .select('*, product_images(*)')
      .eq('is_active', true)
      .gt('stock', 0)
      .order('created_at', { ascending: false });
    if (!error && data) return data.map(mapProduct);
  }
  return getLocalCatalog().map(mapProduct);
}

export async function getProductByHandle(handle: string) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('products')
      .select('*, product_images(*)')
      .eq('slug', handle)
      .single();
    if (!error && data) return mapProduct(data);
  }
  
  const catalog = getLocalCatalog();
  const product = catalog.find(p => p.handle === handle || p.slug === handle);
  return mapProduct(product) || null;
}

export async function getProductsByCategory(categoryHandle: string) {
  if (isSupabaseConfigured) {
    // 1. Resolve category by handle
    const { data: cat } = await supabase
      .from('categories')
      .select('id')
      .eq('handle', categoryHandle)
      .single();
      
    if (cat) {
      // 2. Query products for category
      const { data, error } = await supabase
        .from('products')
        .select('*, product_images(*)')
        .eq('category_id', cat.id)
        .eq('is_active', true)
        .gt('stock', 0);
      if (!error && data) return data.map(mapProduct);
    }
    return [];
  }
  
  const catalog = getLocalCatalog();
  const categoryLower = categoryHandle.toLowerCase();
  
  // Resolve category in local catalogs
  const localCats = getLocalCategories();
  const matchedCat = localCats.find(c => c.handle?.toLowerCase() === categoryLower || c.id?.toString() === categoryLower);
  
  if (matchedCat) {
    return catalog
      .filter(p => p.category_id?.toString() === matchedCat.id?.toString() || p.category?.toLowerCase() === matchedCat.name?.toLowerCase())
      .map(mapProduct);
  }
  
  return catalog
    .filter(p => p.category?.toLowerCase() === categoryLower || p.category_id?.toString() === categoryLower)
    .map(mapProduct);
}

export async function searchProducts(query: string) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('products')
      .select('*, product_images(*)')
      .eq('is_active', true)
      .gt('stock', 0)
      .or(`name.ilike.%${query}%,description.ilike.%${query}%,brand.ilike.%${query}%,sku.ilike.%${query}%`);
    if (!error && data) return data.map(mapProduct);
  }
  
  const catalog = getLocalCatalog();
  const lowerQuery = query.toLowerCase();
  return catalog
    .filter(p => 
      (p.title && p.title.toLowerCase().includes(lowerQuery)) || 
      (p.name && p.name.toLowerCase().includes(lowerQuery)) || 
      (p.description && p.description.toLowerCase().includes(lowerQuery))
    )
    .map(mapProduct);
}

function getLocalCategories(): any[] {
  if (typeof window === 'undefined') {
    try {
      const fs = require('fs');
      const path = require('path');
      const categoriesPath = path.join(process.cwd(), 'categories_catalog.json');
      if (fs.existsSync(categoriesPath)) {
        return JSON.parse(fs.readFileSync(categoriesPath, 'utf8'));
      }
    } catch (err) {
      console.error('Error reading local categories:', err);
    }
  }
  return [];
}

export async function getCategories() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });
    if (!error && data) return data;
  }
  return getLocalCategories();
}
