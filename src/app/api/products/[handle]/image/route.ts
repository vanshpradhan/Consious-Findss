import { getProductImageData } from '@/lib/cartHelper';

interface RouteParams {
  params: Promise<{ handle: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { handle } = await params;
  const image = getProductImageData(handle);

  if (!image) {
    return new Response('Image not found', { status: 404 });
  }

  return new Response(new Uint8Array(image.data), {
    headers: {
      'Content-Type': image.contentType,
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
