import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { getProductByHandle } from '@/lib/supabaseClient';
import { buildProductPageMarkup } from '@/lib/productPageMarkup';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: Promise<{
    handle: string;
  }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { handle: rawHandle } = await params;
    const handle = rawHandle.replace('.html', '');
    const product = await getProductByHandle(handle);

    if (!product) {
      return new Response('Product not found', { status: 404 });
    }

    const templatePath = path.join(process.cwd(), 'src/templates/product_template.html');
    if (!fs.existsSync(templatePath)) {
      return new Response('Product page template not found', { status: 500 });
    }

    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    const $ = cheerio.load(templateHtml);

    // 1. Update Title and OpenGraph Meta Tags
    $('title').text(`${product.title} – Concious Finds Store`);
    $('meta[property="og:title"]').attr('content', product.title);
    $('meta[name="twitter:title"]').attr('content', product.title);
    
    $('meta[name="description"]').attr('content', product.description || product.title);
    $('meta[property="og:description"]').attr('content', product.description || product.title);
    $('meta[name="twitter:description"]').attr('content', product.description || product.title);
    
    $('meta[property="og:url"]').attr('content', `/products/${product.handle}`);
    $('meta[property="og:price:amount"]').attr('content', product.price.toFixed(2));

    const { searchParams } = new URL(request.url);
    const variantParam = searchParams.get('variant');
    const selectedVariantId = variantParam ? parseInt(variantParam, 10) : null;

    // 2. Replace broken legacy gallery/details with compact product page layout
    const productMarkup = buildProductPageMarkup(product, selectedVariantId);
    $('.product-information__grid[data-product-grid-content]').prepend(productMarkup);
    $('head').append('<link rel="stylesheet" href="/product-page.css" />');
    $('body').append('<script src="/custom-storefront.js" defer></script>');
    $('body').append('<script src="/product-page.js" defer></script>');

    let html = $.html();

    // 5. Replace price globally in the markup
    // Template price is 798.00 (79800 in cents)
    html = html.replace(/Rs\.\s*798\.00/g, `Rs. ${product.price.toFixed(2)}`);
    html = html.replace(/79800/g, (product.variants && product.variants[0] ? product.variants[0].price : product.price * 100).toString());

    // Check for newsletter subscription success
    if (searchParams.get('posted_newsletter') === 'true') {
      const newsletterBanner = `
        <div class="newsletter-success" style="background-color: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; padding: 12px; border-radius: 8px; margin-bottom: 16px; font-family: var(--font-body--family), sans-serif; text-align: center; width: 100%;">
          <p style="margin: 0; font-weight: 600; font-size: 13px;">✓ Subscribed successfully!</p>
        </div>
      `;
      const $newsletterForm = $('.email-signup-block form, .email-signup__form').first();
      if ($newsletterForm.length > 0) {
        $newsletterForm.before(newsletterBanner);
      }
    }

    // 6. Replace Product Title, IDs, and Handles globally
    const defaultVariantId = product.variants && product.variants[0] ? product.variants[0].id : product.id + 1000;
    
    html = html.replace(/Abstract\s+print\s+design/gi, product.title);
    html = html.replace(/7888980803670/g, product.id.toString());
    html = html.replace(/44802247065686/g, defaultVariantId.toString());
    html = html.replace(/abstract-print-design/g, product.handle);

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8'
      }
    });
  } catch (err: any) {
    return new Response(`Error: ${err.message}`, { status: 500 });
  }
}
