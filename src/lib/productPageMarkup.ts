interface ProductVariant {
  id: number;
  price: number;
  name: string;
  public_title?: string | null;
}

interface ProductForPage {
  id: number;
  title: string;
  handle: string;
  description?: string;
  price: number;
  images?: string[];
  variants?: ProductVariant[];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveImageUrl(raw: string): string {
  if (!raw) return '/cdn/shop/files/placeholder.png';
  if (raw.startsWith('data:') || raw.startsWith('http') || raw.startsWith('/')) return raw;
  return `/${raw}`;
}

export function buildProductPageMarkup(
  product: ProductForPage,
  selectedVariantId?: number | null
): string {
  const images = (product.images || []).slice(0, 5);
  const displayImages =
    images.length > 0 ? images : ['/cdn/shop/files/placeholder.png'];

  const variant =
    product.variants?.find((v) => v.id === selectedVariantId) ||
    product.variants?.[0];

  const variantId = variant?.id ?? product.id;
  const priceInRupees = variant
    ? (variant.price / 100).toFixed(2)
    : product.price.toFixed(2);

  const descriptionHtml = escapeHtml(product.description || '')
    .split('\n')
    .filter(Boolean)
    .map((line) => `<p>${line}</p>`)
    .join('');

  const imageSlides = displayImages
    .map(
      (img, index) => `
        <div class="cf-product-carousel__slide${index === 0 ? ' is-active' : ''}" data-slide="${index}">
          <img src="${resolveImageUrl(img)}" alt="${escapeHtml(product.title)}" loading="${index === 0 ? 'eager' : 'lazy'}" />
        </div>`
    )
    .join('');

  const dots =
    displayImages.length > 1
      ? `<div class="cf-product-carousel__dots">
          ${displayImages
            .map(
              (_, index) =>
                `<button type="button" class="cf-product-carousel__dot${index === 0 ? ' is-active' : ''}" data-slide-to="${index}" aria-label="Show image ${index + 1}"></button>`
            )
            .join('')}
        </div>`
      : '';

  const navButtons =
    displayImages.length > 1
      ? `
        <button type="button" class="cf-product-carousel__nav cf-product-carousel__nav--prev" aria-label="Previous image">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 6L9 12L15 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <button type="button" class="cf-product-carousel__nav cf-product-carousel__nav--next" aria-label="Next image">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 6L15 12L9 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>`
      : '';

  return `
    <div class="cf-product-page" data-variant-id="${variantId}">
      <div class="cf-product-page__grid">
        <div class="cf-product-page__media">
          <div class="cf-product-carousel">
            <div class="cf-product-carousel__frame">
              ${imageSlides}
              ${navButtons}
            </div>
            ${dots}
          </div>
        </div>

        <div class="cf-product-page__details">
          <h1 class="cf-product-page__title">${escapeHtml(product.title)}</h1>
          <p class="cf-product-page__price">Rs. ${priceInRupees}</p>

          <div class="cf-product-page__quantity">
            <button type="button" class="cf-product-page__qty-btn" data-qty-change="-1" aria-label="Decrease quantity">−</button>
            <input type="number" class="cf-product-page__qty-input" value="1" min="1" aria-label="Quantity" />
            <button type="button" class="cf-product-page__qty-btn" data-qty-change="1" aria-label="Increase quantity">+</button>
          </div>

          <div class="cf-product-page__actions">
            <button type="button" class="cf-product-page__btn cf-product-page__btn--cart" data-action="add-to-cart">
              Add to cart
            </button>
            <button type="button" class="cf-product-page__btn cf-product-page__btn--buy" data-action="buy-now">
              Buy it now
            </button>
          </div>

          ${
            descriptionHtml
              ? `<div class="cf-product-page__description">${descriptionHtml}</div>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}
