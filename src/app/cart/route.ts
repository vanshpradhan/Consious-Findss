import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.redirect(new URL('/checkout', process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'));
}

export async function POST() {
  return NextResponse.redirect(new URL('/checkout', process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'), 303);
}
