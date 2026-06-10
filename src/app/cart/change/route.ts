import { NextRequest, NextResponse } from 'next/server';
import { getCartSession, saveCartSession } from '@/lib/cartHelper';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const cart = await getCartSession();
    
    if (body.id !== undefined || body.line !== undefined) {
      const quantity = parseInt(body.quantity);
      let itemIndex = -1;
      
      if (body.id !== undefined) {
        const id = parseInt(body.id);
        itemIndex = cart.items.findIndex(item => item.variant_id === id || item.id === id);
      } else if (body.line !== undefined) {
        const line = parseInt(body.line) - 1; // 1-indexed in Shopify
        if (line >= 0 && line < cart.items.length) {
          itemIndex = line;
        }
      }
      
      if (itemIndex > -1) {
        if (isNaN(quantity) || quantity <= 0) {
          cart.items.splice(itemIndex, 1);
        } else {
          const item = cart.items[itemIndex];
          item.quantity = quantity;
          item.line_price = item.price * quantity;
          item.original_line_price = item.line_price;
        }
      }
    } else if (body.updates) {
      const updates = body.updates;
      if (typeof updates === 'object') {
        for (const id in updates) {
          const qty = parseInt(updates[id]);
          const item = cart.items.find(item => item.variant_id === parseInt(id) || item.id === parseInt(id));
          if (item) {
            if (qty <= 0) {
              cart.items = cart.items.filter(i => i.variant_id !== item.variant_id);
            } else {
              item.quantity = qty;
              item.line_price = item.price * qty;
              item.original_line_price = item.line_price;
            }
          }
        }
      }
    }
    
    await saveCartSession(cart);
    return NextResponse.json(cart);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
