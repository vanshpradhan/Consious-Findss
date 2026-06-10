'use client';

import React, { useState } from 'react';
import { useCart } from '@/context/CartContext';

interface ProductDetailProps {
  product: {
    id: number;
    title: string;
    handle: string;
    description: string;
    category: string;
    price: number;
    currency: string;
    images: string[];
    variants: Array<{
      id: number;
      price: number;
      name: string;
      public_title: string | null;
      sku: string | null;
    }>;
  };
}

export default function ProductDetail({ product }: ProductDetailProps) {
  const { addToCart } = useCart();
  const [selectedVariant, setSelectedVariant] = useState(
    product.variants && product.variants.length > 0 ? product.variants[0] : null
  );
  const [selectedImage, setSelectedImage] = useState(
    product.images && product.images.length > 0 ? product.images[0] : ''
  );
  const [quantity, setQuantity] = useState(1);

  const handleAddToCart = async () => {
    if (!selectedVariant) return;

    // Try to sync with server-side cart first, fallback to local cart
    try {
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedVariant.id, quantity }),
      });

      if (res.ok) {
        const serverItem = await res.json();
        // Map server response (price in cents) into client cart shape
        addToCart({
          id: serverItem.variant_id || serverItem.id,
          product_id: serverItem.product_id || product.id,
          title: product.title,
          price: (serverItem.price || selectedVariant.price) / 100,
          image: serverItem.image || (selectedImage ? `/${selectedImage}` : ''),
          handle: product.handle,
          variant_name: serverItem.variant_title || (selectedVariant.name === product.title ? '' : selectedVariant.name),
        }, serverItem.quantity || quantity);
        return;
      }
    } catch (err) {
      // ignore and fallback to local cart
    }

    // Fallback: add to local cart context
    addToCart({
      id: selectedVariant.id,
      product_id: product.id,
      title: product.title,
      price: selectedVariant.price / 100, // convert cents to INR
      image: selectedImage ? `/${selectedImage}` : '',
      handle: product.handle,
      variant_name: selectedVariant.name === product.title ? '' : selectedVariant.name,
    }, quantity);
  };

  return (
    <div className="bg-white">
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 sm:py-24 lg:max-w-7xl lg:px-8">
        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
          {/* Image Gallery */}
          <div className="flex flex-col-reverse">
            {/* Thumbnail selector */}
            {product.images && product.images.length > 1 && (
              <div className="mx-auto mt-6 hidden w-full max-w-2xl sm:block lg:max-w-none">
                <div className="grid grid-cols-4 gap-6" aria-label="Images">
                  {product.images.map((imgUrl, index) => {
                    const fullUrl = `/${imgUrl}`;
                    const isSelected = selectedImage === imgUrl;
                    return (
                      <button
                        key={index}
                        onClick={() => setSelectedImage(imgUrl)}
                        className="relative flex h-24 cursor-pointer items-center justify-center rounded-md bg-white text-sm font-medium uppercase text-gray-900 outline-none hover:bg-gray-50 border border-gray-100"
                      >
                        <span className="sr-only">Image {index + 1}</span>
                        <span className="absolute inset-0 overflow-hidden rounded-md">
                          <img
                            src={fullUrl}
                            alt=""
                            className="h-full w-full object-cover object-center"
                          />
                        </span>
                        <span
                          className={`pointer-events-none absolute inset-0 rounded-md ring-2 ring-offset-2 transition-colors ${isSelected ? 'ring-black' : 'ring-transparent'
                            }`}
                          aria-hidden="true"
                        ></span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Main Display Image */}
            <div className="aspect-[3/4] w-full overflow-hidden rounded-lg bg-gray-50 border border-gray-100">
              <img
                src={selectedImage ? `/${selectedImage}` : '/cdn/shop/files/placeholder.png'}
                alt={product.title}
                className="h-full w-full object-cover object-center sm:rounded-lg"
              />
            </div>
          </div>

          {/* Product Info */}
          <div className="mt-10 px-4 sm:mt-16 sm:px-0 lg:mt-0">
            <span className="text-sm text-gray-400 font-sans tracking-wide uppercase">
              {product.category || 'Clothing'}
            </span>
            <h1 className="text-3xl font-bold font-serif tracking-tight text-gray-900 mt-2">
              {product.title}
            </h1>

            <div className="mt-3">
              <h2 className="sr-only">Product Information</h2>
              <p className="text-2xl font-bold text-gray-900 font-sans">
                Rs. {selectedVariant ? (selectedVariant.price / 100).toFixed(2) : product.price.toFixed(2)}
              </p>
            </div>

            {/* Product description */}
            <div className="mt-6">
              <h3 className="sr-only">Description</h3>
              <div
                className="space-y-6 text-base text-gray-500 font-sans leading-relaxed whitespace-pre-line"
                dangerouslySetInnerHTML={{ __html: product.description }}
              />
            </div>

            <div className="mt-6 border-t border-gray-100 pt-6">
              {/* Variant Picker */}
              {product.variants && product.variants.length > 1 && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-900 font-sans">Select Size/Variant</h3>
                  <div className="mt-2 grid grid-cols-4 gap-4">
                    {product.variants.map((v) => {
                      const isSelected = selectedVariant?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          onClick={() => setSelectedVariant(v)}
                          className={`border rounded-md px-3 py-2 text-sm font-medium font-sans transition-colors outline-none ${isSelected
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-gray-900 border-gray-200 hover:bg-gray-50'
                            }`}
                        >
                          {v.public_title || 'Default'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity Picker */}
              <div className="flex items-center gap-4 mb-6">
                <h3 className="text-sm font-medium text-gray-900 font-sans">Quantity</h3>
                <div className="flex items-center border border-gray-200 rounded">
                  <button
                    className="px-3 py-1 hover:bg-gray-50 text-gray-500 font-medium"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  >-</button>
                  <span className="px-4 py-1 text-gray-900 font-sans font-medium">{quantity}</span>
                  <button
                    className="px-3 py-1 hover:bg-gray-50 text-gray-500 font-medium"
                    onClick={() => setQuantity(quantity + 1)}
                  >+</button>
                </div>
              </div>

              {/* Add to Cart Button */}
              <div className="sm:flex-col1 mt-10 flex">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex max-w-xs flex-1 items-center justify-center rounded-md border border-transparent bg-black px-8 py-3 text-base font-medium text-white shadow-sm hover:bg-gray-800 transition-colors font-sans outline-none disabled:opacity-50"
                  disabled={!selectedVariant}
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
