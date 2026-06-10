(function () {
  function initProductPage() {
    const page = document.querySelector('.cf-product-page');
    if (!page) return;

    const slides = Array.from(page.querySelectorAll('.cf-product-carousel__slide'));
    const dots = Array.from(page.querySelectorAll('.cf-product-carousel__dot'));
    const prevBtn = page.querySelector('.cf-product-carousel__nav--prev');
    const nextBtn = page.querySelector('.cf-product-carousel__nav--next');
    const qtyInput = page.querySelector('.cf-product-page__qty-input');
    const addToCartBtn = page.querySelector('[data-action="add-to-cart"]');
    const buyNowBtn = page.querySelector('[data-action="buy-now"]');
    let currentSlide = 0;

    function showSlide(index) {
      if (!slides.length) return;
      currentSlide = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('is-active', i === currentSlide));
      dots.forEach((dot, i) => dot.classList.toggle('is-active', i === currentSlide));
    }

    prevBtn?.addEventListener('click', () => showSlide(currentSlide - 1));
    nextBtn?.addEventListener('click', () => showSlide(currentSlide + 1));
    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const target = parseInt(dot.getAttribute('data-slide-to') || '0', 10);
        showSlide(target);
      });
    });

    page.querySelectorAll('[data-qty-change]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!qtyInput) return;
        const delta = parseInt(btn.getAttribute('data-qty-change') || '0', 10);
        const next = Math.max(1, parseInt(qtyInput.value || '1', 10) + delta);
        qtyInput.value = String(next);
      });
    });

    async function addToCart(redirectToCheckout) {
      const variantId = page.getAttribute('data-variant-id');
      const quantity = Math.max(1, parseInt(qtyInput?.value || '1', 10));
      const buttons = [addToCartBtn, buyNowBtn].filter(Boolean);

      buttons.forEach((btn) => {
        btn.disabled = true;
      });

      try {
        const res = await fetch('/cart/add', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: variantId, quantity }),
        });

        if (!res.ok) {
          throw new Error(await res.text());
        }

        window.dispatchEvent(new CustomEvent('panda_cart:added'));

        if (redirectToCheckout) {
          window.location.href = '/checkout';
          return;
        }
      } catch (err) {
        console.error('Failed to add item to cart:', err);
        alert('Could not add this item to cart. Please try again.');
      } finally {
        buttons.forEach((btn) => {
          btn.disabled = false;
        });
      }
    }

    addToCartBtn?.addEventListener('click', () => addToCart(false));
    buyNowBtn?.addEventListener('click', () => addToCart(true));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initProductPage);
  } else {
    initProductPage();
  }
})();
