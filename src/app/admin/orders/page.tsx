'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import AdminNav from '@/components/AdminNav';

interface Order {
  id: string;
  customer_name: string;
  customer_email: string;
  items: Array<{
    title: string;
    price: number;
    quantity: number;
  }>;
  total_amount: number;
  payment_status: string;
  payment_id: string | null;
  created_at: string;
}

export default function AdminOrdersPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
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

  // Load orders
  useEffect(() => {
    if (isAuthChecking) return;

    async function loadData() {
      try {
        if (isSupabaseConfigured) {
          const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
          if (error) throw error;
          setOrders(data || []);
        } else {
          // Mock orders list for offline sandbox testing
          const mockOrders: Order[] = [
            {
              id: 'ord_12345abcdef',
              customer_name: 'Vansh Sharma',
              customer_email: 'vansh@example.com',
              items: [
                { title: 'Abstract print design', price: 798.00, quantity: 1 },
                { title: 'Beaded top 6', price: 798.00, quantity: 2 }
              ],
              total_amount: 2394.00,
              payment_status: 'paid',
              payment_id: 'pay_98765qwerty',
              created_at: new Date().toISOString()
            },
            {
              id: 'ord_67890ghijkl',
              customer_name: 'Jane Doe',
              customer_email: 'jane@example.com',
              items: [
                { title: 'Black cotton linen dress', price: 798.00, quantity: 1 }
              ],
              total_amount: 798.00,
              payment_status: 'paid',
              payment_id: 'pay_11223zxcvbn',
              created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
            }
          ];
          setOrders(mockOrders);
        }
      } catch (err) {
        console.error('Error fetching orders:', err);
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
        <div className="mb-8">
          <h1 className="text-2xl font-bold font-serif text-gray-900">Orders Log</h1>
          <p className="text-xs text-gray-500 font-sans mt-1">Total: {orders.length} orders recorded</p>
        </div>

        {/* Orders Table */}
        <div className="bg-white border border-gray-100 rounded-lg overflow-hidden shadow-sm">
          {orders.length === 0 ? (
            <div className="text-center py-20 text-gray-500 font-sans">
              No orders recorded yet.
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-100 text-left">
              <thead className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">
                <tr>
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Items</th>
                  <th className="px-6 py-4">Total Amount</th>
                  <th className="px-6 py-4">Payment</th>
                  <th className="px-6 py-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm text-gray-700 font-sans">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-6 py-4 font-mono text-xs text-gray-950 font-bold">{order.id}</td>
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{order.customer_name}</div>
                      <div className="text-xs text-gray-400 font-mono mt-0.5">{order.customer_email}</div>
                    </td>
                    <td className="px-6 py-4 max-w-xs">
                      <ul className="list-disc pl-4 text-xs text-gray-500 space-y-0.5">
                        {order.items.map((item, idx) => (
                          <li key={idx}>
                            {item.title} (x{item.quantity})
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-6 py-4 font-semibold text-gray-900">
                      Rs. {order.total_amount.toFixed(2)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium font-sans ${
                        order.payment_status === 'paid' 
                          ? 'bg-green-50 text-green-700 border border-green-200' 
                          : 'bg-yellow-50 text-yellow-700 border border-yellow-200'
                      }`}>
                        {order.payment_status}
                      </span>
                      {order.payment_id && (
                        <div className="text-[10px] text-gray-400 font-mono mt-1">ID: {order.payment_id}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-400 text-xs">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
