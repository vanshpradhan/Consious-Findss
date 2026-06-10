'use client';

import React, { useState } from 'react';
import { useCart } from '@/context/CartContext';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function CartDrawer() {
  const { cart, cartTotal, isCartOpen, setIsCartOpen, removeFromCart, updateQuantity, clearCart } = useCart();
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);

  if (!isCartOpen) return null;

  const handleCheckout = async () => {
    setIsCheckoutLoading(true);
    try {
      // 1. Call checkout API to create Razorpay Order
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart }),
      });

      const data = await res.json();

      if (data.isMock) {
        // Fallback checkout mock if credentials are not configured yet
        alert('=========================================\n  API Credentials Not Set Yet (Mock Checkout)\n  Order Total: Rs. ' + cartTotal.toFixed(2) + '\n  Simulating Razorpay payment success...\n=========================================');
        clearCart();
        setIsCartOpen(false);
        setIsCheckoutLoading(false);
        return;
      }

      if (!res.ok || !data.orderId) {
        throw new Error(data.message || 'Failed to create payment order');
      }

      // 2. Open Razorpay payment portal
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'Concious Finds Store',
        description: 'Store Purchase',
        order_id: data.orderId,
        handler: async function (response: any) {
          alert(`Payment Successful!\nPayment ID: ${response.razorpay_payment_id}\nOrder ID: ${response.razorpay_order_id}`);
          // Clear cart
          clearCart();
          setIsCartOpen(false);
        },
        prefill: {
          name: 'Guest Customer',
          email: 'customer@example.com',
        },
        theme: {
          color: '#171717',
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error(err);
      alert('Checkout error: ' + err.message);
    } finally {
      setIsCheckoutLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
      <div className="absolute inset-0 overflow-hidden">
        {/* Overlay */}
        <div 
          className="absolute inset-0 bg-black/40 transition-opacity" 
          onClick={() => setIsCartOpen(false)}
        ></div>

        <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
          <div className="pointer-events-auto w-screen max-w-md">
            <div className="flex h-full flex-col bg-white shadow-xl">
              {/* Header */}
              <div className="flex items-start justify-between px-6 py-5 border-b border-gray-100">
                <h2 className="text-lg font-medium text-gray-900 font-sans" id="slide-over-title">Shopping Cart</h2>
                <div className="ml-3 flex h-7 items-center">
                  <button 
                    type="button" 
                    className="relative -m-2 p-2 text-gray-400 hover:text-gray-500 outline-none"
                    onClick={() => setIsCartOpen(false)}
                  >
                    <span className="absolute -inset-0.5"></span>
                    <span className="sr-only">Close panel</span>
                    <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Items List */}
              <div className="flex-1 overflow-y-auto px-6 py-6">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center">
                    <svg className="h-16 w-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" strokeWidth="1" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                    </svg>
                    <p className="text-base text-gray-500 font-sans">Your cart is currently empty.</p>
                  </div>
                ) : (
                  <div className="flow-root">
                    <ul role="list" className="-my-6 divide-y divide-gray-100">
                      {cart.map((item) => (
                        <li key={item.id} className="flex py-6">
                          <div className="h-24 w-18 shrink-0 overflow-hidden rounded-md border border-gray-100 bg-gray-50">
                            <img 
                              src={item.image || '/cdn/shop/files/placeholder.png'} 
                              alt={item.title} 
                              className="h-full w-full object-cover object-center"
                            />
                          </div>

                          <div className="ml-4 flex flex-1 flex-col">
                            <div>
                              <div className="flex justify-between text-sm font-medium text-gray-900 font-sans">
                                <h3>
                                  <a href={`/products/${item.handle}`}>{item.title}</a>
                                </h3>
                                <p className="ml-4">Rs. {item.price.toFixed(2)}</p>
                              </div>
                              {item.variant_name && (
                                <p className="mt-1 text-xs text-gray-500 font-sans">{item.variant_name}</p>
                              )}
                            </div>
                            <div className="flex flex-1 items-end justify-between text-sm">
                              <div className="flex items-center border border-gray-200 rounded">
                                <button 
                                  className="px-2 py-1 hover:bg-gray-50 text-gray-500"
                                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                >-</button>
                                <span className="px-3 py-1 text-gray-900 font-sans">{item.quantity}</span>
                                <button 
                                  className="px-2 py-1 hover:bg-gray-50 text-gray-500"
                                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                >+</button>
                              </div>

                              <div className="flex">
                                <button 
                                  type="button" 
                                  className="font-medium text-red-600 hover:text-red-500 font-sans text-xs"
                                  onClick={() => removeFromCart(item.id)}
                                >Remove</button>
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Footer Checkout Summary */}
              {cart.length > 0 && (
                <div className="border-t border-gray-100 px-6 py-6 sm:px-6">
                  <div className="flex justify-between text-base font-medium text-gray-900 font-sans">
                    <p>Subtotal</p>
                    <p>Rs. {cartTotal.toFixed(2)}</p>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500 font-sans">Shipping and taxes calculated at checkout.</p>
                  <div className="mt-6">
                    <button
                      className="w-full flex items-center justify-center rounded-md border border-transparent bg-black px-6 py-3 text-base font-medium text-white shadow-sm hover:bg-gray-800 transition-colors font-sans outline-none disabled:opacity-50"
                      onClick={handleCheckout}
                      disabled={isCheckoutLoading}
                    >
                      {isCheckoutLoading ? 'Processing...' : 'Checkout with Razorpay'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
