'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getLocalOrders, LocalOrder } from '@/lib/customerAccount';

export default function AccountPage() {
  const router = useRouter();
  const { user, loading, signOut, updateProfile } = useAuth();
  
  // Orders state
  const [orders, setOrders] = useState<LocalOrder[]>([]);
  
  // Edit Profile States
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');

  // Subscribe to auth state changes
  useEffect(() => {
    if (!loading) {
      if (user) {
        setEditName(user.full_name || '');
        setEditPhone(user.phone || '');
        
        // Filter orders by customer email
        const allOrders = getLocalOrders();
        const userOrders = allOrders.filter(
          (o) => o.customerEmail.toLowerCase() === user.email.toLowerCase()
        );
        setOrders(userOrders);
      } else {
        // User not logged in, redirect to login
        router.push('/account/login');
      }
    }
  }, [user, loading, router]);

  const handleSignOut = async () => {
    try {
      await signOut();
      router.push('/account/login');
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    
    setUpdateError('');
    setUpdateSuccess('');
    
    if (!editName.trim()) {
      setUpdateError('Name cannot be empty.');
      return;
    }

    setIsUpdating(true);
    try {
      await updateProfile({
        full_name: editName.trim(),
        phone: editPhone.trim()
      });
      setUpdateSuccess('Profile updated successfully!');
    } catch (err: any) {
      setUpdateError(err.message || 'Failed to update profile.');
    } finally {
      setIsUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,244,225,0.96),_rgba(245,240,230,0.9)_45%,_#f5efe6_100%)] flex items-center justify-center text-black font-semibold">
        <div className="text-center space-y-4">
          <svg className="animate-spin h-10 w-10 text-black mx-auto" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <p className="text-sm tracking-wider uppercase font-bold text-stone-600">Verifying customer session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null; // Redirect is handled by useEffect
  }

  // Format last login timestamp
  let formattedLastLogin = 'Never';
  if (user.updated_at) {
    try {
      formattedLastLogin = new Date(user.updated_at).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
    } catch (e) {
      formattedLastLogin = user.updated_at;
    }
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(255,244,225,0.96),_rgba(245,240,230,0.9)_45%,_#f5efe6_100%)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 lg:flex-row">
        
        {/* Left Side: Profile Card & Update Settings */}
        <div className="w-full flex flex-col gap-6 lg:max-w-md">
          
          {/* Profile Details Container */}
          <section className="rounded-3xl border border-black/20 bg-white dark:bg-white text-black dark:text-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.08)] backdrop-blur md:p-8">
            <div className="flex items-center gap-4">
              <img 
                src={user.avatar_url} 
                alt="Profile Avatar" 
                className="h-16 w-16 rounded-full border-2 border-stone-300 object-cover bg-stone-100"
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-stone-500">Storefront Customer</p>
                <h2 className="text-2xl font-bold tracking-tight text-black dark:text-black leading-tight">
                  {user.full_name}
                </h2>
                <p className="text-sm text-stone-600 font-medium">{user.email}</p>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-stone-200 space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-500 font-semibold">User UUID:</span>
                <span className="font-mono text-xs select-all bg-stone-100 px-2 py-0.5 rounded text-stone-700">{user.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 font-semibold">Last Active:</span>
                <span className="text-stone-700 font-bold">{formattedLastLogin}</span>
              </div>
              {user.phone && (
                <div className="flex justify-between">
                  <span className="text-stone-500 font-semibold">Phone:</span>
                  <span className="text-stone-700 font-bold">{user.phone}</span>
                </div>
              )}
            </div>

            <button
              onClick={handleSignOut}
              className="mt-8 w-full inline-flex items-center justify-center rounded-full bg-black dark:bg-black px-5 py-3 text-sm font-semibold text-white dark:text-white transition-colors hover:bg-stone-850 dark:hover:bg-stone-850 cursor-pointer"
            >
              Sign out
            </button>
          </section>

          {/* Account Settings Form (Update Profile) */}
          <section className="rounded-3xl border border-black/20 bg-white dark:bg-white text-black dark:text-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.08)] backdrop-blur md:p-8">
            <h3 className="text-lg font-bold text-black dark:text-black mb-4 uppercase tracking-[0.1em] border-b border-stone-200 pb-2">
              Account Settings
            </h3>
            
            {updateError && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800 font-semibold">
                ⚠️ {updateError}
              </div>
            )}
            {updateSuccess && (
              <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900 font-semibold">
                ✓ {updateSuccess}
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <label className="block space-y-1 text-xs text-black dark:text-black font-semibold">
                <span>Display Name</span>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-stone-400 bg-white text-black px-3.5 py-2.5 text-sm outline-none focus:border-black"
                />
              </label>

              <label className="block space-y-1 text-xs text-black dark:text-black font-semibold">
                <span>Phone Number</span>
                <input
                  type="tel"
                  placeholder="Optional phone number"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl border border-stone-400 bg-white text-black px-3.5 py-2.5 text-sm outline-none focus:border-black"
                />
              </label>

              <button
                type="submit"
                disabled={isUpdating}
                className="w-full inline-flex items-center justify-center rounded-full border border-stone-400 bg-white text-black py-2.5 text-xs font-semibold hover:bg-stone-50 disabled:opacity-50 cursor-pointer"
              >
                {isUpdating ? 'Saving...' : 'Save Settings'}
              </button>
            </form>
          </section>
        </div>

        {/* Right Side: Order History */}
        <section className="flex-1 rounded-3xl border border-black/20 bg-white dark:bg-white text-black dark:text-black p-6 shadow-[0_24px_80px_rgba(0,0,0,0.08)] backdrop-blur md:p-8">
          <div className="flex items-end justify-between gap-4 border-b border-stone-200 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-stone-500">Recent orders</p>
              <h2 className="mt-2 text-2xl font-bold text-black dark:text-black">Checkout history</h2>
            </div>
            <a href="/" className="text-xs font-bold uppercase tracking-wider text-black dark:text-black hover:underline">
              Continue shopping
            </a>
          </div>

          <div className="mt-6 space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-10 text-center text-sm text-stone-600 font-medium">
                No orders registered for <strong>{user.email}</strong> yet. <br />
                Place a checkout from the cart or checkout page and it will appear here.
              </div>
            ) : (
              orders.map((order) => (
                <article key={order.id} className="rounded-2xl border border-stone-200 bg-stone-50/50 p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-3 mb-3">
                    <div>
                      <p className="text-xs font-bold text-stone-500 uppercase tracking-wide">Order reference</p>
                      <p className="text-sm font-mono font-bold text-stone-900">{order.id}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold text-black dark:text-black">Rs. {order.total.toFixed(2)}</p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-stone-500 mt-0.5">
                        {new Date(order.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </div>
                  
                  <ul className="space-y-3">
                    {order.items.map((item) => (
                      <li key={`${order.id}-${item.id}`} className="flex items-center gap-3 text-sm text-black dark:text-black font-semibold">
                        <img 
                          src={item.image ? `/${item.image}` : '/cdn/shop/files/placeholder.png'} 
                          alt="" 
                          className="h-10 w-8 object-cover rounded bg-white border border-stone-200"
                        />
                        <div className="flex-grow">
                          <p className="leading-snug">{item.title}</p>
                          <p className="text-xs text-stone-500 font-semibold">{item.variant_name || 'Standard'}</p>
                        </div>
                        <div className="text-right">
                          <p>× {item.quantity}</p>
                          <p className="text-xs text-stone-500 font-medium">Rs. {(item.price * item.quantity).toFixed(2)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </div>
        </section>

      </div>
    </main>
  );
}