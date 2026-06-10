import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Concious Finds Store",
  description: "Shop premium blouses, dresses, tops, and rompers at Concious Finds Store.",
};

import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <head>
        {/* Load original storefront CSS from mirrored static assets */}
        <link rel="stylesheet" href="/cdn/shop/t/1/assets/baseadb1.css" />
        {/* Load Razorpay Checkout Script */}
        <script src="https://checkout.razorpay.com/v1/checkout.js" async></script>
      </head>
      <body>
        <CartProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </CartProvider>
        {/* Legacy Add-to-Cart bridge for static templates */}
        <script dangerouslySetInnerHTML={{
          __html: `
          (function(){
            function findVariantFromUrl() {
              try {
                const params = new URLSearchParams(window.location.search);
                const v = params.get('variant');
                return v ? parseInt(v, 10) : null;
              } catch(e) { return null; }
            }

            function findVariantInDOM(el){
              try {
                // look for nearest element with data-current-variant-id
                var parent = el && el.closest ? el.closest('[data-current-variant-id], [data-variant-id], [data-variant]') : null;
                if(parent) {
                  var v = parent.getAttribute('data-current-variant-id') || parent.getAttribute('data-variant-id') || parent.getAttribute('data-variant');
                  if(v) return parseInt(v,10);
                }
                // fallback: hidden input name="id"
                var hid = document.querySelector('input[name="id"][type="hidden"]');
                if(hid && hid.value) return parseInt(hid.value,10);
              } catch(e){}
              return null;
            }

            function findQuantity() {
              var q = document.querySelector('input[name="quantity"], input[id*="quantity"], [role="spinbutton"]');
              if (!q) return 1;
              if (q.getAttribute && q.getAttribute('role') === 'spinbutton') {
                return parseInt(q.getAttribute('aria-valuenow') || q.value || '1', 10) || 1;
              }
              return parseInt(q.value || '1', 10) || 1;
            }

            function handleAddClick(e){
              var btn = e.target.closest('button, a');
              if(!btn) return;
              var text = (btn.textContent || '').trim().toLowerCase();
              if(!/add to cart|add|add item/i.test(text)) return;
              e.preventDefault();
              var variant = null;
              // try data-variant or data-variant-id
              if(btn.dataset && (btn.dataset.variant || btn.dataset.variantId)){
                variant = parseInt(btn.dataset.variant || btn.dataset.variantId,10);
              }
              if(!variant) variant = findVariantFromUrl() || findVariantInDOM(btn);
              var quantity = findQuantity();
              if(!variant) {
                console.warn('No variant id found for add-to-cart');
                return;
              }
              fetch('/cart/add.js', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id: variant, quantity: quantity})})
                .then(function(res){ return res.ok ? res.json() : Promise.reject(res); })
                .then(function(item){
                  try {
                    // Dispatch event for React cart to pick up
                    window.dispatchEvent(new CustomEvent('panda_cart:added', { detail: item }));
                  } catch(e) { console.error(e); }
                })
                .catch(function(err){
                  console.warn('Add to cart failed', err);
                });
            }

            document.addEventListener('click', handleAddClick, true);
            // Intercept form submits to /cart/add to prevent navigation
            document.addEventListener('submit', function(ev){
              try {
                var form = ev.target;
                if(!form || !form.action) return;
                if(/\/cart\/add/.test(form.action)){
                  ev.preventDefault();
                  var params = new FormData(form);
                  var id = params.get('id') || params.get('variant') || params.get('variantId');
                  var quantity = params.get('quantity') || 1;
                  if(id) {
                    fetch('/cart/add.js', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id: parseInt(id,10), quantity: parseInt(quantity,10)})})
                      .then(function(res){ return res.ok ? res.json() : Promise.reject(res); })
                      .then(function(item){ window.dispatchEvent(new CustomEvent('panda_cart:added', { detail: item })); })
                      .catch(function(err){ console.warn('Add to cart failed', err); });
                  }
                }
              } catch(e){ /* ignore */ }
            }, true);
          })();
        `}} />
      </body>
    </html>
  );
}
