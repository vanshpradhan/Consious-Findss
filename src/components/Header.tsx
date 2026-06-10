'use client';

import React, { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { getCustomerSession } from '@/lib/customerAccount';
import CartDrawer from './CartDrawer';

export default function Header() {
  const { cartCount, setIsCartOpen } = useCart();
  const [profile, setProfile] = useState<any>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    try {
      const p = getCustomerSession();
      setProfile(p);
    } catch (e) {
      setProfile(null);
    }
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-gray-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Mobile menu button */}
            <div className="flex sm:hidden">
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-md p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-500 outline-none"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                  {isMobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                  )}
                </svg>
              </button>
            </div>

            {/* Logo */}
            <div className="flex flex-1 justify-center sm:justify-start">
              <a href="/" className="text-xl font-bold font-serif tracking-wider text-gray-900">
                CONCIOUS FINDS
              </a>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden sm:flex space-x-8">
              <a href="/" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors font-sans">
                Home
              </a>
              <a href="/collections/all" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors font-sans">
                Shop All
              </a>
              <a href="/collections/dresses" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors font-sans">
                Dresses
              </a>
              <a href="/collections/tops" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors font-sans">
                Tops
              </a>
              <a href="/collections/rompers" className="text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors font-sans">
                Rompers
              </a>
            </nav>

            {/* Cart Icon */}
            <div className="flex items-center">
              {/* Account link */}
              <a
                href="/account"
                className="mr-4 text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors font-sans"
                title={profile ? `Signed in as ${profile.email}` : 'Account'}
              >
                {profile ? profile.name.split(' ')[0] : 'Account'}
              </a>
              <button
                type="button"
                className="group relative -m-2 flex items-center p-2 text-gray-500 hover:text-gray-700 outline-none"
                onClick={() => setIsCartOpen(true)}
              >
                <svg className="h-6 w-6 flex-shrink-0 text-gray-400 group-hover:text-gray-500" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute top-1.5 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-black text-[9px] font-medium text-white font-sans">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {isMobileMenuOpen && (
          <div className="sm:hidden border-t border-gray-100 bg-white px-4 py-2 space-y-1">
            <a href="/" className="block rounded-md px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 font-sans">
              Home
            </a>
            <a href="/collections/all" className="block rounded-md px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 font-sans">
              Shop All
            </a>
            <a href="/collections/dresses" className="block rounded-md px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 font-sans">
              Dresses
            </a>
            <a href="/collections/tops" className="block rounded-md px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 font-sans">
              Tops
            </a>
            <a href="/collections/rompers" className="block rounded-md px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 hover:text-gray-900 font-sans">
              Rompers
            </a>
          </div>
        )}
      </header>

      {/* Cart Slider Drawer */}
      <CartDrawer />
    </>
  );
}
