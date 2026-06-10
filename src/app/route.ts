import { NextRequest } from 'next/server';
import fs from 'fs';
import path from 'path';
import * as cheerio from 'cheerio';
import { getProducts, getCategories, supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const filePath = path.join(process.cwd(), 'src/templates/index_template.html');
    if (!fs.existsSync(filePath)) {
      return new Response('Homepage template not found', { status: 404 });
    }
    
    const templateHtml = fs.readFileSync(filePath, 'utf8');
    const $ = cheerio.load(templateHtml);
    
    // 1. Fetch Dynamic Categories (max 6 active, sorted by display_order)
    let categories: any[] = [];
    const categoryCounts: Record<string, number> = {};
    
    if (isSupabaseConfigured) {
      const { data: catData } = await supabase
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .limit(6);
      categories = catData || [];

      // Fetch active in-stock counts for each category
      for (const cat of categories) {
        const { count } = await supabase
          .from('products')
          .select('*', { count: 'exact', head: true })
          .eq('category_id', cat.id)
          .eq('is_active', true)
          .gt('stock', 0);
        categoryCounts[cat.id] = count || 0;
      }
    } else {
      categories = await getCategories();
      // Mock counts
      categories.forEach(cat => {
        categoryCounts[cat.id] = 5;
      });
    }

    // 2. Fetch Latest Collection (4 active, in-stock products, newest first)
    let latestProducts: any[] = [];
    if (isSupabaseConfigured) {
      const { data: prodData } = await supabase
        .from('products')
        .select('*, product_images(*)')
        .eq('is_active', true)
        .gt('stock', 0)
        .order('created_at', { ascending: false })
        .limit(4);
      
      // format for rendering compatibility
      latestProducts = (prodData || []).map(p => ({
        id: p.id,
        title: p.name,
        handle: p.slug,
        description: p.description,
        price: p.price,
        images: p.product_images?.map((img: any) => img.image_url) || ['cdn/shop/files/placeholder.png'],
        variants: [{ id: p.id, price: p.price * 100, name: p.name }]
      }));
    } else {
      const localProds = await getProducts();
      latestProducts = localProds.slice(0, 4);
    }
    
    // 3. Render Categories Grid
    const $categorySection = $('.section-resource-list').filter((i, el) => {
      return $(el).find('h1, h2, h3, p').text().includes('SHOP BY CATEGORY');
    });

    if ($categorySection.length > 0) {
      const $catGrid = $categorySection.find('.resource-list');
      if ($catGrid.length > 0) {
        const $catCardTemplate = $catGrid.find('.resource-list__item').first().clone();
        $catGrid.empty();
        
        categories.forEach((cat: any) => {
          const $card = $catCardTemplate.clone();
          const count = categoryCounts[cat.id] || 0;
          
          // Links & labels
          $card.find('a').attr('href', `/collections/${cat.handle}.html`);
          $card.find('.visually-hidden').text(cat.name);
          
          // Title text block
          const $titlePara = $card.find('.collection-card__content p, .collection-card__content div.text-block').first();
          if ($titlePara.length > 0) {
            $titlePara.html(`<p role="heading" aria-level="3">${cat.name} <span style="font-size: 0.8rem; color: #777; font-weight: normal;">(${count})</span></p>`);
          }
          
          // Thumbnail
          const $img = $card.find('img').first();
          if ($img.length > 0) {
            const thumbnailSrc = cat.thumbnail || cat.banner_image || 'cdn/shop/files/placeholder.png';
            const isBase64 = thumbnailSrc.startsWith('data:');
            const imgUrl = thumbnailSrc.startsWith('http') || thumbnailSrc.startsWith('/') || isBase64 ? thumbnailSrc : `/${thumbnailSrc}`;
            $img.attr('src', imgUrl);
            if (isBase64) {
              $img.removeAttr('srcset');
            } else {
              $img.attr('srcset', `${imgUrl} 240w, ${imgUrl} 352w, ${imgUrl} 832w, ${imgUrl} 1200w`);
            }
            $img.attr('alt', cat.name);
          }
          
          $catGrid.append($card);
        });
      }
    }

    // 4. Render Latest Collection Grid
    const section = $('#shopify-section-template--20136685568086__product_list_etC8ni');
    if (section.length > 0) {
      const $grid = section.find('.resource-list');
      if ($grid.length > 0) {
        const $cardTemplate = $grid.find('.resource-list__item').first().clone();
        $grid.empty();
        
        if (latestProducts.length === 0) {
          $grid.append('<p class="collection-empty" style="text-align: center; width: 100%; padding: 40px 0;">No products found in this category.</p>');
        } else {
          latestProducts.forEach((product: any) => {
            const $card = $cardTemplate.clone();
            const variantId = product.variants && product.variants[0] ? product.variants[0].id : product.id;
            
            $card.find('product-card').attr('data-product-id', product.id.toString());
            $card.find('product-card').attr('id', `product-card-${product.id}__card`);
            
            $card.find('a').each((i, el) => {
              const href = $(el).attr('href') || '';
              if (href.includes('products')) {
                $(el).attr('href', `/products/${product.handle}.html?variant=${variantId}`);
              }
            });
            
            $card.find('quick-add-component').attr('data-product-title', product.title);
            $card.find('product-form-component').attr('data-product-id', product.id.toString());
            $card.find('input[name="product-id"]').val(product.id.toString());
            $card.find('input[name="id"]').val(variantId.toString());
            
            const $slides = $card.find('slideshow-slide');
            if (product.images && product.images.length > 0) {
              product.images.forEach((img: string, imgIdx: number) => {
                if (imgIdx < $slides.length) {
                  const $slide = $($slides[imgIdx]);
                  const isBase64 = img.startsWith('data:');
                  const imgUrl = img.startsWith('http') || img.startsWith('/') || isBase64 ? img : `/${img}`;
                  const $slideImg = $slide.find('img');
                  $slideImg.attr('src', imgUrl);
                  if (isBase64) {
                    $slideImg.removeAttr('srcset');
                  } else {
                    $slideImg.attr('srcset', `${imgUrl} 240w, ${imgUrl} 352w, ${imgUrl} 832w, ${imgUrl} 1200w`);
                  }
                  $slideImg.attr('alt', product.title);
                }
              });
              // Remove extra slides
              if ($slides.length > product.images.length) {
                for (let i = product.images.length; i < $slides.length; i++) {
                  $($slides[i]).remove();
                }
              }
            } else {
              const imgUrl = '/cdn/shop/files/placeholder.png';
              $slides.first().find('img').attr('src', imgUrl);
              $slides.first().find('img').attr('srcset', imgUrl);
              $slides.first().find('img').attr('alt', product.title);
              for (let i = 1; i < $slides.length; i++) {
                $($slides[i]).remove();
              }
            }
            
            $card.find('.product-grid-view-zoom-out--details h3, .product-card__content p[role="heading"], .product-card__title, .card__heading a').text(product.title);
            
            const formattedPrice = `Rs. ${product.price.toFixed(2)}`;
            $card.find('.price__regular').removeClass('price__hidden');
            $card.find('.price__regular .price').text(formattedPrice);
            $card.find('.price__sale').addClass('price__hidden');
            
            $grid.append($card);
          });
        }
      }
    }

    // Check for newsletter subscription success
    const { searchParams } = new URL(request.url);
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

    return new Response($.html(), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
      }
    });
  } catch (err: any) {
    return new Response(`Error: ${err.message}`, { status: 500 });
  }
}
