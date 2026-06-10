import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { getProducts, getProductsByCategory, supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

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
    const decodedHandle = decodeURIComponent(handle);

    const { searchParams } = new URL(request.url);

    let filteredProducts: any[] = [];
    
    if (isSupabaseConfigured) {
      let queryBuilder = supabase.from('products').select('*, product_images(*)');

      // 1. Enforce active & in-stock products for customers
      // If admin, they can see inactive or out of stock products
      let isAdminUser = false;
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: roleData } = await supabase.from('user_roles').select('role').eq('user_id', session.user.id).single();
        if (roleData?.role === 'admin') {
          isAdminUser = true;
        }
      }

      if (!isAdminUser) {
        queryBuilder = queryBuilder.eq('is_active', true).gt('stock', 0);
      }

      // 2. Filter by Category
      if (decodedHandle !== 'all' && decodedHandle !== 'all-products' && decodedHandle !== 'new-drop') {
        const { data: catData } = await supabase
          .from('categories')
          .select('id')
          .eq('handle', decodedHandle)
          .single();
        
        if (catData) {
          queryBuilder = queryBuilder.eq('category_id', catData.id);
        } else {
          // No category found, force empty response
          queryBuilder = queryBuilder.eq('category_id', '00000000-0000-0000-0000-000000000000');
        }
      }

      // 3. Search Query
      const q = searchParams.get('q') || '';
      if (q) {
        queryBuilder = queryBuilder.or(`name.ilike.%${q}%,description.ilike.%${q}%,brand.ilike.%${q}%,sku.ilike.%${q}%`);
      }

      // 4. Vendor/Brand Filter
      const brand = searchParams.get('filter.p.vendor') || searchParams.get('brand') || '';
      if (brand) {
        queryBuilder = queryBuilder.ilike('brand', `%${brand}%`);
      }

      // 5. Price Filters
      const minPrice = parseFloat(searchParams.get('filter.v.price.gte') || searchParams.get('price_min') || '') || 0;
      const maxPrice = parseFloat(searchParams.get('filter.v.price.lte') || searchParams.get('price_max') || '') || 0;
      if (minPrice > 0) {
        queryBuilder = queryBuilder.gte('price', minPrice);
      }
      if (maxPrice > 0) {
        queryBuilder = queryBuilder.lte('price', maxPrice);
      }

      // 6. Sorting
      const sortBy = searchParams.get('sort_by') || 'created-descending';
      if (sortBy === 'price-ascending') {
        queryBuilder = queryBuilder.order('price', { ascending: true });
      } else if (sortBy === 'price-descending') {
        queryBuilder = queryBuilder.order('price', { ascending: false });
      } else if (sortBy === 'title-ascending') {
        queryBuilder = queryBuilder.order('name', { ascending: true });
      } else if (sortBy === 'title-descending') {
        queryBuilder = queryBuilder.order('name', { ascending: false });
      } else if (sortBy === 'created-ascending') {
        queryBuilder = queryBuilder.order('created_at', { ascending: true });
      } else {
        queryBuilder = queryBuilder.order('created_at', { ascending: false });
      }

      // 7. Pagination (Server-side)
      const page = parseInt(searchParams.get('page') || '1') || 1;
      const pageSize = 12;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      queryBuilder = queryBuilder.range(from, to);

      const { data: dbProducts } = await queryBuilder;
      
      // Map database format to template format
      filteredProducts = (dbProducts || []).map(p => ({
        id: p.id,
        title: p.name,
        handle: p.slug,
        description: p.description,
        price: p.price,
        images: p.product_images?.map((img: any) => img.image_url) || ['cdn/shop/files/placeholder.png'],
        variants: [{ id: p.id, price: p.price * 100, name: p.name }]
      }));

    } else {
      // Local mock fallback
      if (decodedHandle === 'all' || decodedHandle === 'new-drop' || decodedHandle === 'all-products') {
        filteredProducts = await getProducts();
      } else {
        filteredProducts = await getProductsByCategory(decodedHandle);
      }
    }

    const templatePath = path.join(process.cwd(), 'src/templates/collection_template.html');
    if (!fs.existsSync(templatePath)) {
      return new Response('Collection template not found', { status: 500 });
    }

    const templateHtml = fs.readFileSync(templatePath, 'utf8');
    const $ = cheerio.load(templateHtml);

    // Update Titles
    const collectionTitle = decodedHandle.replace(/-/g, ' ').toUpperCase();
    $('title').text(`${collectionTitle} – Concious Finds Store`);
    $('h1, .collection-title').first().text(collectionTitle);

    // Update product item count text dynamically
    const countText = `${filteredProducts.length} product${filteredProducts.length === 1 ? '' : 's'}`;
    $('#ProductCount, .product-count, .facets__product-count-text, #ProductCountDesktop, .product-count-text').text(countText);

    // Rebuild product card grid
    const $grid = $('.product-grid, ul.grid');
    if ($grid.length > 0) {
      const $cardTemplate = $grid.find('li.product-grid__item, li').first().clone();
      $grid.empty(); // clear static cards
      
      if (filteredProducts.length === 0) {
        $grid.append('<p class="collection-empty" style="text-align: center; width: 100%; padding: 40px 0;">No products found in this category.</p>');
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
          const variantId = product.variants && product.variants[0] ? product.variants[0].id : product.id;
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
            const firstImg = product.images[0];
            const isBase64 = firstImg.startsWith('data:');
            const imgUrl = firstImg.startsWith('http') || firstImg.startsWith('/') || isBase64 ? firstImg : `/${firstImg}`;
            $img.attr('src', imgUrl);
            if (isBase64) {
              $img.removeAttr('srcset');
            } else {
              $img.attr('srcset', `${imgUrl} 165w, ${imgUrl} 360w, ${imgUrl} 533w, ${imgUrl} 720w, ${imgUrl} 940w, ${imgUrl} 1066w`);
            }
            $img.attr('alt', product.title);
          }
          
          // Update card text details (Title, Price)
          $card.find('.product-grid-view-zoom-out--details h3, .product-card__content p[role="heading"], .product-card__title, .card__heading a').text(product.title);
          
          // Set price & hide sale/compare prices and badges
          const formattedPrice = `Rs. ${product.price.toFixed(2)}`;
          $card.find('.price__regular').removeClass('price__hidden');
          $card.find('.price__regular .price').text(formattedPrice);
          $card.find('.price__sale').addClass('price__hidden');
          $card.find('.product-badges, .product-badges__badge, .badge--sale, .card__badge, .badge').remove();
          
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
    $('body').append('<script src="/custom-storefront.js" defer></script>');

    let html = $.html();
    
    // Globally replace reference handle
    html = html.replace(/abstract-print-design/g, filteredProducts[0] ? filteredProducts[0].handle : 'all');

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8'
      }
    });
  } catch (err: any) {
    return new Response(`Error: ${err.message}`, { status: 500 });
  }
}
