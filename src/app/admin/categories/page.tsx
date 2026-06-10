'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import AdminNav from '@/components/AdminNav';

interface Category {
  id: string;
  name: string;
  handle: string;
  description?: string;
  banner_image?: string;
  thumbnail?: string;
  display_order: number;
  is_active: boolean;
}

export default function AdminCategoriesPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Form states
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Drag and Drop State
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  // Edit Category states
  const [showEditModal, setShowEditModal] = useState(false);
  const [editCategory, setEditCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editThumbnailFile, setEditThumbnailFile] = useState<File | null>(null);
  const [editBannerFile, setEditBannerFile] = useState<File | null>(null);
  const [editIsActive, setEditIsActive] = useState(true);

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

  // Load categories
  useEffect(() => {
    if (isAuthChecking) return;

    async function loadData() {
      try {
        if (isSupabaseConfigured) {
          const { data, error } = await supabase
            .from('categories')
            .select('*')
            .order('display_order', { ascending: true });
          if (error) throw error;
          setCategories(data || []);
        } else {
          const res = await fetch('/api/admin/categories');
          const data = await res.json();
          // Sort mock data by display order
          const sorted = (data || []).sort((a: Category, b: Category) => a.display_order - b.display_order);
          setCategories(sorted);
        }
      } catch (err) {
        console.error('Error fetching categories:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [isAuthChecking]);

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('mock_admin_session');
    }
    router.push('/admin/login');
  };

  const uploadImage = async (file: File, folder: string) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = `${folder}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('category-images')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('category-images')
      .getPublicUrl(filePath);

    return publicUrl;
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);

    try {
      const handle = name.trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      const id = isSupabaseConfigured ? undefined : Date.now().toString();

      let thumbnailUrl = 'cdn/shop/files/placeholder.png';
      let bannerUrl = 'cdn/shop/files/placeholder.png';

      const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
      });

      // Upload files if present
      if (isSupabaseConfigured) {
        if (thumbnailFile) {
          thumbnailUrl = await uploadImage(thumbnailFile, 'thumbnails');
        }
        if (bannerFile) {
          bannerUrl = await uploadImage(bannerFile, 'banners');
        }
      } else {
        if (thumbnailFile) {
          thumbnailUrl = await toBase64(thumbnailFile);
        }
        if (bannerFile) {
          bannerUrl = await toBase64(bannerFile);
        }
      }

      const displayOrder = categories.length;

      const newCategory = {
        name: name.trim(),
        handle,
        thumbnail: thumbnailUrl,
        banner_image: bannerUrl,
        description: description.trim(),
        is_active: isActive,
        display_order: displayOrder
      };

      let savedCategory: Category;

      if (isSupabaseConfigured) {
        const { data, error } = await supabase
          .from('categories')
          .insert(newCategory)
          .select()
          .single();
        if (error) throw error;
        savedCategory = data;
      } else {
        const payload = { ...newCategory, id };
        const res = await fetch('/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Failed to save category locally');
        const resData = await res.json();
        savedCategory = resData.category;
      }

      setCategories([...categories, savedCategory]);
      alert('Category created successfully!');
      
      // Reset form
      setName('');
      setDescription('');
      setThumbnailFile(null);
      setBannerFile(null);
      setIsActive(true);
    } catch (err: any) {
      alert('Error creating category: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditModal = (cat: Category) => {
    setEditCategory(cat);
    setEditName(cat.name);
    setEditDescription(cat.description || '');
    setEditThumbnailFile(null);
    setEditBannerFile(null);
    setEditIsActive(cat.is_active);
    setShowEditModal(true);
  };

  const handleEditCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategory || !editName.trim()) return;
    setIsSubmitting(true);

    try {
      const handle = editName.trim().toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');

      let thumbnailUrl = editCategory.thumbnail || 'cdn/shop/files/placeholder.png';
      let bannerUrl = editCategory.banner_image || 'cdn/shop/files/placeholder.png';

      const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = error => reject(error);
      });

      if (isSupabaseConfigured) {
        if (editThumbnailFile) {
          thumbnailUrl = await uploadImage(editThumbnailFile, 'thumbnails');
        }
        if (editBannerFile) {
          bannerUrl = await uploadImage(editBannerFile, 'banners');
        }
      } else {
        if (editThumbnailFile) {
          thumbnailUrl = await toBase64(editThumbnailFile);
        }
        if (editBannerFile) {
          bannerUrl = await toBase64(editBannerFile);
        }
      }

      const updatedCategory = {
        id: editCategory.id,
        name: editName.trim(),
        handle,
        thumbnail: thumbnailUrl,
        banner_image: bannerUrl,
        description: editDescription.trim(),
        is_active: editIsActive,
        display_order: editCategory.display_order
      };

      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('categories')
          .update(updatedCategory)
          .eq('id', editCategory.id);
        if (error) throw error;
      } else {
        const res = await fetch('/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedCategory)
        });
        if (!res.ok) throw new Error('Failed to update category locally');
      }

      setCategories(categories.map(c => c.id === editCategory.id ? updatedCategory : c));
      alert('Category updated successfully!');
      setShowEditModal(false);
    } catch (err: any) {
      alert('Error updating category: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category? Products assigned to it will remain, but the category collection will no longer display.')) return;

    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.from('categories').delete().eq('id', id);
        if (error) throw error;
      } else {
        const res = await fetch(`/api/admin/categories?id=${id}`, {
          method: 'DELETE'
        });
        if (!res.ok) throw new Error('Failed to delete category locally');
      }

      setCategories(categories.filter(c => c.id !== id));
      alert('Category deleted successfully!');
    } catch (err: any) {
      alert('Delete failed: ' + err.message);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    const updatedStatus = !cat.is_active;
    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('categories')
          .update({ is_active: updatedStatus })
          .eq('id', cat.id);
        if (error) throw error;
      } else {
        await fetch('/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...cat, is_active: updatedStatus })
        });
      }
      setCategories(categories.map(c => c.id === cat.id ? { ...c, is_active: updatedStatus } : c));
    } catch (err: any) {
      alert('Failed to update active status: ' + err.message);
    }
  };

  // HTML5 Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;

    const list = [...categories];
    const draggedItem = list[draggedIdx];
    list.splice(draggedIdx, 1);
    list.splice(index, 0, draggedItem);
    
    setDraggedIdx(index);
    setCategories(list);
  };

  const handleDragEnd = async () => {
    setDraggedIdx(null);
    setIsSubmitting(true);
    try {
      const updates = categories.map((cat, idx) => ({
        id: cat.id,
        name: cat.name,
        handle: cat.handle,
        description: cat.description || '',
        banner_image: cat.banner_image || '',
        thumbnail: cat.thumbnail || '',
        is_active: cat.is_active,
        display_order: idx
      }));

      if (isSupabaseConfigured) {
        const { error } = await supabase.from('categories').upsert(updates);
        if (error) throw error;
      } else {
        for (const update of updates) {
          await fetch('/api/admin/categories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(update)
          });
        }
      }
    } catch (err: any) {
      console.error('Failed to save category order:', err);
      alert('Failed to save category order: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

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

      {/* Content Layout */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-6 py-10 flex flex-col lg:flex-row gap-8">
        
        {/* Left Form: Add Category */}
        <section className="w-full lg:max-w-md bg-white border border-gray-100 rounded-lg p-6 shadow-sm self-start">
          <h2 className="text-lg font-bold font-serif text-gray-900 mb-6 border-b border-gray-100 pb-3">
            Add New Category
          </h2>
          <form onSubmit={handleAddCategory} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Category Name</label>
              <input 
                type="text" 
                required 
                placeholder="e.g. Rompers, Dresses, Winter wear"
                value={name}
                onChange={e => setName(e.target.value)}
                className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Description</label>
              <textarea 
                rows={2}
                placeholder="Brief category description..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans mb-1">Thumbnail Image (Aspect 1:1)</label>
              <input 
                type="file" 
                accept="image/*"
                onChange={e => setThumbnailFile(e.target.files ? e.target.files[0] : null)}
                className="block w-full text-xs text-gray-500 font-sans file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans mb-1">Banner Image (Wide)</label>
              <input 
                type="file" 
                accept="image/*"
                onChange={e => setBannerFile(e.target.files ? e.target.files[0] : null)}
                className="block w-full text-xs text-gray-500 font-sans file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
              />
            </div>

            <div className="flex items-center gap-2 py-2">
              <input 
                type="checkbox" 
                id="is_active_check"
                checked={isActive}
                onChange={e => setIsActive(e.target.checked)}
                className="rounded border-gray-300 text-black focus:ring-black h-4 w-4"
              />
              <label htmlFor="is_active_check" className="text-xs font-semibold text-gray-700 uppercase tracking-wider font-sans cursor-pointer">
                Active & Visible
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center rounded bg-black py-2.5 text-xs font-semibold text-white hover:bg-gray-800 transition-colors font-sans disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Category'}
            </button>
          </form>
        </section>

        {/* Right Table: View Categories */}
        <section className="flex-grow bg-white border border-gray-100 rounded-lg overflow-hidden shadow-sm">
          <div className="p-6 border-b border-gray-100">
            <h1 className="text-xl font-bold font-serif text-gray-900">Manage Categories</h1>
            <p className="text-xs text-gray-500 font-sans mt-1">
              Drag rows to reorder. Maximum 6 active categories are shown on the homepage "Shop by Category" section based on order.
            </p>
          </div>

          {categories.length === 0 ? (
            <div className="text-center py-20 text-gray-500 font-sans">
              No categories created yet. Fill in the form on the left to add one!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100 text-left">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">
                  <tr>
                    <th className="px-4 py-4 w-12 text-center">Move</th>
                    <th className="px-6 py-4">Thumbnail</th>
                    <th className="px-6 py-4">Name</th>
                    <th className="px-6 py-4">Handle</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm text-gray-700 font-sans">
                  {categories.map((cat, idx) => (
                    <tr 
                      key={cat.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, idx)}
                      onDragOver={(e) => handleDragOver(e, idx)}
                      onDragEnd={handleDragEnd}
                      className={`hover:bg-gray-50/80 transition-colors ${draggedIdx === idx ? 'bg-gray-100 opacity-60' : ''}`}
                    >
                      <td className="px-4 py-4 text-center cursor-move text-gray-400 font-bold select-none text-base">
                        ☰
                      </td>
                      <td className="px-6 py-4">
                        <img 
                          src={cat.thumbnail ? (cat.thumbnail.startsWith('http') || cat.thumbnail.startsWith('/') ? cat.thumbnail : `/${cat.thumbnail}`) : '/cdn/shop/files/placeholder.png'} 
                          alt="" 
                          className="h-10 w-10 object-cover rounded bg-gray-50 border border-gray-100"
                        />
                      </td>
                      <td className="px-6 py-4 font-semibold text-gray-900">
                        {cat.name}
                        {cat.description && <p className="text-xs text-gray-400 font-normal font-sans mt-0.5 truncate max-w-xs">{cat.description}</p>}
                      </td>
                      <td className="px-6 py-4 text-gray-400 font-mono text-xs">/collections/{cat.handle}</td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => handleToggleActive(cat)}
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold font-sans border transition-all ${
                            cat.is_active 
                              ? 'bg-green-50 text-green-700 border-green-200' 
                              : 'bg-gray-50 text-gray-500 border-gray-200'
                          }`}
                        >
                          {cat.is_active ? 'Active' : 'Hidden'}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-3" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                          <button 
                            onClick={() => openEditModal(cat)}
                            className="text-xs text-black hover:underline font-semibold"
                            style={{ border: 'none', backgroundColor: 'transparent', cursor: 'pointer' }}
                          >
                            Edit
                          </button>
                          <button 
                            onClick={() => handleDeleteCategory(cat.id)}
                            className="text-xs text-red-600 hover:text-red-500 font-medium"
                            style={{ border: 'none', backgroundColor: 'transparent', cursor: 'pointer', color: '#dc2626' }}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </main>

      {/* Edit Category Modal */}
      {showEditModal && editCategory && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px'
          }}
        >
          <div 
            className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl border border-gray-100 flex flex-col"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              maxWidth: '448px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
              border: '1px solid #f3f4f6',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '90vh'
            }}
          >
            <div 
              className="flex justify-between items-center pb-4 border-b border-gray-100 mb-4"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '16px',
                borderBottom: '1px solid #f3f4f6',
                marginBottom: '16px'
              }}
            >
              <h2 className="text-lg font-bold font-serif text-gray-900" style={{ margin: 0, fontFamily: 'Playfair Display, serif', fontSize: '18px', fontWeight: 'bold' }}>Edit Category</h2>
              <button 
                onClick={() => setShowEditModal(false)}
                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
                style={{ border: 'none', backgroundColor: 'transparent', cursor: 'pointer', fontSize: '18px', color: '#9ca3af' }}
              >
                ✕
              </button>
            </div>
            
            <form onSubmit={handleEditCategory} className="space-y-4" style={{ display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto' }}>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans" style={{ fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category Name</label>
                <input 
                  type="text" 
                  required 
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans" style={{ fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Description</label>
                <textarea 
                  rows={2}
                  placeholder="Brief category description..."
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans mb-1" style={{ fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Thumbnail Image (Aspect 1:1)</label>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={e => setEditThumbnailFile(e.target.files ? e.target.files[0] : null)}
                  className="block w-full text-xs text-gray-500 font-sans file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
                />
                {editCategory.thumbnail && (
                  <div className="mt-2 flex items-center gap-2" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                    <span className="text-[10px] text-gray-400" style={{ fontSize: '10px', color: '#9ca3af' }}>Current Thumbnail:</span>
                    <img 
                      src={editCategory.thumbnail.startsWith('http') || editCategory.thumbnail.startsWith('/') ? editCategory.thumbnail : `/${editCategory.thumbnail}`} 
                      alt="" 
                      className="h-8 w-8 object-cover rounded bg-gray-50 border border-gray-100"
                      style={{ height: '32px', width: '32px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #f3f4f6' }}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans mb-1" style={{ fontSize: '11px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>Banner Image (Wide)</label>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={e => setEditBannerFile(e.target.files ? e.target.files[0] : null)}
                  className="block w-full text-xs text-gray-500 font-sans file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-100 file:text-gray-700 hover:file:bg-gray-200"
                />
                {editCategory.banner_image && (
                  <div className="mt-2 flex items-center gap-2" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
                    <span className="text-[10px] text-gray-400" style={{ fontSize: '10px', color: '#9ca3af' }}>Current Banner:</span>
                    <img 
                      src={editCategory.banner_image.startsWith('http') || editCategory.banner_image.startsWith('/') ? editCategory.banner_image : `/${editCategory.banner_image}`} 
                      alt="" 
                      className="h-6 w-12 object-cover rounded bg-gray-50 border border-gray-100"
                      style={{ height: '24px', width: '48px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #f3f4f6' }}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 py-2" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 0' }}>
                <input 
                  type="checkbox" 
                  id="edit_is_active_check"
                  checked={editIsActive}
                  onChange={e => setEditIsActive(e.target.checked)}
                  className="rounded border-gray-300 text-black focus:ring-black h-4 w-4"
                  style={{ cursor: 'pointer' }}
                />
                <label htmlFor="edit_is_active_check" className="text-xs font-semibold text-gray-700 uppercase tracking-wider font-sans cursor-pointer" style={{ fontSize: '12px', fontWeight: '600', color: '#374151', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer' }}>
                  Active & Visible
                </label>
              </div>

              <div className="pt-4 flex gap-4 border-t border-gray-100" style={{ display: 'flex', gap: '16px', paddingTop: '16px', borderTop: '1px solid #f3f4f6', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="w-1/2 flex items-center justify-center rounded border border-gray-200 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors font-sans"
                  style={{ width: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', border: '1px solid #e5e7eb', padding: '10px', fontSize: '12px', fontWeight: '600', color: '#374151', cursor: 'pointer', backgroundColor: 'transparent' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-1/2 flex items-center justify-center rounded bg-black py-2.5 text-xs font-semibold text-white hover:bg-gray-800 transition-colors font-sans disabled:opacity-50"
                  style={{ width: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '4px', border: 'none', padding: '10px', fontSize: '12px', fontWeight: '600', color: '#ffffff', cursor: 'pointer', backgroundColor: '#000000' }}
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
