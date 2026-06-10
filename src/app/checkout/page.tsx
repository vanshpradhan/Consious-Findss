'use client';

import React, { useState, useEffect } from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

interface CartItem {
  id: number;
  title: string;
  price: number; // in cents
  quantity: number;
  image: string;
  handle: string;
}

interface Cart {
  total_price: number; // in cents
  item_count: number;
  items: CartItem[];
}

const checkoutStyles = `
  /* Force all text in checkout page to be black */
  .checkout-page-root,
  .checkout-page-root *,
  .checkout-page-root *:before,
  .checkout-page-root *:after {
    color: #000000 !important;
  }
  
  /* Preserve white text on elements with bg-black and/or text-white classes */
  .checkout-page-root .text-white,
  .checkout-page-root .text-white *,
  .checkout-page-root .admin-white-text,
  .checkout-page-root button.bg-black,
  .checkout-page-root button.bg-black *,
  .checkout-page-root a.bg-black,
  .checkout-page-root a.bg-black *,
  .checkout-page-root span.bg-black,
  .checkout-page-root span.bg-black * {
    color: #ffffff !important;
  }
  
  /* Force clean white background and black text on all input, select, and textarea elements in the checkout page to override theme/dark-mode styles */
  .checkout-page-root input:not([type="checkbox"]):not([type="radio"]),
  .checkout-page-root select,
  .checkout-page-root textarea {
    background-color: #ffffff !important;
    color: #000000 !important;
    border: 1px solid #d1d5db !important;
  }
`;

export default function CheckoutPage() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [phone, setPhone] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [success, setSuccess] = useState(false);

  // Fetch cart details on mount
  useEffect(() => {
    async function fetchCart() {
      try {
        const res = await fetch('/cart.js');
        const data = await res.json();
        setCart(data);
      } catch (err) {
        console.error('Error fetching cart:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchCart();
  }, []);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart || cart.items.length === 0) return;
    
    setIsProcessing(true);

    try {
      // 1. Create order on backend
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.items.map(i => ({ id: i.id, quantity: i.quantity }))
        })
      });

      const data = await res.json();

      if (data.isMock) {
        // Mock checkout success if Razorpay credentials are not configured yet
        alert('=========================================\n  API Credentials Not Set Yet (Mock Checkout)\n  Order Total: Rs. ' + (cart.total_price / 100).toFixed(2) + '\n  Simulating Razorpay payment success...\n=========================================');
        
        // Confirm order & deduct stock
        await fetch('/api/checkout/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: cart.items.map(i => ({ id: i.id, quantity: i.quantity, title: i.title, price: i.price })),
            customer_name: name,
            customer_email: email,
            total_amount: cart.total_price / 100,
            payment_id: `mock_pay_${Date.now()}`,
            order_id: `mock_ord_${Date.now()}`
          })
        });

        // Clear cart session
        await fetch('/cart/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ updates: {} })
        });
        
        setSuccess(true);
        setIsProcessing(false);
        return;
      }

      if (!res.ok || !data.orderId) {
        throw new Error(data.message || 'Order creation failed');
      }

      // 2. Open Razorpay Portal
      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: 'Concious Finds Store',
        description: 'Purchase Order',
        order_id: data.orderId,
        handler: async function (response: any) {
          alert(`Payment Successful!\nPayment ID: ${response.razorpay_payment_id}`);
          
          // Confirm order & deduct stock
          await fetch('/api/checkout/confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              items: cart.items.map(i => ({ id: i.id, quantity: i.quantity, title: i.title, price: i.price })),
              customer_name: name,
              customer_email: email,
              total_amount: cart.total_price / 100,
              payment_id: response.razorpay_payment_id,
              order_id: response.razorpay_order_id || data.orderId
            })
          });

          // Clear cart
          await fetch('/cart/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ updates: {} })
          });
          
          setSuccess(true);
        },
        prefill: {
          name: name,
          email: email,
          contact: phone,
        },
        theme: {
          color: '#171717',
        },
      };

      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (err: any) {
      console.error(err);
      alert('Checkout failed: ' + err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col min-h-screen checkout-page-root">
        <style dangerouslySetInnerHTML={{ __html: checkoutStyles }} />
        <Header />
        <div className="flex-grow flex items-center justify-center">
          <p className="text-gray-500 font-sans">Loading checkout...</p>
        </div>
        <Footer />
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex flex-col min-h-screen checkout-page-root">
        <style dangerouslySetInnerHTML={{ __html: checkoutStyles }} />
        <Header />
        <div className="flex-grow flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="h-16 w-16 bg-black text-white flex items-center justify-center rounded-full mb-6 text-2xl font-bold">✓</div>
          <h1 className="text-3xl font-serif text-gray-900">Thank You for Your Order!</h1>
          <p className="text-sm text-gray-500 font-sans mt-2 max-w-sm">
            Your payment was completed successfully. We will send you an email confirmation shortly.
          </p>
          <a href="/" className="mt-8 rounded-md bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-gray-800 transition-colors font-sans">
            Continue Shopping
          </a>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 checkout-page-root">
      <style dangerouslySetInnerHTML={{ __html: checkoutStyles }} />
      <Header />
      
      <main className="flex-grow max-w-7xl mx-auto w-full px-4 py-8 sm:px-6 lg:px-8">
        <div className="lg:grid lg:grid-cols-12 lg:gap-x-12">
          {/* Form */}
          <div className="lg:col-span-7 bg-white p-6 rounded-lg border border-gray-100 shadow-sm">
            <h2 className="text-lg font-medium text-gray-900 font-sans border-b border-gray-100 pb-4">
              Shipping & Contact Information
            </h2>
            
            <form onSubmit={handlePay} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Email</label>
                <input 
                  type="email" 
                  required 
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Full Name</label>
                <input 
                  type="text" 
                  required 
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Address</label>
                <input 
                  type="text" 
                  required 
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">City</label>
                  <input 
                    type="text" 
                    required 
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Pin Code</label>
                  <input 
                    type="text" 
                    required 
                    value={pincode}
                    onChange={e => setPincode(e.target.value)}
                    className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider font-sans">Phone Number</label>
                <input 
                  type="tel" 
                  required 
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="mt-1 w-full border border-gray-200 rounded px-3 py-2 text-sm font-sans outline-none focus:border-black"
                />
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={isProcessing || !cart || cart.items.length === 0}
                  className="w-full flex items-center justify-center rounded-md border border-transparent bg-black px-6 py-3 text-base font-medium text-white shadow-sm hover:bg-gray-800 transition-colors font-sans outline-none disabled:opacity-50"
                >
                  {isProcessing ? 'Processing Payment...' : `Pay Rs. ${(cart ? cart.total_price / 100 : 0).toFixed(2)}`}
                </button>
              </div>
            </form>
          </div>

          {/* Order Summary */}
          <div className="mt-8 lg:mt-0 lg:col-span-5 bg-white p-6 rounded-lg border border-gray-100 shadow-sm h-fit">
            <h2 className="text-lg font-medium text-gray-900 font-sans border-b border-gray-100 pb-4">
              Order Summary
            </h2>

            {!cart || cart.items.length === 0 ? (
              <p className="text-sm text-gray-500 font-sans mt-4">Your cart is empty.</p>
            ) : (
              <div className="mt-6 space-y-4">
                <ul className="divide-y divide-gray-100 -my-4">
                  {cart.items.map((item) => (
                    <li key={item.id} className="flex py-4">
                      <div className="h-16 w-12 shrink-0 overflow-hidden rounded border border-gray-100">
                        <img 
                          src={item.image} 
                          alt={item.title} 
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="ml-4 flex-1">
                        <div className="flex justify-between text-sm font-medium text-gray-900 font-sans">
                          <h3>{item.title}</h3>
                          <p>Rs. {((item.price / 100) * item.quantity).toFixed(2)}</p>
                        </div>
                        <p className="text-xs text-gray-500 font-sans mt-1">Qty: {item.quantity}</p>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-gray-100 pt-4 flex justify-between text-base font-semibold text-gray-900 font-sans">
                  <p>Total</p>
                  <p>Rs. {(cart.total_price / 100).toFixed(2)}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
