import { NextResponse } from 'next/server';
import { getCartSession } from '@/lib/cartHelper';

export async function GET() {
  try {
    const cart = await getCartSession();
    return NextResponse.json(cart);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
