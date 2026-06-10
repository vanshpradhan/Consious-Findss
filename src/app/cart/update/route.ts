import { NextRequest } from 'next/server';
import { POST as changePOST } from '../change/route';

export async function POST(request: NextRequest) {
  return changePOST(request);
}
