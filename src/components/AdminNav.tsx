'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

export default function AdminNav() {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    } else {
      localStorage.removeItem('mock_admin_session');
    }
    router.push('/admin/login');
  };

  const navItems = [
    { label: 'Dashboard', href: '/admin' },
    { label: 'Products', href: '/admin/products' },
    { label: 'Categories', href: '/admin/categories' },
    { label: 'Orders', href: '/admin/orders' },
  ];

  return (
    <nav 
      className="bg-white border-b border-gray-100 py-4 px-6 flex justify-between items-center" 
      style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        backgroundColor: '#ffffff', 
        borderBottom: '1px solid #e5e7eb', 
        padding: '16px 24px' 
      }}
    >
      <div 
        className="flex items-center gap-6" 
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '24px' 
        }}
      >
        <span 
          className="text-base font-bold font-serif tracking-wider text-gray-900"
          style={{ 
            fontSize: '16px', 
            fontWeight: 'bold', 
            fontFamily: 'Playfair Display, Georgia, serif', 
            letterSpacing: '0.05em', 
            color: '#111827',
            marginRight: '8px'
          }}
        >
          CONCIOUS FINDS ADMIN
        </span>
        
        {/* Button Layer Tab Navigation */}
        <div 
          className="flex gap-2" 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '8px', 
            backgroundColor: '#f3f4f6', 
            padding: '4px', 
            borderRadius: '8px',
            border: '1px solid #e5e7eb'
          }}
        >
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                className={isActive ? "text-white admin-white-text" : ""}
                style={{
                  display: 'inline-block',
                  padding: '6px 16px',
                  borderRadius: '6px',
                  backgroundColor: isActive ? '#111827' : 'transparent',
                  fontWeight: isActive ? '600' : '500',
                  textDecoration: 'none',
                  fontSize: '12px',
                  fontFamily: 'Inter, system-ui, sans-serif',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  transition: 'all 0.2s ease',
                  border: 'none',
                  cursor: 'pointer'
                }}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </div>
      
      <button 
        onClick={handleLogout}
        className="text-xs font-medium text-red-600 hover:underline outline-none"
        style={{
          fontSize: '12px',
          fontWeight: '500',
          color: '#dc2626',
          border: 'none',
          backgroundColor: 'transparent',
          cursor: 'pointer',
          textDecoration: 'none',
          fontFamily: 'Inter, system-ui, sans-serif'
        }}
      >
        Logout
      </button>
    </nav>
  );
}
