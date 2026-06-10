import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import fs from 'fs';
import path from 'path';

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

// Helper to check if credentials are set to default placeholders
const isRazorpayConfigured = 
  RAZORPAY_KEY_ID && 
  RAZORPAY_KEY_SECRET && 
  !RAZORPAY_KEY_ID.includes('your-razorpay');

// Fallback load product list for price calculation
function getProductPrice(variantId: number): number {
  try {
    const catalogPath = path.join(process.cwd(), 'products_catalog.json');
    if (fs.existsSync(catalogPath)) {
      const products = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      for (const product of products) {
        const variant = product.variants.find((v: any) => v.id === variantId);
        if (variant) {
          return variant.price / 100; // variants price is in cents (e.g. 79800 -> 798.00)
        }
      }
    }
  } catch (err) {
    console.error('Error reading catalog in API:', err);
  }
  return 0;
}

export async function POST(req: Request) {
  try {
    const { items } = await req.json();

    if (!items || items.length === 0) {
      return NextResponse.json({ message: 'Cart is empty' }, { status: 400 });
    }

    // 1. Calculate the secure total on the server side using the database price
    let totalInRupees = 0;
    for (const item of items) {
      const securePrice = getProductPrice(item.id);
      if (securePrice === 0) {
        return NextResponse.json({ message: `Product variant ID ${item.id} not found` }, { status: 404 });
      }
      totalInRupees += securePrice * item.quantity;
    }

    // 2. Check if Razorpay credentials are set up
    if (!isRazorpayConfigured) {
      // Return mock status so the frontend can mock payment success
      return NextResponse.json({ isMock: true });
    }

    // 3. Initialize Razorpay and create order
    const razorpay = new Razorpay({
      key_id: RAZORPAY_KEY_ID!,
      key_secret: RAZORPAY_KEY_SECRET!,
    });

    const amountInPaisa = Math.round(totalInRupees * 100);

    const order = await razorpay.orders.create({
      amount: amountInPaisa,
      currency: 'INR',
      receipt: `receipt_${Date.now()}`,
    });

    return NextResponse.json({
      orderId: order.id,
      keyId: RAZORPAY_KEY_ID,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err: any) {
    console.error('Razorpay Order creation failed:', err);
    return NextResponse.json(
      { message: err.message || 'Payment initiation failed' },
      { status: 500 }
    );
  }
}
