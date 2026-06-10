'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // If already logged in, redirect to products dashboard
  useEffect(() => {
    const checkSession = async () => {
      if (isSupabaseConfigured) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          const { data: roleData } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', session.user.id)
            .single();
          if (roleData?.role === 'admin') {
            router.push('/admin/products');
          } else {
            await supabase.auth.signOut();
          }
        }
      } else {
        const mockSession = localStorage.getItem('mock_admin_session');
        if (mockSession) {
          router.push('/admin/products');
        }
      }
    };
    checkSession();
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    try {
      if (isSupabaseConfigured) {
        // Live login
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          throw new Error(error.message);
        }
        
        // Retrieve and check user role
        if (data?.user) {
          const { data: roleData, error: roleError } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', data.user.id)
            .single();

          if (roleError || !roleData || roleData.role !== 'admin') {
            await supabase.auth.signOut();
            throw new Error('Access denied. You do not have administrator privileges.');
          }
        }
        
        router.push('/admin/products');
      } else {
        // Mock login fallback
        if (email === 'admin@conciousfinds.com' && password === 'admin') {
          localStorage.setItem('mock_admin_session', 'true');
          router.push('/admin/products');
        } else {
          throw new Error('Invalid email or password. Use: admin@conciousfinds.com / admin for offline testing.');
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 admin-page-root">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <a href="/" className="text-2xl font-bold font-serif tracking-wider text-gray-900">
          CONCIOUS FINDS
        </a>
        <h2 className="mt-6 text-xl font-bold text-gray-900 font-sans tracking-wide">
          Admin Portal Login
        </h2>
        {!isSupabaseConfigured && (
          <p className="mt-2 text-xs text-amber-600 font-sans bg-amber-50 border border-amber-200 rounded p-2 max-w-xs mx-auto">
            Offline Mode: Log in using <br />
            <strong>admin@conciousfinds.com</strong> / <strong>admin</strong>
          </p>
        )}
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-100">
          <form className="space-y-6" onSubmit={handleLogin}>
            {errorMsg && (
              <div className="rounded-md bg-red-50 p-4 border border-red-200">
                <p className="text-xs text-red-700 font-sans">{errorMsg}</p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center rounded-md border border-transparent bg-black px-6 py-3 text-base font-medium text-white shadow-sm hover:bg-gray-800 transition-colors font-sans outline-none disabled:opacity-50"
              >
                {isLoading ? 'Signing In...' : 'Sign In'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
