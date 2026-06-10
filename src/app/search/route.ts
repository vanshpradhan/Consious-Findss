import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { searchProducts } from '@/lib/supabaseClient';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';

    // Search matching products
    const filteredProducts = query ? await searchProducts(query) : [];

    const templatePath = path.join(process.cwd(), 'src/templates/collection_template.html');
    if (!fs.existsSync(templatePath)) {
      return new Response('Collection template not found', { status: 500 });
    }

    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    const $ = cheerio.load(templateHtml);

    // Update Browser and Page Titles
    const displayTitle = query ? `Search results for "${query}"` : 'Search';
    $('title').text(`${displayTitle} – Concious Finds Store`);
    $('h1, .collection-title').first().text(displayTitle);

    // Rebuild product card grid
    const $grid = $('.product-grid, ul.grid');
    if ($grid.length > 0) {
      const $cardTemplate = $grid.find('li.product-grid__item, li').first().clone();
      $grid.empty(); // clear static cards
      
      if (filteredProducts.length === 0) {
        $grid.append(`<p class="collection-empty" style="text-align: center; width: 100%; padding: 40px 0; font-family: var(--font-body--family), sans-serif; color: #555;">No products found matching "${query}".</p>`);
      } else {
        filteredProducts.forEach((product: any) => {
          const $card = $cardTemplate.clone();
          
          // Update product ID on wrapper
          $card.attr('id', `product-card-${product.id}`);
          $card.attr('data-product-id', product.id.toString());
          
          // Update product-card tag if exists
          const $productCardTag = $card.find('product-card');
          if ($productCardTag.length > 0) {
            $productCardTag.attr('data-product-id', product.id.toString());
            $productCardTag.attr('id', `product-card-${product.id}__card`);
          }
          
          // Update links
          const variantId = product.variants && product.variants[0] ? product.variants[0].id : product.id + 1000;
          $card.find('a').each((i, el) => {
            $(el).attr('href', `/products/${product.handle}.html?variant=${variantId}`);
          });

          // Quick add component and form attributes
          $card.find('quick-add-component').attr('data-product-title', product.title);
          $card.find('product-form-component').attr('data-product-id', product.id.toString());
          $card.find('input[name="product-id"]').val(product.id.toString());
          $card.find('input[name="id"]').val(variantId.toString());
          
          // Update visual hidden screen reader title
          $card.find('.visually-hidden').text(product.title);
          
          // Update images inside card
          const $img = $card.find('img').first();
          if ($img.length > 0 && product.images && product.images.length > 0) {
            const imgUrl = `/${product.images[0]}`;
            $img.attr('src', imgUrl);
            $img.attr('srcset', `${imgUrl} 165w, ${imgUrl} 360w, ${imgUrl} 533w, ${imgUrl} 720w, ${imgUrl} 940w, ${imgUrl} 1066w`);
            $img.attr('alt', product.title);
          }
          
          // Update card text details (Title, Price)
          $card.find('.product-grid-view-zoom-out--details h3, .product-card__content p[role="heading"], .product-card__title, .card__heading a').text(product.title);
          
          // Set price
          $card.find('.price, .price-item').text(`Rs. ${product.price.toFixed(2)}`);
          
          $grid.append($card);
        });
      }
    }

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

    // Inject our storefront helper script
    $('body').append('<script src="/custom-storefront.js" defer></script>');

    let html = $.html();
    
    // Globally replace reference handle
    html = html.replace(/abstract-print-design/g, filteredProducts[0] ? filteredProducts[0].handle : 'all');

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
      }
    });
  } catch (err: any) {
    return new Response(`Error: ${err.message}`, { status: 500 });
  }
}
