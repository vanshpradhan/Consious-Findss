'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import AdminNav from '@/components/AdminNav';

interface DashboardStats {
  totalProducts: number;
  totalCategories: number;
  totalOrders: number;
  lowStockCount: number;
}

interface Product {
  id: string;
  name: string;
  stock: number;
  price: number;
  created_at: string;
}

interface Order {
  id: string;
  customer_name: string;
  total_amount: number;
  payment_status: string;
  created_at: string;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>({
    totalProducts: 0,
    totalCategories: 0,
    totalOrders: 0,
    lowStockCount: 0,
  });
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [recentProducts, setRecentProducts] = useState<Product[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthChecking, setIsAuthChecking] = useState(true);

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

  // Load Dashboard Data
  useEffect(() => {
    if (isAuthChecking) return;

    async function loadDashboardData() {
      try {
        if (isSupabaseConfigured) {
          // 1. Fetch counts
          const { count: prodCount, error: prodErr } = await supabase
            .from('products')
            .select('*', { count: 'exact', head: true });
          if (prodErr) throw prodErr;

          const { count: catCount, error: catErr } = await supabase
            .from('categories')
            .select('*', { count: 'exact', head: true });
          if (catErr) throw catErr;

          const { count: orderCount, error: orderErr } = await supabase
            .from('orders')
            .select('*', { count: 'exact', head: true });
          if (orderErr) throw orderErr;

          // 2. Low stock count and products
          const { data: lowStockData, error: lowErr } = await supabase
            .from('products')
            .select('*')
            .lt('stock', 5)
            .order('stock', { ascending: true })
            .limit(10);
          if (lowErr) throw lowErr;

          // 3. Recent products
          const { data: recentProdData, error: recProdErr } = await supabase
            .from('products')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(5);
          if (recProdErr) throw recProdErr;

          // 4. Recent orders
          const { data: recentOrderData, error: recOrderErr } = await supabase
            .from('orders')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(5);
          if (recOrderErr) throw recOrderErr;

          setStats({
            totalProducts: prodCount || 0,
            totalCategories: catCount || 0,
            totalOrders: orderCount || 0,
            lowStockCount: lowStockData?.length || 0,
          });
          setLowStockProducts(lowStockData || []);
          setRecentProducts(recentProdData || []);
          setRecentOrders(recentOrderData || []);

        } else {
          // Mock sandbox data
          const pRes = await fetch('/api/admin/products');
          const pData = await pRes.json();
          const cRes = await fetch('/api/admin/categories');
          const cData = await cRes.json();

          const mockLowStock = pData.filter((p: any) => p.stock < 5) || [];
          const mockRecent = pData.slice(0, 5) || [];
          const mockOrders = [
            {
              id: 'ord_mock1',
              customer_name: 'Vansh Sharma',
              total_amount: 2394.00,
              payment_status: 'paid',
              created_at: new Date().toISOString()
            },
            {
              id: 'ord_mock2',
              customer_name: 'Jane Doe',
              total_amount: 798.00,
              payment_status: 'paid',
              created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
            }
          ];

          setStats({
            totalProducts: pData.length,
            totalCategories: cData.length,
            totalOrders: mockOrders.length,
            lowStockCount: mockLowStock.length,
          });
          setLowStockProducts(mockLowStock);
          setRecentProducts(mockRecent);
          setRecentOrders(mockOrders);
        }
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, [isAuthChecking]);

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('mock_admin_session');
    }
    router.push('/admin/login');
  };

  if (isAuthChecking || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-500 font-sans">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col admin-page-root">
      {/* Admin Nav */}
      <AdminNav />

      {/* Main Content */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-6 py-10 space-y-8">
        
        {/* Header Section */}
        <div>
          <h1 className="text-2xl font-bold font-serif text-gray-900">Admin Overview</h1>
          <p className="text-xs text-gray-500 font-sans mt-1">Real-time statistics & business diagnostics</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 border border-gray-100 rounded-lg shadow-sm">
            <span className="text-xs font-semibold text-gray-400 uppercase font-sans block">Total Products</span>
            <span className="text-3xl font-bold font-serif text-gray-900 mt-2 block">{stats.totalProducts}</span>
          </div>

          <div className="bg-white p-6 border border-gray-100 rounded-lg shadow-sm">
            <span className="text-xs font-semibold text-gray-400 uppercase font-sans block">Categories Cataloged</span>
            <span className="text-3xl font-bold font-serif text-gray-900 mt-2 block">{stats.totalCategories}</span>
          </div>

          <div className="bg-white p-6 border border-gray-100 rounded-lg shadow-sm">
            <span className="text-xs font-semibold text-gray-400 uppercase font-sans block">Total Orders</span>
            <span className="text-3xl font-bold font-serif text-gray-900 mt-2 block">{stats.totalOrders}</span>
          </div>

          <div className="bg-white p-6 border border-gray-100 rounded-lg shadow-sm border-l-4 border-l-amber-500">
            <span className="text-xs font-semibold text-gray-400 uppercase font-sans block">Low Stock Alert</span>
            <span className="text-3xl font-bold font-serif text-amber-600 mt-2 block">{stats.lowStockCount} items</span>
          </div>
        </div>

        {/* Core Layout Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* Low Stock Warning Panel */}
          <section className="bg-white border border-gray-100 rounded-lg shadow-sm p-6">
            <h2 className="text-base font-bold font-serif text-gray-900 border-b border-gray-100 pb-3 mb-4 flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse"></span>
              Low Inventory Alerts (Threshold &lt; 5)
            </h2>
            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-gray-500 font-sans py-8 text-center">✓ All products are adequately stocked.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {lowStockProducts.map(prod => (
                  <div key={prod.id} className="py-3 flex justify-between items-center text-sm font-sans">
                    <div>
                      <span className="font-semibold text-gray-900 block">{prod.name}</span>
                      <span className="text-[10px] text-gray-400 font-mono">ID: {prod.id}</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-semibold block ${prod.stock === 0 ? 'text-red-600' : 'text-amber-600'}`}>
                        {prod.stock === 0 ? 'OUT OF STOCK' : `${prod.stock} left`}
                      </span>
                      <a href="/admin/products" className="text-[10px] text-black hover:underline font-semibold mt-0.5 block">Restock</a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Orders / Activities */}
          <section className="bg-white border border-gray-100 rounded-lg shadow-sm p-6">
            <h2 className="text-base font-bold font-serif text-gray-900 border-b border-gray-100 pb-3 mb-4">
              Latest Activity Feed
            </h2>
            {recentOrders.length === 0 ? (
              <p className="text-xs text-gray-500 font-sans py-8 text-center">No recent orders recorded.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentOrders.map(order => (
                  <div key={order.id} className="py-3 flex justify-between items-center text-sm font-sans">
                    <div>
                      <span className="font-semibold text-gray-900 block">New Order #{order.id.substring(0, 8)}...</span>
                      <span className="text-xs text-gray-500 mt-0.5 block">By {order.customer_name}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-gray-900 block">Rs. {order.total_amount.toFixed(2)}</span>
                      <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.2 text-[10px] font-bold text-green-700 border border-green-200 mt-0.5">
                        {order.payment_status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Recently Added Products List */}
        <section className="bg-white border border-gray-100 rounded-lg shadow-sm p-6">
          <h2 className="text-base font-bold font-serif text-gray-900 border-b border-gray-100 pb-3 mb-4">
            Recently Cataloged Products
          </h2>
          {recentProducts.length === 0 ? (
            <p className="text-xs text-gray-500 font-sans py-8 text-center">No products cataloged yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {recentProducts.map(prod => (
                <div key={prod.id} className="border border-gray-100 rounded p-4 font-sans text-xs bg-gray-50/50 hover:bg-white transition-colors hover:shadow-sm">
                  <span className="font-semibold text-gray-900 block truncate leading-tight mb-1">{prod.name}</span>
                  <span className="text-gray-500 block">Price: Rs. {prod.price.toFixed(2)}</span>
                  <span className="text-gray-400 block mt-0.5">Stock: {prod.stock} units</span>
                  <span className="text-[10px] text-gray-400 block mt-2 font-mono">Added: {new Date(prod.created_at).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}
