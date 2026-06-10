'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface CartItem {
  id: number; // variant_id
  product_id: number;
  title: string;
  price: number; // price in INR (e.g. 798.00)
  quantity: number;
  image: string;
  handle: string;
  variant_name: string;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  removeFromCart: (variantId: number) => void;
  updateQuantity: (variantId: number, quantity: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load cart from localStorage
  useEffect(() => {
    const storedCart = localStorage.getItem('panda_cart');
    if (storedCart) {
      try {
        setCart(JSON.parse(storedCart));
      } catch (e) {
        console.error('Failed to parse stored cart', e);
      }
    }
    setIsLoaded(true);
  }, []);

  // Save cart to localStorage
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('panda_cart', JSON.stringify(cart));
    }
  }, [cart, isLoaded]);

  // Listen for external add-to-cart events (legacy templates)
  useEffect(() => {
    function onExternalAdd(e: any) {
      try {
        const detail = e?.detail;
        if (!detail || !detail.id) return;
        const quantity = detail.quantity || 1;
        setCart((prevCart) => {
          const existingIndex = prevCart.findIndex((item) => item.id === detail.id);
          if (existingIndex > -1) {
            const updated = [...prevCart];
            updated[existingIndex].quantity += quantity;
            return updated;
          }
          const item = {
            id: detail.id,
            product_id: detail.product_id || detail.id,
            title: detail.title || detail.product_title || 'Product',
            price: (detail.price || 0) / 100,
            quantity: quantity,
            image: detail.image || '',
            handle: detail.handle || '',
            variant_name: detail.variant_name || detail.variant_title || '',
          } as CartItem;
          return [...prevCart, item];
        });
        setIsCartOpen(true);
      } catch (err) {
        console.error('Failed to handle external add event', err);
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('panda_cart:added', onExternalAdd as EventListener);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('panda_cart:added', onExternalAdd as EventListener);
      }
    };
  }, []);

  const addToCart = (newItem: Omit<CartItem, 'quantity'>, quantity: number = 1) => {
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.id === newItem.id);
      if (existingIndex > -1) {
        const updatedCart = [...prevCart];
        updatedCart[existingIndex].quantity += quantity;
        return updatedCart;
      }
      return [...prevCart, { ...newItem, quantity }];
    });
    setIsCartOpen(true); // Auto-open cart drawer on add
  };

  const removeFromCart = (variantId: number) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== variantId));
  };

  const updateQuantity = (variantId: number, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(variantId);
      return;
    }
    setCart((prevCart) =>
      prevCart.map((item) => (item.id === variantId ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setCart([]);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        cartTotal,
        isCartOpen,
        setIsCartOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
