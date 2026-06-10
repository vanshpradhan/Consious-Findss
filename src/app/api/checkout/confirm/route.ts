import { NextResponse } from 'next/server';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

export async function POST(req: Request) {
  try {
    const { items, customer_name, customer_email, total_amount, payment_id, order_id } = await req.json();

    if (!items || items.length === 0) {
      return NextResponse.json({ message: 'Cart items are missing' }, { status: 400 });
    }

    if (isSupabaseConfigured) {
      // 1. Finalize orders and decrement stock in Supabase
      for (const item of items) {
        // Fetch current stock
        const { data: prod, error: fetchErr } = await supabase
          .from('products')
          .select('stock, name')
          .eq('id', item.id)
          .single();

        if (fetchErr || !prod) {
          return NextResponse.json({ message: `Product ID ${item.id} not found` }, { status: 404 });
        }

        const newStock = Math.max(0, prod.stock - item.quantity);

        // Update stock
        const { error: updateErr } = await supabase
          .from('products')
          .update({ stock: newStock })
          .eq('id', item.id);

        if (updateErr) {
          throw new Error(`Failed to update stock for ${prod.name}`);
        }
      }

      // 2. Insert order log in Supabase
      const { error: orderErr } = await supabase
        .from('orders')
        .insert({
          customer_name,
          customer_email,
          items: items.map((i: any) => ({
            product_id: i.id,
            quantity: i.quantity,
            name: i.title,
            price: i.price / 100
          })),
          total_amount,
          payment_status: 'paid',
          payment_id: payment_id || `mock_pay_${Date.now()}`,
          order_id: order_id || `mock_ord_${Date.now()}`,
        });

      if (orderErr) throw orderErr;

    } else {
      // Offline fallback: write to local logs if required, but Supabase is preferred
      console.log('Sandbox checkout confirmed: decrementing local state.');
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Checkout confirmation failed:', err);
    return NextResponse.json(
      { message: err.message || 'Confirmation failed' },
      { status: 500 }
    );
  }
}
