import { NextRequest, NextResponse } from 'next/server';
import {
  getCartSession,
  saveCartSession,
  findProductByVariantId,
  getCartItemImageUrl,
} from '@/lib/cartHelper';

export async function POST(request: NextRequest) {
  try {
    let body: any = {};
    const contentType = request.headers.get('content-type') || '';
    
    if (contentType.includes('application/json')) {
      body = await request.json();
    } else {
      const formData = await request.formData();
      body.id = formData.get('id');
      body.quantity = formData.get('quantity');
    }
    
    const variantId = parseInt(body.id);
    const quantity = parseInt(body.quantity || '1');
    
    if (isNaN(variantId)) {
      return NextResponse.json({ status: 400, message: 'Invalid variant ID' }, { status: 400 });
    }
    
    const cart = await getCartSession();
    const found = findProductByVariantId(variantId);
    
    if (!found) {
      return NextResponse.json({ status: 404, message: 'Product variant not found' }, { status: 404 });
    }
    
    const { product, variant } = found;
    
    // Check if variant already exists in cart
    let cartItem = cart.items.find(item => item.variant_id === variantId);
    
    if (cartItem) {
      cartItem.quantity += quantity;
      cartItem.line_price = cartItem.price * cartItem.quantity;
      cartItem.original_line_price = cartItem.line_price;
    } else {
      const priceInCents = variant.price; // in cents (e.g. 79800)
      
      cartItem = {
        id: variant.id,
        properties: {},
        quantity: quantity,
        variant_id: variant.id,
        key: `${variant.id}:${Math.random().toString(36).substring(2, 6)}`,
        title: `${product.title} - ${variant.name}`,
        price: priceInCents,
        original_price: priceInCents,
        discounted_price: priceInCents,
        line_price: priceInCents * quantity,
        original_line_price: priceInCents * quantity,
        total_discount: 0,
        discounts: [],
        sku: variant.sku,
        grams: 0,
        vendor: product.vendor || 'Concious Finds Store',
        product_id: product.id,
        gift_card: false,
        url: `/products/${product.handle}`,
        image: getCartItemImageUrl(product),
        handle: product.handle,
        requires_shipping: true,
        product_title: product.title,
        product_description: product.description,
        variant_title: variant.name === product.title ? '' : variant.name,
        variant_options: variant.public_title ? [variant.public_title] : []
      };
      
      cart.items.push(cartItem);
    }
    
    await saveCartSession(cart);
    return NextResponse.json(cartItem);
  } catch (err: any) {
    return NextResponse.json({ status: 500, message: err.message }, { status: 500 });
  }
}
