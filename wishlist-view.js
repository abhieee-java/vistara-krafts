(function (global) {
  'use strict';

  let deps = {};
  let Store = null;
  let AppState = null;
  let initialized = false;

  function esc(v) { return (deps.esc || global.esc || ((s) => String(s ?? '')))(v); }
  function formatINR(v) { return (deps.formatINR || global.formatINR || ((n) => '₹' + Number(n || 0).toLocaleString('en-IN')))(v); }
  function optimizeProductImgUrl(u, w) { return (deps.optimizeProductImgUrl || global.optimizeProductImgUrl || ((x) => x))(u, w); }
  function renderActiveView(opts) { if (typeof (deps.renderActiveView || global.renderActiveView) === 'function') (deps.renderActiveView || global.renderActiveView)(opts); }

  function bindHandlers() {
    const window = global;

    function renderWishlistItemCard(p) {
      const isDiscounted = p.regularPrice > p.price;
      const categoryLabel = p.category ? p.category.replace(/_/g, ' ').toUpperCase() : 'ARTISAN EDITION';
      const variantTag = p.tagline || (p.variants && p.variants[0] ? p.variants[0].label : 'Artisan Batch');

      return `
        <article 
          class="group relative bg-white rounded-2xl border border-[#e6e2d8] hover:border-[#cda851]/60 p-2.5 sm:p-3.5 flex flex-col justify-between transition-all duration-300 shadow-2xs hover:shadow-xs min-w-0" 
          data-product-id="${esc(p.id)}" 
          data-wishlist-card-id="${esc(p.id)}"
        >
          <div>
            <!-- Thumbnail & Media Overlay (Refined Aspect 4:3) -->
            <div class="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#faf8f5] border border-[#f0ece4] mb-2.5">
              <img 
                src="${esc(optimizeProductImgUrl(p.image))}" 
                alt="${esc(p.name)}" 
                onclick="window.navigateTo('product', '${esc(p.id)}')" 
                class="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-500 ease-out" 
                loading="lazy"
              >
              <!-- Category Tag -->
              <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-md text-[8.5px] sm:text-[9px] font-bold tracking-wider uppercase text-primary border border-black/5 shadow-2xs pointer-events-none truncate max-w-[70%]">
                ${esc(categoryLabel)}
              </span>
              <!-- Remove from Wishlist Heart Button -->
              <button 
                type="button" 
                aria-label="Remove from wishlist" 
                data-wishlist-btn="${esc(p.id)}" 
                onclick="window.handleWishlistToggle(event, '${esc(p.id)}')" 
                class="absolute top-2 right-2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/95 text-[#9e3322] border border-black/5 flex items-center justify-center shadow-xs hover:scale-110 active:scale-90 transition-transform cursor-pointer" 
                title="Remove from saved keepsakes"
              >
                <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#9e3322] stroke-[#9e3322] transition-colors" viewBox="0 0 24 24" stroke-width="1.8">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                </svg>
              </button>
            </div>

            <!-- Product Details -->
            <div class="space-y-0.5">
              <h3 
                onclick="window.navigateTo('product', '${esc(p.id)}')" 
                class="font-title-md text-xs sm:text-sm font-bold text-primary line-clamp-1 hover:text-[#9e3322] cursor-pointer transition-colors leading-snug break-words"
              >
                ${esc(p.name)}
              </h3>
              <p class="text-[10.5px] sm:text-[11px] text-gray-500 truncate font-normal leading-tight">
                ${esc(variantTag)}
              </p>
            </div>
          </div>

          <div class="pt-2 sm:pt-2.5 mt-2 border-t border-[#f4f2ee] space-y-2">
            <!-- Pricing & Stock Row -->
            <div class="flex items-center justify-between gap-1">
              <div class="flex items-baseline gap-1 sm:gap-1.5 min-w-0">
                <span class="font-spec-numeral text-xs sm:text-sm font-bold text-primary">${formatINR(p.price)}</span>
                ${isDiscounted ? `
                  <span class="font-spec-numeral text-[10px] text-gray-400 line-through truncate">${formatINR(p.regularPrice)}</span>
                ` : ''}
              </div>
              <span class="inline-flex items-center gap-1 text-[9px] sm:text-[9.5px] font-semibold text-emerald-800 shrink-0">
                <span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                <span>In Stock</span>
              </span>
            </div>

            <!-- 1-Click Action Button (Buy Now for Custom Orders, Move to Bag for Catalogue) -->
            ${p.isCustomOrderPiece ? `
            <button
              type="button"
              onclick="window.buyNowCustomOrderPiece('${esc(p.id)}')"
              class="w-full h-9 sm:h-10 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer"
            >
              <span class="material-symbols-outlined text-sm" aria-hidden="true">bolt</span>
              <span>Buy Now</span>
            </button>
            ` : `
            <button 
              type="button" 
              data-wishlist-add-id="${esc(p.id)}"
              onclick="window.handleWishlistAddToCart('${esc(p.id)}', this)" 
              class="vk-bag-add w-full h-8 sm:h-9 rounded-xl bg-[#1c1b18] hover:bg-[#2d2a24] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs active:scale-[0.98] transition-all cursor-pointer"
            >
              <span class="material-symbols-outlined text-xs sm:text-sm" aria-hidden="true">shopping_bag</span>
              <span class="js-wishlist-btn-label">Add to Bag</span>
            </button>
            `}
          </div>
        </article>
      `;
    }

    function renderWishlistView() {
      const wishlistIds = Store.getWishlist();
      const allPool = [
        ...Store.getProducts(),
        ...(typeof Store.getCustomOrderProducts === 'function' ? Store.getCustomOrderProducts() : [])
      ];
      const byId = new Map(allPool.map(p => [p.id, p]));
      const products = wishlistIds.map(id => byId.get(id)).filter(Boolean);
      if (!AppState.studioLoadedOnce && wishlistIds.some(id => String(id).startsWith('csp_')) && typeof window.loadCustomStudioPieces === 'function') {
        window.loadCustomStudioPieces().then(() => {
          if (AppState.currentRoute === 'wishlist') renderActiveView({ preserveScroll: true });
        }).catch(() => {});
      }

      return `
        <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-5 sm:pt-4 sm:pb-6 gap-4">
          <!-- Wishlist Header -->
          <div class="flex items-center justify-between gap-3 w-full min-h-[48px] sm:min-h-[52px] border-b border-[#e4e0d8] pb-3.5">
            <div class="flex items-center gap-3 min-w-0">
              <button type="button" onclick="window.handleBackButton('home')" aria-label="Go back to shopping" title="Back to Shopping" class="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-primary flex items-center justify-center shrink-0 active:scale-[0.95] transition cursor-pointer">
                <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
                <span class="sr-only">Back to Shopping</span>
              </button>
              <div class="min-w-0">
                <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight leading-tight truncate">Wishlist</h1>
              </div>
            </div>
          </div>

          ${products.length === 0 ? `
            <div id="vk-empty-wishlist-view" class="ram-card rounded-2xl border border-[#e4e0d8] bg-white px-6 py-8 sm:px-10 sm:py-12 text-center flex flex-col items-center gap-4 shadow-xs">
              <div class="relative w-44 h-36 sm:w-48 sm:h-40 flex items-center justify-center shrink-0 overflow-hidden">
                <img src="/empty-wishlist-vk.webp" alt="Vistāra Krafts character reading a keepsake journal" width="760" height="694" class="w-full h-full object-contain select-none" loading="eager" decoding="async" />
              </div>
              <h2 class="font-headline-sm text-xl text-primary font-bold">Your Wishlist is Empty</h2>
              <p class="text-xs text-on-surface-variant max-w-sm">Tap the heart icon on any resin formulation or floral keepsake to bookmark it for your next pour.</p>
              <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-xs cursor-pointer">Browse products</button>
            </div>
          ` : `
            <!-- Compact Luxury Wishlist Grid (2-col Mobile, 3-col Tablet, 4-col Desktop) -->
            <div id="wishlist-items-grid" class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4.5">
              ${products.map(p => renderWishlistItemCard(p)).join('')}
            </div>
          `}
        </div>
      `;
    }

    return { renderWishlistItemCard, renderWishlistView };
  }

  let api = null;

  global.VistaraWishlist = {
    init(nextDeps) {
      deps = Object.assign({}, deps, nextDeps || {});
      Store = deps.Store || global.Store;
      AppState = deps.AppState || global.AppState;
      if (!initialized) {
        initialized = true;
        api = bindHandlers();
      }
      return api;
    },
    renderWishlistItemCard(p) {
      return api ? api.renderWishlistItemCard(p) : '';
    },
    renderWishlistView() {
      return api ? api.renderWishlistView() : '';
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
