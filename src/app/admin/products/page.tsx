'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import AdminNav from '@/components/AdminNav';

interface Category {
  id: string;
  name: string;
}

interface ProductImage {
  id: string;
  image_url: string;
}

interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string;
  short_description?: string;
  category_id?: string;
  brand?: string;
  price: number;
  discount_price?: number;
  stock: number;
  sku?: string;
  weight?: number;
  tags: string[];
  featured: boolean;
  is_active: boolean;
  product_images?: ProductImage[];
}

export default function AdminProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Modals & Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [currentProduct, setCurrentProduct] = useState<Product | null>(null);

  // Common Form States
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [sku, setSku] = useState('');
  const [weight, setWeight] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [featured, setFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  
  // Image Upload States
  const [imageFiles, setImageFiles] = useState<FileList | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check Auth on Mount
  useEffect(() => {
    const checkAuth = async () => {
      if (isSupabaseConfigured) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          router.push('/admin/login');
          return;
        }

        // Retrieve and check user role
        const { data: roleData, error: roleError } = await supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', session.user.id)
          .single();

        if (roleError || !roleData || roleData.role !== 'admin') {
          await supabase.auth.signOut();
          router.push('/admin/login');
          return;
        }
      } else {
        const mockSession = localStorage.getItem('mock_admin_session');
        if (!mockSession) {
          router.push('/admin/login');
          return;
        }
      }
      setIsAuthChecking(false);
    };
    checkAuth();
  }, [router]);

  // Load Data (Products & Categories)
  useEffect(() => {
    if (isAuthChecking) return;

    async function loadData() {
      try {
        if (isSupabaseConfigured) {
          const { data: catData, error: catErr } = await supabase
            .from('categories')
            .select('id, name')
            .order('name', { ascending: true });
          if (catErr) throw catErr;
          setCategories(catData || []);

          const { data: prodData, error: prodErr } = await supabase
            .from('products')
            .select('*, product_images(*)')
            .order('created_at', { ascending: false });
          if (prodErr) throw prodErr;
          setProducts(prodData || []);
        } else {
          // Local fallback
          const cRes = await fetch('/api/admin/categories');
          const cData = await cRes.json();
          setCategories(cData || []);

          const pRes = await fetch('/api/admin/products');
          const pData = await pRes.json();
          setProducts(pData || []);
        }
      } catch (err) {
        console.error('Error fetching data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [isAuthChecking]);

  // Sync Slug with Name
  useEffect(() => {
    if (!currentProduct && showAddModal) {
      setSlug(name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''));
    }
  }, [name, showAddModal, currentProduct]);

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('mock_admin_session');
    }
    router.push('/admin/login');
  };

  const uploadProductImage = async (file: File) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = `products/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('product-images')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const openAddModal = () => {
    setCurrentProduct(null);
    setName('');
    setSlug('');
    setDescription('');
    setShortDescription('');
    setCategoryId(categories[0]?.id || '');
    setBrand('');
    setPrice('');
    setStock('');
    setSku('');
    setWeight('');
    setTagsStr('');
    setFeatured(false);
    setIsActive(true);
    setImageFiles(null);
    setShowAddModal(true);
  };

  const openEditModal = (product: Product) => {
    setCurrentProduct(product);
    setName(product.name);
    setSlug(product.slug);
    setDescription(product.description || '');
    setShortDescription(product.short_description || '');
    setCategoryId(product.category_id || '');
    setBrand(product.brand || '');
    setPrice(product.price.toString());
    setStock(product.stock.toString());
    setSku(product.sku || '');
    setWeight(product.weight?.toString() || '');
    setTagsStr(product.tags?.join(', ') || '');
    setFeatured(product.featured);
    setIsActive(product.is_active);
    setImageFiles(null);
    setShowEditModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !categoryId) {
      alert('Please fill out Name and Category.');
      return;
    }
    setIsSubmitting(true);

    try {
      const priceVal = parseFloat(price) || 0;
      const stockVal = parseInt(stock) || 0;
      const weightVal = weight ? parseFloat(weight) : 0;
      const tags = tagsStr.split(',').map(t => t.trim()).filter(t => t !== '');

      const productPayload = {
        name: name.trim(),
        slug: slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
        description: description.trim(),
        short_description: shortDescription.trim(),
        category_id: categoryId,
        brand: brand.trim(),
        price: priceVal,
        discount_price: null,
        stock: stockVal,
        sku: sku.trim(),
        weight: weightVal,
        tags,
        featured,
        is_active: isActive
      };

      if (isSupabaseConfigured) {
        let productId = currentProduct?.id;
        
        if (currentProduct) {
          // Update
          const { error } = await supabase
            .from('products')
            .update(productPayload)
            .eq('id', productId);
          if (error) throw error;
        } else {
          // Insert
          const { data, error } = await supabase
            .from('products')
            .insert(productPayload)
            .select()
            .single();
          if (error) throw error;
          productId = data.id;
        }

        // Upload images if selected
        if (imageFiles && imageFiles.length > 0 && productId) {
          const uploadPromises = Array.from(imageFiles).map(file => uploadProductImage(file));
          const urls = await Promise.all(uploadPromises);

          const imageInserts = urls.map(url => ({
            product_id: productId,
            image_url: url
          }));

          const { error: imgErr } = await supabase
            .from('product-images')
            .insert(imageInserts);
          if (imgErr) throw imgErr;
        }

        // Reload products list
        const { data: prodData, error: getErr } = await supabase
          .from('products')
          .select('*, product_images(*)')
          .order('created_at', { ascending: false });
        if (getErr) throw getErr;
        setProducts(prodData || []);

      } else {
        // Mock Sandbox updates
        const mockId = currentProduct ? currentProduct.id : Date.now().toString();
        
        let mockImages = currentProduct?.product_images || [];
        if (imageFiles && imageFiles.length > 0) {
          const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = error => reject(error);
          });
          const base64Promises = Array.from(imageFiles).map(file => toBase64(file));
          const base64Urls = await Promise.all(base64Promises);
          mockImages = base64Urls.map((url, idx) => ({
            id: `mock_img_${Date.now()}_${idx}`,
            image_url: url
          }));
        } else if (mockImages.length === 0) {
          mockImages = [{ id: '1', image_url: 'cdn/shop/files/placeholder.png' }];
        }

        const payload = {
          ...productPayload,
          id: mockId,
          product_images: mockImages,
          images: mockImages.map(img => img.image_url) // storefront compatibility
        };

        const res = await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Failed to save product locally');

        // Reload mock
        const pRes = await fetch('/api/admin/products');
        const pData = await pRes.json();
        setProducts(pData || []);
      }

      alert('Product saved successfully!');
      setShowAddModal(false);
      setShowEditModal(false);
    } catch (err: any) {
      alert('Save failed: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleProductActive = async (product: Product) => {
    const updatedStatus = !product.is_active;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('products')
          .update({ is_active: updatedStatus })
          .eq('id', product.id);
        if (error) throw error;
      } else {
        await fetch('/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...product, is_active: updatedStatus })
        });
      }
      setProducts(products.map(p => p.id === product.id ? { ...p, is_active: updatedStatus } : p));
    } catch (err: any) {
      alert('Status update failed: ' + err.message);
    }
  };

  const handleDeleteProduct = async (id: string, permanent: boolean) => {
    const msg = permanent 
      ? 'Are you sure you want to PERMANENTLY delete this product? This action cannot be undone.'
      : 'Are you sure you want to deactivate (soft delete) this product? It will be hidden from the store.';

    if (!confirm(msg)) return;

    try {
      if (permanent) {
        if (isSupabaseConfigured) {
          const { error } = await supabase.from('products').delete().eq('id', id);
          if (error) throw error;
        } else {
          const res = await fetch(`/api/admin/products?id=${id}`, {
            method: 'DELETE'
          });
          if (!res.ok) throw new Error('Failed to delete product locally');
        }
        setProducts(products.filter(p => p.id !== id));
        alert('Product permanently deleted.');
      } else {
        // Soft delete (set active status to false)
        const product = products.find(p => p.id === id);
        if (product) {
          await handleToggleProductActive({ ...product, is_active: true });
        }
        alert('Product deactivated successfully.');
      }
    } catch (err: any) {
      alert('Action failed: ' + err.message);
    }
  };

  const handleClearImages = async (productId: string) => {
    if (!confirm('Are you sure you want to clear all existing images for this product?')) return;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('product-images')
          .delete()
          .eq('product_id', productId);
        if (error) throw error;
        
        setProducts(products.map(p => p.id === productId ? { ...p, product_images: [] } : p));
        alert('Images cleared.');
      }
    } catch (err: any) {
      alert('Failed to clear images: ' + err.message);
    }
  };

  // Filtered Products List
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.brand?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === '' || p.category_id === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  if (isAuthChecking || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-500 font-sans">Verifying session...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col admin-page-root">
      {/* Admin Nav */}
      <AdminNav />

      {/* Content */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-6 py-10">
        <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold font-serif text-gray-900">Manage Products</h1>
            <p className="text-xs text-gray-500 font-sans mt-1">Total: {products.length} products</p>
          </div>
          <button
            onClick={openAddModal}
            className="rounded bg-black px-4 py-2.5 text-xs font-semibold text-white hover:bg-gray-800 transition-colors font-sans self-start md:self-auto"
          >
            Add Product
          </button>
        </div>

        {/* Filters Panel */}
        <div className="bg-white p-4 border border-gray-100 rounded-lg shadow-sm mb-6 flex flex-col sm:flex-row gap-4">
          <div className="flex-grow">
            <input 
              type="text" 
              placeholder="Search by Name, Brand, SKU..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
            />
          </div>
          <div className="w-full sm:w-48">
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Products Table */}
        <div className="bg-white border border-gray-100 rounded-lg overflow-hidden shadow-sm">
          {filteredProducts.length === 0 ? (
            <div className="text-center py-20 text-gray-500 font-sans">
              No products found matching filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100 text-left">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">
                  <tr>
                    <th className="px-6 py-4">Product Details</th>
                    <th className="px-6 py-4">Category / SKU</th>
                    <th className="px-6 py-4">Inventory</th>
                    <th className="px-6 py-4">Price (INR)</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm text-gray-700 font-sans">
                  {filteredProducts.map((product) => {
                    const firstImage = product.product_images?.[0]?.image_url || 'cdn/shop/files/placeholder.png';
                    const categoryName = categories.find(c => c.id === product.category_id)?.name || 'Unassigned';

                    return (
                      <tr key={product.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4 flex items-center gap-4">
                          <img 
                            src={firstImage.startsWith('http') || firstImage.startsWith('/') ? firstImage : `/${firstImage}`} 
                            alt="" 
                            className="h-14 w-11 object-cover rounded bg-gray-50 border border-gray-100 shrink-0"
                          />
                          <div>
                            <span className="font-semibold text-gray-900 block leading-tight">{product.name}</span>
                            {product.brand && <span className="text-xs text-gray-400 block mt-0.5">{product.brand}</span>}
                            {product.featured && (
                              <span className="inline-block bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold px-1.5 py-0.2 rounded mt-1">
                                FEATURED
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-gray-900 block font-medium">{categoryName}</span>
                          <span className="text-xs text-gray-400 font-mono block mt-0.5">{product.sku || 'No SKU'}</span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`font-semibold block ${product.stock <= 0 ? 'text-red-600' : product.stock < 5 ? 'text-amber-600' : 'text-gray-900'}`}>
                            {product.stock} in stock
                          </span>
                          {product.weight > 0 && <span className="text-xs text-gray-400 block mt-0.5">{product.weight} kg</span>}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-semibold text-gray-900">Rs. {product.price.toFixed(2)}</span>
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => handleToggleProductActive(product)}
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold font-sans border transition-all ${
                              product.is_active 
                                ? 'bg-green-50 text-green-700 border-green-200' 
                                : 'bg-gray-50 text-gray-500 border-gray-200'
                            }`}
                          >
                            {product.is_active ? 'Active' : 'Hidden/Soft-Deleted'}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-3">
                            <button 
                              onClick={() => openEditModal(product)}
                              className="text-xs text-black hover:underline font-semibold"
                            >
                              Edit
                            </button>
                            <button 
                              onClick={() => handleDeleteProduct(product.id, false)}
                              className="text-xs text-amber-600 hover:underline font-medium"
                              title="Soft Delete / Deactivate"
                            >
                              Deactivate
                            </button>
                            <button 
                              onClick={() => handleDeleteProduct(product.id, true)}
                              className="text-xs text-red-600 hover:text-red-500 font-medium"
                              title="Permanent Delete"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Add / Edit Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 overflow-y-auto">
          <div className="bg-white rounded-lg border border-gray-100 shadow-xl max-w-2xl w-full p-6 relative my-8">
            <button
              onClick={() => { setShowAddModal(false); setShowEditModal(false); }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-lg outline-none"
            >
              ✕
            </button>
            <h3 className="text-lg font-bold text-gray-900 font-serif border-b border-gray-100 pb-4 mb-4">
              {showEditModal ? 'Edit Product Details' : 'Add New Product'}
            </h3>
            
            <form onSubmit={handleSaveProduct} className="space-y-4">
              {categories.length === 0 && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs p-3 rounded">
                  ⚠️ <strong>Warning:</strong> You must create at least one category before adding products.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Product Name</label>
                  <input 
                    type="text" 
                    required 
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Slug (URL Handle)</label>
                  <input 
                    type="text" 
                    value={slug}
                    onChange={e => setSlug(e.target.value)}
                    placeholder="Auto-generated if empty"
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Category Assignment</label>
                  <select
                    required
                    value={categoryId}
                    onChange={e => setCategoryId(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  >
                    <option value="" disabled>Select a category</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Brand</label>
                  <input 
                    type="text" 
                    value={brand}
                    onChange={e => setBrand(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Price (INR)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    required 
                    value={price}
                    onChange={e => setPrice(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Stock Qty</label>
                  <input 
                    type="number" 
                    required 
                    value={stock}
                    onChange={e => setStock(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">SKU</label>
                  <input 
                    type="text" 
                    value={sku}
                    onChange={e => setSku(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Weight (kg)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={weight}
                    onChange={e => setWeight(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Product Tags</label>
                  <input 
                    type="text" 
                    value={tagsStr}
                    onChange={e => setTagsStr(e.target.value)}
                    placeholder="romper, summer, cotton (comma-separated)"
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Short Description</label>
                <input 
                  type="text" 
                  value={shortDescription}
                  onChange={e => setShortDescription(e.target.value)}
                  placeholder="Single-sentence summary..."
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Full Description</label>
                <textarea 
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans mb-1">
                  Upload Product Images (Select multiple files)
                </label>
                <input 
                  type="file" 
                  multiple 
                  accept="image/*"
                  onChange={e => setImageFiles(e.target.files)}
                  className="block w-full text-xs text-gray-500 font-sans file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
                />
                
                {showEditModal && currentProduct && currentProduct.product_images && currentProduct.product_images.length > 0 && (
                  <div className="mt-3 p-3 bg-gray-50 rounded border border-gray-100">
                    <span className="text-xs font-semibold text-gray-600 block mb-2">Existing Images:</span>
                    <div className="flex gap-2 flex-wrap">
                      {currentProduct.product_images.map(img => (
                        <img 
                          key={img.id} 
                          src={img.image_url.startsWith('http') || img.image_url.startsWith('/') ? img.image_url : `/${img.image_url}`} 
                          alt="" 
                          className="h-10 w-8 object-cover rounded bg-white border border-gray-200"
                        />
                      ))}
                    </div>
                    <button 
                      type="button"
                      onClick={() => handleClearImages(currentProduct.id)}
                      className="text-[10px] font-semibold text-red-600 mt-2 hover:underline block"
                    >
                      Clear all existing images
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-6 py-2">
                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="featured_check"
                    checked={featured}
                    onChange={e => setFeatured(e.target.checked)}
                    className="rounded border-gray-300 text-black focus:ring-black h-4 w-4"
                  />
                  <label htmlFor="featured_check" className="text-xs font-semibold text-gray-700 uppercase tracking-wider font-sans cursor-pointer">
                    Featured Product
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="is_active_prod_check"
                    checked={isActive}
                    onChange={e => setIsActive(e.target.checked)}
                    className="rounded border-gray-300 text-black focus:ring-black h-4 w-4"
                  />
                  <label htmlFor="is_active_prod_check" className="text-xs font-semibold text-gray-700 uppercase tracking-wider font-sans cursor-pointer">
                    Active & Available
                  </label>
                </div>
              </div>

              <div className="pt-4 flex gap-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setShowEditModal(false); }}
                  className="w-1/2 flex items-center justify-center rounded border border-gray-200 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors font-sans"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || categories.length === 0}
                  className="w-1/2 flex items-center justify-center rounded bg-black py-2.5 text-xs font-semibold text-white hover:bg-gray-800 transition-colors font-sans disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : showEditModal ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
