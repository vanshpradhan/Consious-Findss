(function () {
  // Sync the cart count and load modal/drawer events on boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStorefront);
  } else {
    initStorefront();
  }

  function initStorefront() {
    setupSearch();
    setupProfile();
    setupCart();
    syncCart(); // Initial load to update badge count
  }

  // --- SEARCH MODAL HANDLERS ---
  function setupSearch() {
    const searchModal = document.querySelector('#search-modal dialog');
    if (!searchModal) return;

    // Open search modal
    const searchTriggers = document.querySelectorAll('button[aria-label="Search"], .search-action button');
    searchTriggers.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        searchModal.showModal();
        const searchInput = searchModal.querySelector('input[name="q"]');
        if (searchInput) {
          searchInput.focus();
        }
      });
    });

    // Close search modal
    const closeBtn = searchModal.querySelector('.predictive-search__close-modal-button');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        searchModal.close();
      });
    }

    // Close on click outside search modal content
    searchModal.addEventListener('click', (e) => {
      if (e.target === searchModal) {
        searchModal.close();
      }
    });
  }

  // --- PROFILE/ACCOUNT REDIRECT ---
  function setupProfile() {
    document.addEventListener('click', (e) => {
      // Intercept profile/account button clicks and redirect to the local Next.js account page
      const profileBtn = e.target.closest('.account-button, shopify-account, a.account-button');
      if (profileBtn) {
        e.preventDefault();
        e.stopPropagation();
        window.location.href = '/account';
      }
    });
  }

  // --- CART DRAWER HANDLERS ---
  function setupCart() {
    const cartDialog = document.querySelector('dialog[data-testid="cart-drawer-dialog"]');
    if (!cartDialog) return;

    // Open cart drawer
    const cartTriggers = document.querySelectorAll('[data-testid="cart-drawer-trigger"], button[aria-label="Cart"], cart-drawer-component button');
    cartTriggers.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        cartDialog.showModal();
        syncCart();
      });
    });

    // Close cart drawer
    const closeBtn = cartDialog.querySelector('button[aria-label="Close dialog"], .cart-drawer__close-button');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        cartDialog.close();
      });
    }

    // Close on click outside the inner cart panel
    cartDialog.addEventListener('click', (e) => {
      if (e.target === cartDialog) {
        cartDialog.close();
      }
    });

    // Listen to adding events from legacy add-to-cart scripts
    window.addEventListener('panda_cart:added', () => {
      syncCart().then(() => {
        if (cartDialog && !cartDialog.open) {
          cartDialog.showModal();
        }
      });
    });

    // Intercept form submissions targeting /cart/add to handle via AJAX
    document.addEventListener('submit', async (e) => {
      const form = e.target.closest('form');
      if (!form) return;
      
      const action = form.getAttribute('action') || '';
      if (action.includes('/cart/add')) {
        e.preventDefault();
        e.stopPropagation();

        const formData = new FormData(form);
        const variantId = formData.get('id');
        const quantity = formData.get('quantity') || '1';

        try {
          const res = await fetch('/cart/add', {
            method: 'POST',
            body: JSON.stringify({ id: variantId, quantity: quantity }),
            headers: {
              'Content-Type': 'application/json'
            }
          });
          if (res.ok) {
            await syncCart();
            if (cartDialog && !cartDialog.open) {
              cartDialog.showModal();
            }
          } else {
            console.error('Failed to add item to cart:', await res.text());
          }
        } catch (err) {
          console.error('Network error adding to cart:', err);
        }
      }
    });

    // Handle cart item updates (Qty decrease, Qty increase, Remove)
    const cartItemsContainer = document.querySelector('.cart-drawer__items');
    if (cartItemsContainer) {
      cartItemsContainer.addEventListener('click', async (e) => {
        const qtyBtn = e.target.closest('.cart-qty-change-btn');
        const removeBtn = e.target.closest('.cart-remove-btn');

        if (qtyBtn) {
          e.preventDefault();
          const variantId = parseInt(qtyBtn.getAttribute('data-variant-id'));
          const newQty = parseInt(qtyBtn.getAttribute('data-qty'));
          await updateCartItem(variantId, newQty);
        }

        if (removeBtn) {
          e.preventDefault();
          const variantId = parseInt(removeBtn.getAttribute('data-variant-id'));
          await updateCartItem(variantId, 0);
        }
      });
    }
  }

  // --- API HELPER FUNCTIONS ---
  async function syncCart() {
    try {
      const res = await fetch('/cart.js');
      if (res.ok) {
        const cart = await res.json();
        renderCart(cart);
      }
    } catch (err) {
      console.error('Failed to sync cart:', err);
    }
  }

  async function updateCartItem(variantId, qty) {
    try {
      const res = await fetch('/cart/change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: variantId, quantity: qty })
      });
      if (res.ok) {
        const updatedCart = await res.json();
        renderCart(updatedCart);
        
        // Dispatch custom event so standard Next.js components can pick it up
        window.dispatchEvent(new CustomEvent('panda_cart:updated', { detail: updatedCart }));
      }
    } catch (err) {
      console.error('Failed to update cart item:', err);
    }
  }

  // --- RENDER CART CONTENTS ---
  function renderCart(cart) {
    const cartDialog = document.querySelector('dialog[data-testid="cart-drawer-dialog"]');
    const cartItemsContainer = document.querySelector('.cart-drawer__items');
    const cartHeading = document.getElementById('cart-drawer-heading-empty');

    // Update the cart counts/badges in the DOM
    updateCartBubbles(cart.item_count);

    // If the cart has no items, render the empty state
    if (!cart.items || cart.items.length === 0) {
      if (cartDialog) cartDialog.classList.add('cart-drawer--empty');
      if (cartHeading) {
        cartHeading.style.display = 'block';
        cartHeading.textContent = 'Your cart is empty';
      }
      if (cartItemsContainer) {
        cartItemsContainer.innerHTML = `
          <div class="cart-items__wrapper" style="text-align: center; padding: 40px 20px;">
            <p style="font-family: var(--font-body--family), sans-serif; font-size: 14px; color: #555;">Have an account? <a href="/account/login" style="text-decoration: underline; color: #000;">Log in</a> to check out faster.</p>
            <a class="button cart-items__empty-button" href="/collections/all" style="margin: 24px auto 0 auto; display: block; width: fit-content; text-transform: uppercase; font-size: 13px; font-weight: 600; padding: 12px 24px; text-decoration: none; border-radius: 999px; background: #000; color: #fff;">
              Continue shopping
            </a>
          </div>
        `;
      }
      return;
    }

    // Cart has items: render items + subtotal + checkout button
    if (cartDialog) cartDialog.classList.remove('cart-drawer--empty');
    if (cartHeading) {
      cartHeading.style.display = 'none';
    }

    let itemsHtml = '';
    cart.items.forEach(item => {
      const priceInRupees = (item.price / 100).toFixed(2);
      const linePriceInRupees = (item.line_price / 100).toFixed(2);
      
      itemsHtml += `
        <div class="cart-item-row" data-variant-id="${item.variant_id}" style="display: flex; gap: 16px; margin-bottom: 20px; border-bottom: 1px solid rgba(17,17,17,0.06); padding-bottom: 16px; align-items: flex-start;">
          <div class="cart-item-image" style="width: 70px; height: 90px; flex-shrink: 0; background-color: #f8f8f8; border-radius: 4px; overflow: hidden; border: 1px solid rgba(17,17,17,0.05);">
            <img src="${item.image || '/cdn/shop/files/placeholder.png'}" alt="${item.title}" style="width: 100%; height: 100%; object-fit: cover;" />
          </div>
          <div class="cart-item-details" style="flex: 1; display: flex; flex-direction: column; gap: 4px;">
            <h4 style="margin: 0; font-size: 13px; font-weight: 500; font-family: var(--font-body--family), sans-serif; line-height: 1.4; color: #111;">
              <a href="${item.url}" style="text-decoration: none; color: inherit;">${item.product_title}</a>
            </h4>
            <p style="margin: 0; font-size: 11px; color: #777; font-family: var(--font-body--family), sans-serif;">${item.variant_title || ''}</p>
            
            <div style="display: flex; align-items: center; gap: 8px; margin-top: 8px;">
              <!-- Quantity selector -->
              <div style="display: flex; align-items: center; border: 1px solid rgba(17,17,17,0.15); border-radius: 4px; overflow: hidden; height: 28px;">
                <button class="cart-qty-change-btn decrease" data-variant-id="${item.variant_id}" data-qty="${item.quantity - 1}" style="border: none; background: transparent; width: 28px; height: 100%; cursor: pointer; display: flex; justify-content: center; align-items: center; font-size: 14px; color: #111;">-</button>
                <span style="padding: 0 8px; font-size: 12px; font-weight: 600; min-width: 20px; text-align: center; font-family: var(--font-body--family), sans-serif;">${item.quantity}</span>
                <button class="cart-qty-change-btn increase" data-variant-id="${item.variant_id}" data-qty="${item.quantity + 1}" style="border: none; background: transparent; width: 28px; height: 100%; cursor: pointer; display: flex; justify-content: center; align-items: center; font-size: 14px; color: #111;">+</button>
              </div>
              
              <span style="margin-left: auto; font-weight: 600; font-size: 13px; color: #111; font-family: var(--font-body--family), sans-serif;">Rs. ${linePriceInRupees}</span>
            </div>
          </div>
          <button class="cart-remove-btn" data-variant-id="${item.variant_id}" style="border: none; background: transparent; color: #aaa; cursor: pointer; padding: 4px; font-size: 12px; transition: color 150ms ease;" onmouseover="this.style.color='#f43f5e'" onmouseout="this.style.color='#aaa'">✕</button>
        </div>
      `;
    });

    const subtotalInRupees = (cart.total_price / 100).toFixed(2);
    const footerHtml = `
      <div class="cart-drawer-footer" style="margin-top: 24px; border-top: 1px solid rgba(17,17,17,0.1); padding-top: 16px;">
        <div style="display: flex; justify-content: space-between; font-weight: 600; font-size: 14px; margin-bottom: 6px; color: #111; font-family: var(--font-body--family), sans-serif;">
          <span>Subtotal</span>
          <span>Rs. ${subtotalInRupees}</span>
        </div>
        <p style="font-size: 11px; color: #777; margin: 0 0 16px 0; font-family: var(--font-body--family), sans-serif;">Taxes and shipping calculated at checkout.</p>
        <a href="/checkout" class="button" style="width: 100%; display: flex; justify-content: center; align-items: center; height: 48px; background: #171717; color: #fff; border-radius: 999px; text-transform: uppercase; font-weight: 600; font-size: 13px; text-decoration: none; box-shadow: 0 4px 12px rgba(23,23,23,0.15); font-family: var(--font-body--family), sans-serif;">
          Checkout
        </a>
      </div>
    `;

    if (cartItemsContainer) {
      cartItemsContainer.innerHTML = `
        <div class="cart-items-wrapper">
          ${itemsHtml}
          ${footerHtml}
        </div>
      `;
    }
  }

  // --- UPDATE BADGE / BUBBLE COUNTS ---
  function updateCartBubbles(count) {
    const cartBubble = document.querySelector('.cart-bubble');
    const countEl = document.querySelector('.cart-bubble__text-count');
    
    if (cartBubble && countEl) {
      if (count > 0) {
        countEl.textContent = count;
        countEl.classList.remove('hidden');
        countEl.removeAttribute('aria-hidden');
        cartBubble.classList.remove('visually-hidden');
      } else {
        countEl.classList.add('hidden');
        countEl.setAttribute('aria-hidden', 'true');
        cartBubble.classList.add('visually-hidden');
      }
    }
  }
})();
