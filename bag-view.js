(function (global) {
  'use strict';

  let deps = {};

  function getStore() { return deps.Store || global.Store; }
  function esc(v) { return (deps.esc || global.esc || ((s) => String(s ?? '')))(v); }
  function formatINR(v) { return (deps.formatINR || global.formatINR || ((n) => '₹' + Number(n || 0).toLocaleString('en-IN')))(v); }
  function optimizeProductImgUrl(u, w) { return (deps.optimizeProductImgUrl || global.optimizeProductImgUrl || ((x) => x))(u, w); }
  function updateGlobalBadges() { if (typeof (deps.updateGlobalBadges || global.updateGlobalBadges) === 'function') (deps.updateGlobalBadges || global.updateGlobalBadges)(); }
  function renderActiveView(opts) { if (typeof (deps.renderActiveView || global.renderActiveView) === 'function') (deps.renderActiveView || global.renderActiveView)(opts); }
  function showBagButtonFeedback(el, ok) { if (typeof (deps.showBagButtonFeedback || global.showBagButtonFeedback) === 'function') (deps.showBagButtonFeedback || global.showBagButtonFeedback)(el, ok); }

  function getCartTrendingPicksState() {
    const allProducts = (getStore() && typeof getStore().getProducts === 'function' ? getStore().getProducts() : []) || [];
    const products = allProducts.filter(Boolean).slice(0, 4);
    const hasSynced = typeof getStore()?.hasCatalogSynced === 'function' ? getStore().hasCatalogSynced() : true;
    const syncError = typeof getStore()?.getCatalogSyncError === 'function' ? getStore().getCatalogSyncError() : null;
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    if (products.length > 0) {
      return {
        status: 'ready',
        products,
        sig: 'ready:' + products.map(p => `${p.id}:${p.price}:${p.image}:${p.badge || ''}`).join('|')
      };
    }
    if (syncError || isOffline) {
      return {
        status: isOffline ? 'offline' : 'error',
        products: [],
        error: syncError || 'You appear to be offline.',
        sig: isOffline ? 'offline' : 'error:' + String(syncError)
      };
    }
    if (!hasSynced) {
      return {
        status: 'loading',
        products: [],
        sig: 'loading'
      };
    }
    return {
      status: 'empty',
      products: [],
      sig: 'empty'
    };
  }

  function renderCartTrendingPicksInner(state) {
    const headerHtml = `
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-secondary text-lg" aria-hidden="true">auto_awesome</span>
          <h3 class="font-title-md text-sm sm:text-base font-bold text-primary tracking-tight">Trending Atelier Picks</h3>
        </div>
        <button type="button" onclick="window.navigateTo('catalog', 'all')" class="text-xs font-semibold text-secondary hover:underline cursor-pointer flex items-center gap-1">
          <span>Explore All</span>
          <span class="material-symbols-outlined text-sm" aria-hidden="true">chevron_right</span>
        </button>
      </div>
    `;

    if (state.status === 'ready') {
      return headerHtml + `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5">
          ${state.products.map(p => `
            <div onclick="window.navigateTo('product', '${esc(p.id)}')" class="ram-card p-2 sm:p-2.5 bg-white border border-[#e4e0d8] rounded-xl flex flex-col justify-between hover:shadow-sm transition-all cursor-pointer group">
              <div class="aspect-square w-full rounded-lg bg-surface-container overflow-hidden mb-2 relative">
                <img src="${esc(optimizeProductImgUrl(p.image, 360))}" alt="${esc(p.name)}" width="240" height="240" loading="lazy" decoding="async" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
                <span class="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[8.5px] sm:text-[9px] font-bold bg-primary/90 text-white leading-none">${esc(p.badge || 'Artisan')}</span>
              </div>
              <div class="flex flex-col gap-1 min-w-0">
                <h4 class="text-xs font-semibold text-primary truncate group-hover:text-secondary transition-colors">${esc(p.name)}</h4>
                <div class="flex items-center justify-between gap-1 mt-0.5">
                  <span class="font-spec-numeral font-bold text-xs text-primary">${formatINR(p.price)}</span>
                  <button type="button" onclick="event.stopPropagation(); window.addBagSuggestion('${esc(p.id)}')" aria-label="Add ${esc(p.name)} to bag" class="w-7 h-7 rounded-lg bg-primary hover:bg-primary-container text-white flex items-center justify-center active:scale-90 transition-transform cursor-pointer" title="Quick Add">
                    <span class="material-symbols-outlined text-sm" aria-hidden="true">add</span>
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    if (state.status === 'loading') {
      const skelCard = `
        <div class="ram-card p-2 sm:p-2.5 bg-white border border-[#e4e0d8] rounded-xl flex flex-col justify-between" aria-hidden="true">
          <div class="aspect-square w-full rounded-lg bg-[#f0ece3] mb-2 animate-pulse"></div>
          <div class="flex flex-col gap-1 min-w-0">
            <div class="h-4 w-4/5 rounded bg-[#ebe6dc] animate-pulse"></div>
            <div class="flex items-center justify-between gap-1 mt-0.5">
              <div class="h-4 w-14 rounded bg-[#ebe6dc] animate-pulse"></div>
              <div class="w-7 h-7 rounded-lg bg-[#efeae1] animate-pulse"></div>
            </div>
          </div>
        </div>
      `;
      return headerHtml + `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5" aria-busy="true" aria-label="Loading recommendations">
          ${skelCard + skelCard + skelCard + skelCard}
        </div>
      `;
    }

    if (state.status === 'offline' || state.status === 'error') {
      return headerHtml + `
        <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <p class="text-xs text-on-surface-variant">
            ${state.status === 'offline' ? 'You are offline. Reconnect to load Trending Atelier Picks.' : 'Could not load recommendations right now.'}
          </p>
          <button type="button" onclick="window.retryCartTrendingPicks()" class="min-h-[36px] px-4 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-xs font-bold text-primary cursor-pointer shrink-0">
            Retry
          </button>
        </div>
      `;
    }

    return headerHtml + `
      <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] text-center text-xs text-on-surface-variant">
        Explore the full catalogue to discover resin kits and keepsakes.
      </div>
    `;
  }

  window.retryCartTrendingPicks = function () {
    if (getStore() && typeof getStore().syncProductsFromSupabase === 'function') {
      getStore().syncProductsFromSupabase({ force: true }).catch(() => {});
    }
  };

  function renderCartView() {
    const summary = getStore().getCartSummary();
    const pinInfo = getStore().getPincodeInfo();
    const isFreeUnlocked = summary.subtotal >= summary.freeShippingThreshold && summary.subtotal > 0;
    const rawCartCount = typeof getStore().getCart === 'function' ? getStore().getCart().length : 0;
    const isCatalogVerifying = (rawCartCount > 0 && summary.cart.length === 0 && typeof getStore().hasCatalogSynced === 'function' && !getStore().hasCatalogSynced());
    const recState = getCartTrendingPicksState();

    return `
      <div class="cart-scroll-content flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-5 sm:pt-4 sm:pb-6 gap-4">
        <!-- Shopping Bag Header Navigation & Title -->
        <div class="flex items-center justify-between gap-3 w-full min-h-[48px] sm:min-h-[52px] border-b border-[#e4e0d8] pb-3.5">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" onclick="window.handleBackButton('catalog')" aria-label="Go back to catalogue" class="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-primary flex items-center justify-center shrink-0 active:scale-[0.95] transition cursor-pointer">
              <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
            </button>
            <div class="min-w-0">
              <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight leading-tight truncate">Shopping Bag</h1>
            </div>
          </div>
        </div>

        ${summary.cart.length === 0 && isCatalogVerifying ? `
          <!-- Reserved-space skeleton while verifying saved cart items against live catalogue -->
          <div id="cart-verifying-skeleton" class="flex flex-col gap-4 animate-pulse" aria-busy="true" aria-label="Verifying your bag">
            <div class="p-3 sm:p-3.5 rounded-2xl bg-[#f5f0e6] border border-[#e4e0d8] flex flex-col gap-2">
              <div class="h-4 w-56 rounded bg-[#e8e1d3]"></div>
              <div class="h-2 sm:h-2.5 w-full rounded-full bg-white/80"></div>
            </div>
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
              <div class="lg:col-span-7 flex flex-col gap-3">
                ${Array.from({ length: Math.min(Math.max(rawCartCount, 1), 4) }).map(() => `
                  <div class="ram-card p-3 sm:p-3.5 bg-white flex flex-col gap-2 min-w-0 rounded-xl border border-[#e6e2d8]">
                    <div class="flex gap-2.5 sm:gap-3.5 min-w-0">
                      <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-[#f0ece3] shrink-0"></div>
                      <div class="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div class="h-4 w-3/4 rounded bg-[#ebe6dc]"></div>
                        <div class="h-3 w-1/3 rounded bg-[#f3efe7]"></div>
                        <div class="flex items-center justify-between pt-1.5 border-t border-[#f2eee7]">
                          <div class="h-4 w-20 rounded bg-[#ebe6dc]"></div>
                          <div class="h-8 w-24 rounded-xl bg-[#f0ece3]"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
              <div class="lg:col-span-5 h-[320px] rounded-2xl bg-white border border-[#e6e2d8]"></div>
            </div>
          </div>
        ` : summary.cart.length === 0 ? `
          <div id="vk-empty-cart-view" class="ram-card rounded-2xl border border-[#e4e0d8] bg-white px-6 py-8 sm:px-10 sm:py-12 text-center flex flex-col items-center gap-4 shadow-xs">
            <div class="relative w-52 h-48 sm:w-60 sm:h-52 flex items-center justify-center shrink-0 overflow-hidden">
              <img src="./empty-cart-vk.webp" alt="Vistāra Krafts character sitting on an empty golden shopping cart with VK tag" class="w-full h-full object-contain select-none" loading="eager" decoding="async" />
            </div>
            <div class="space-y-1.5 max-w-sm mx-auto">
              <h2 class="font-serif text-xl sm:text-2xl text-primary font-bold tracking-tight">Your Bag is Empty</h2>
              <p class="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                Discover handcrafted resin keepsakes, serving boards, and studio-grade epoxy.
              </p>
            </div>
            <div id="cart-empty-shipping-banner" class="flex items-center gap-1.5 text-[11px] text-[#266b4e] font-semibold bg-[#f0f7f3] border border-[#266b4e]/20 px-3 py-1.5 rounded-full">
              <span class="material-symbols-outlined text-sm" aria-hidden="true">local_shipping</span>
              <span>Free Pan-India <span id="cart-empty-courier-name">${esc(getStore().getSettings()?.defaultCourier || 'DTDC Express')}</span> on orders over ₹<span id="cart-empty-threshold">${summary.freeShippingThreshold}</span></span>
            </div>
            <button type="button" onclick="window.navigateTo('catalog', 'all')" class="btn-shimmer inline-flex items-center justify-center min-h-[44px] h-11 w-full max-w-[260px] sm:w-auto sm:min-w-[220px] px-7 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-[13px] font-bold tracking-wide shadow-sm active:scale-[0.97] transition-all cursor-pointer">
              Browse products
            </button>
          </div>

          <!-- Curated Popular Favorites (Targeted In-Place Updates + Reserved Skeleton Grid) -->
          <div id="cart-trending-picks-section" data-rec-sig="${esc(recState.sig)}" class="flex flex-col gap-3 pt-2">
            ${renderCartTrendingPicksInner(recState)}
          </div>
        ` : `
          <!-- Free Shipping Progression Strip (Architecturally Bound to Authoritative Admin Settings) -->
          <div id="cart-free-shipping-strip" class="p-3 sm:p-3.5 rounded-2xl ${isFreeUnlocked ? 'bg-[#f0f7f3] border border-[#266b4e]/30' : 'bg-secondary-container/90 border border-secondary/20'} shadow-2xs flex flex-col gap-2 transition-colors duration-300">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <div id="cart-free-shipping-icon-wrap" class="flex items-center gap-1.5 sm:gap-2 ${isFreeUnlocked ? 'text-[#266b4e]' : 'text-primary'} min-w-0">
                <span id="cart-free-shipping-icon" class="material-symbols-outlined text-base sm:text-lg ${isFreeUnlocked ? 'text-[#266b4e] scale-110' : 'text-secondary'} shrink-0 transition-transform" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">${isFreeUnlocked ? 'verified' : 'local_shipping'}</span>
                <span id="cart-free-shipping-message" class="tracking-tight text-[11px] sm:text-xs break-words leading-tight">
                  ${isFreeUnlocked
                    ? 'Unlocked! Eligible for <strong class="text-[#266b4e]">Free Pan-India Express Delivery</strong> via DTDC &amp; Speed Post!'
                    : `Add <strong class="text-secondary font-bold font-spec-numeral">${formatINR(summary.amountToFreeShipping)}</strong> more for <strong>Free Express Delivery</strong>!`}
                </span>
              </div>
              <span id="cart-free-shipping-subtotal-fraction" class="font-spec-numeral font-bold ${isFreeUnlocked ? 'text-[#266b4e]' : 'text-primary'} text-[11px] sm:text-xs whitespace-nowrap bg-white/90 px-2 py-0.5 rounded-full border border-black/5 shadow-2xs shrink-0">${formatINR(summary.subtotal)} / ${formatINR(summary.freeShippingThreshold)}</span>
            </div>
            <div class="relative w-full bg-white/80 h-2 sm:h-2.5 rounded-full overflow-hidden p-0.5 border border-black/5">
              <div id="cart-free-shipping-bar" class="${isFreeUnlocked ? 'bg-gradient-to-r from-[#266b4e] to-emerald-400' : 'bg-gradient-to-r from-secondary to-[#d4af37]'} h-full rounded-full transition-all duration-700 ease-out shadow-xs" style="width: ${summary.shippingProgress}%;"></div>
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
            <!-- Left Column: Cart Line Items (7 cols) -->
            <div id="cart-line-items-container" class="lg:col-span-7 flex flex-col gap-3">
              ${summary.cart.map(item => {
                const effectiveUnit = getStore().getEffectiveUnitPrice(item);
                const isTierDiscounted = effectiveUnit < item.price;
                const rawVariant = (item.variantLabel || '').replace(/^[\s•·-]+|[\s•·-]+$/g, '').trim();
                const rawSize = (item.size || '').trim();
                const specParts = [];
                if (rawVariant) specParts.push(rawVariant);
                if (rawSize && !rawVariant.toLowerCase().includes(rawSize.toLowerCase())) {
                  specParts.push(rawSize);
                }
                const specLine = specParts.join(' • ');
                const itemId = item.cartItemId || item.productId || item.id;
                return `
                <div class="ram-card p-3 sm:p-3.5 bg-white flex flex-col gap-2 min-w-0 rounded-xl border border-[#e6e2d8]" data-cart-item-id="${esc(itemId)}" ${item.sku ? `data-item-sku="${esc(item.sku)}"` : ''}>
                  <div class="flex gap-2.5 sm:gap-3.5 min-w-0">
                    <img src="${esc(item.image)}" alt="${esc(item.name)}" width="64" height="64" decoding="async" onclick="window.navigateTo('product', '${esc(item.productId)}')" class="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover bg-surface-container shrink-0 cursor-pointer border border-[#e4e0d8]">
                    <div class="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div class="flex items-start justify-between gap-1.5">
                          <h2 onclick="window.navigateTo('product', '${esc(item.productId)}')" class="font-title-md text-xs sm:text-sm text-primary font-bold line-clamp-1 cursor-pointer hover:text-secondary break-words leading-tight">${esc(item.name)}</h2>
                          <button type="button" aria-label="Remove item" onclick="window.handleCartRemove('${esc(itemId)}')" class="w-9 h-9 min-w-[36px] min-h-[36px] rounded-lg text-on-surface-variant hover:text-error hover:bg-surface-container-low flex items-center justify-center shrink-0 cursor-pointer transition-colors active:scale-95 -mr-1 -mt-1">
                            <span class="material-symbols-outlined text-base" aria-hidden="true">close</span>
                          </button>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 mt-1">
                          ${rawSize ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md bg-[#faf8f5] border border-[#e4e0d8] text-[10.5px] font-semibold text-primary">Size: ${esc(rawSize)}</span>` : ''}
                          ${rawVariant && rawVariant.toLowerCase() !== rawSize.toLowerCase() ? `<span class="text-[11px] text-on-surface-variant font-normal break-words">${esc(rawVariant)}</span>` : ''}
                        </div>
                        ${item.customNote ? `<p class="text-[10px] text-[#9e3322] font-medium mt-0.5 truncate"><span class="font-semibold">Custom Note:</span> “${esc(item.customNote)}”</p>` : ''}
                        ${item.isOutOfStock ? `
                          <div class="mt-1.5 p-2 rounded-lg bg-[#ffe4de] text-[#9e3322] border border-[#f5c2b7] text-xs font-semibold flex items-center justify-between gap-2">
                            <div class="flex items-center gap-1.5 min-w-0">
                              <span class="material-symbols-outlined text-sm shrink-0" aria-hidden="true">inventory_2</span>
                              <span class="truncate">${esc(item.stockWarning || 'Currently Out of Stock')}</span>
                            </div>
                            <button type="button" onclick="window.handleCartRemove('${esc(itemId)}')" class="font-bold underline cursor-pointer shrink-0">Remove</button>
                          </div>
                        ` : ''}
                      </div>

                      <!-- Compact Integrated Price & Stepper Row ("Apple, Elevated" Clean Stack) -->
                      <div class="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-[#f2eee7]">
                        <div class="flex flex-col min-w-0 justify-center">
                          <div class="flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 min-w-0">
                            <span class="js-cart-item-total font-spec-numeral text-xs sm:text-sm font-bold text-primary" data-line-total="${effectiveUnit * item.qty}">${formatINR(effectiveUnit * item.qty)}</span>
                            <span class="js-cart-item-unit font-spec-numeral text-[10.5px] text-on-surface-variant">${formatINR(effectiveUnit)} × ${item.qty}</span>
                          </div>
                          <span class="js-cart-item-tier-badge text-[9.5px] font-semibold text-emerald-800 items-center gap-1 whitespace-nowrap mt-0.5 leading-none ${isTierDiscounted ? 'inline-flex' : 'hidden'}">
                            <span class="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"></span>
                            <span>Volume Tier Applied</span>
                          </span>
                        </div>
                        <div class="flex items-center bg-surface-container-low rounded-xl p-0.5 border border-[#e4e0d8] shrink-0">
                          <button type="button" aria-label="Decrease quantity" onclick="window.handleCartQty('${esc(itemId)}', -1)" class="w-8 h-8 min-w-[32px] min-h-[32px] rounded-lg bg-white text-primary flex items-center justify-center font-bold hover:bg-surface-container cursor-pointer transition-colors shadow-2xs active:scale-95">
                            <span class="material-symbols-outlined text-sm" aria-hidden="true">remove</span>
                          </button>
                          <span class="js-cart-item-qty font-spec-numeral text-xs font-bold px-2.5 text-primary">${item.qty}</span>
                          <button type="button" aria-label="Increase quantity" onclick="window.handleCartQty('${esc(itemId)}', 1)" class="w-8 h-8 min-w-[32px] min-h-[32px] rounded-lg bg-white text-primary flex items-center justify-center font-bold hover:bg-surface-container cursor-pointer transition-colors shadow-2xs active:scale-95">
                            <span class="material-symbols-outlined text-sm" aria-hidden="true">add</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              `;}).join('')}

              <!-- Pincode Dispatch Indicator Card (Tightened) -->
              <div class="ram-card p-3 sm:p-3.5 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-4 min-w-0 max-w-full overflow-hidden">
                <div class="flex items-start gap-2.5 min-w-0 flex-1 w-full sm:w-auto">
                  <div class="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center shrink-0 mt-0.5">
                    <span class="material-symbols-outlined text-base" aria-hidden="true">pin_drop</span>
                  </div>
                  <div class="min-w-0 flex-1">
                    ${(() => {
                    const cleanCity = (pinInfo.city || '')
                      .replace(/^Zone\s+PIN\s+\d+\s*\((.*?)\)$/i, '$1')
                      .replace(/^Zone\s+PIN\s+\d+/i, 'Pan-India Hub')
                      .replace(/^[\s()]+|[\s()]+$/g, '');
                    return `<p class="text-xs sm:text-sm font-bold text-primary break-words leading-snug">Delivering to PIN ${esc(pinInfo.pin)} (${esc(cleanCity || 'Pan-India Express Hub')})</p>`;
                  })()}
                    <p class="text-[11px] sm:text-xs text-on-surface-variant break-words leading-relaxed mt-0.5">${esc(pinInfo.courier)} • Guaranteed in ${esc(pinInfo.days)}</p>
                  </div>
                </div>
                <button type="button" onclick="window.promptChangePincode()" class="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold text-secondary underline hover:text-primary whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center transition-colors">Change PIN</button>
              </div>

              <!-- Right Column: Voucher + Single Unified Invoice Summary (5 cols) -->
            <div class="lg:col-span-5 flex flex-col gap-3 sm:gap-4 sticky top-20 min-w-0">
              <!-- Vouchers & Offers (Zero-Waste, Compact Luxury) -->
              ${(() => {
                const publicCoupons = getStore().getPublicCoupons ? getStore().getPublicCoupons() : {};
                const couponsList = Object.values(publicCoupons);
                const hasPublicOffers = couponsList.length > 0;
                return `
                <div class="ram-card p-3 sm:p-3.5 bg-white flex flex-col gap-2.5 min-w-0 border border-[#e6e2d8] rounded-xl shadow-2xs">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="w-6 h-6 rounded-md bg-[#faf8f5] border border-[#e6e2d8] flex items-center justify-center text-[#cda851]">
                        <span class="material-symbols-outlined text-sm" aria-hidden="true">local_activity</span>
                      </div>
                      <div>
                        <h3 class="text-xs sm:text-sm font-bold text-primary leading-tight">Promo Voucher</h3>
                        <p class="text-[10px] sm:text-[10.5px] text-on-surface-variant leading-tight">${hasPublicOffers ? 'Enter code or pick an offer below' : 'Enter your promo code'}</p>
                      </div>
                    </div>
                    <div id="cart-coupon-header-remove-btn-wrap" class="${summary.couponCode ? '' : 'hidden'}">
                      <button type="button" onclick="window.handleRemoveCoupon()" class="text-[11px] font-semibold text-rose-600 hover:text-rose-800 transition-colors cursor-pointer px-2 py-0.5 rounded-md hover:bg-rose-50" title="Remove applied coupon">
                        Remove
                      </button>
                    </div>
                  </div>

                  <!-- Input Bar (Compact 38px / 40px) -->
                  <form novalidate class="flex gap-2" onsubmit="event.preventDefault(); window.handleApplyCoupon();">
                    <div class="relative flex-1 min-w-0">
                      <input 
                        id="cart-coupon-input" 
                        type="text" 
                        value="${esc(summary.couponCode || summary.savedCouponCode || '')}" 
                        placeholder="PROMO CODE" 
                        oninput="window.clearCouponInlineError()"
                        aria-describedby="cart-coupon-feedback-container"
                        style="height: 40px; min-height: 40px;"
                        class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 font-spec-numeral text-[13px] font-semibold tracking-wider uppercase text-primary placeholder:text-gray-400 placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-all box-border leading-normal"
                      >
                    </div>
                    <button 
                      type="submit" 
                      style="height: 40px; min-height: 40px;"
                      class="h-10 min-h-[40px] px-4 rounded-[10px] bg-[#1c1b18] text-[#cda851] text-xs font-semibold tracking-wider hover:bg-[#2d2a24] active:scale-95 transition-all shrink-0 cursor-pointer shadow-2xs flex items-center justify-center"
                    >
                      <span>APPLY</span>
                    </button>
                  </form>

                  <!-- Feedback Banner: Active Applied State -->
                  <div id="cart-coupon-feedback-container" aria-live="polite">
                    ${summary.couponDiscount > 0 ? `
                      <div class="flex items-center justify-between p-2 rounded-lg bg-emerald-50/80 border border-emerald-200 text-xs">
                        <div class="flex items-center gap-1.5 text-[#266b4e] font-semibold">
                          <span class="material-symbols-outlined text-sm" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">check_circle</span>
                          <span>Code <strong>${esc(summary.couponCode)}</strong> — <span class="font-bold">${formatINR(summary.couponDiscount)} saved!</span></span>
                        </div>
                        <button type="button" onclick="window.handleRemoveCoupon()" class="text-[10.5px] font-bold text-emerald-800 hover:underline cursor-pointer">
                          Remove
                        </button>
                      </div>
                    ` : (summary.couponInvalidReason ? `
                      <div id="cart-coupon-warning" class="flex items-start gap-1.5 text-[#704600] bg-[#fff5e0] p-2 rounded-lg border border-[#fae2b4] text-xs font-medium">
                        <span class="material-symbols-outlined text-sm shrink-0 mt-0.5 text-[#b57c1e]" aria-hidden="true">info</span>
                        <span class="leading-snug">${esc(summary.couponInvalidReason)}</span>
                      </div>
                    ` : '')}
                  </div>

                  <!-- Available Public Offers (Only renders when hasPublicOffers is true) -->
                  ${hasPublicOffers ? `
                    <div class="pt-1.5 space-y-1.5 border-t border-[#f0ece4]">
                      <div class="flex items-center justify-between text-[10.5px] text-on-surface-variant font-semibold">
                        <span>Exclusive Offers (${couponsList.length})</span>
                        <span class="text-[9.5px] text-gray-400 font-normal">Tap to apply</span>
                      </div>
                      <div class="grid grid-cols-1 gap-1.5">
                        ${couponsList.map(c => {
                          const isApplied = summary.couponCode === c.code;
                          const isEligible = summary.subtotal >= c.minOrder;
                          const shortfall = c.minOrder - summary.subtotal;
                          return `
                            <div class="p-2.5 rounded-lg border transition-all ${isApplied ? 'bg-emerald-50/40 border-emerald-300 ring-1 ring-emerald-200' : 'bg-[#faf8f5]/70 border-[#e6e2d8] hover:border-[#cda851]/60'} flex items-center justify-between gap-2.5">
                              <div class="min-w-0 space-y-0.5">
                                <div class="flex items-center gap-1.5">
                                  <span class="inline-flex items-center px-1.5 py-0.5 rounded bg-[#1c1b18] text-[#cda851] font-mono font-bold text-[11px] tracking-wider">
                                    ${esc(c.code)}
                                  </span>
                                  <span class="text-xs font-bold text-primary">
                                    ${c.type === 'percent' ? `${c.value}% OFF` : `Flat ${formatINR(c.value)} OFF`}
                                  </span>
                                </div>
                                <p class="text-[10px] text-gray-500 leading-tight">
                                  ${c.minOrder > 0 ? `Orders above ${formatINR(c.minOrder)}` : 'No minimum order'}
                                  ${!isEligible && shortfall > 0 ? ` • <span class="text-amber-700 font-medium">Add ${formatINR(shortfall)}</span>` : ''}
                                </p>
                              </div>

                              <button 
                                type="button" 
                                onclick="window.quickSelectCoupon('${esc(c.code)}')" data-quick-coupon-code="${esc(c.code)}" class="shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                  isApplied 
                                    ? 'bg-emerald-600 text-white shadow-2xs' 
                                    : (isEligible 
                                        ? 'bg-[#1c1b18] text-[#cda851] hover:bg-[#2d2a24] active:scale-95 shadow-2xs' 
                                        : 'bg-surface-container-high text-gray-600 hover:bg-surface-container-highest border border-[#e4e0d8]')
                                }"
                              >
                                ${isApplied ? '✓ Applied' : 'Apply'}
                              </button>
                            </div>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  ` : ''}
                </div>
                `;
              })()}

              <!-- SINGLE Clean Invoice Summary -->
              <div id="order-invoice-summary" class="ram-card p-4 sm:p-5 bg-white flex flex-col gap-2.5">
                <h2 class="font-headline-sm text-base sm:text-lg text-primary font-bold border-b border-surface-container pb-2">Invoice Summary</h2>
                <div class="flex justify-between items-center text-xs sm:text-sm text-on-surface-variant">
                  <span id="cart-subtotal-items-label">Cart Subtotal (${summary.itemsCount} items)</span>
                  <span id="cart-subtotal" class="font-spec-numeral font-bold text-primary">${formatINR(summary.subtotal)}</span>
                </div>
                <div id="cart-voucher-discount-row" class="flex justify-between items-center text-xs sm:text-sm text-[#266b4e] font-medium ${summary.couponDiscount > 0 ? '' : 'hidden'}">
                  <span id="cart-voucher-discount-label">Promo Voucher (${esc(summary.couponCode)})</span>
                  <span id="cart-voucher-discount-val" class="font-spec-numeral font-bold">-${formatINR(summary.couponDiscount)}</span>
                </div>
                <div class="flex justify-between items-center text-xs sm:text-sm text-on-surface-variant">
                  <span>Delivery Charge</span>
                  <span id="cart-shipping-fee-val" class="font-spec-numeral font-bold ${summary.isFreeShipping ? 'text-[#266b4e]' : 'text-primary'}">
                    ${summary.isFreeShipping ? 'FREE' : (summary.shippingUnknown ? 'Calculated at checkout' : formatINR(summary.shippingFee))}
                  </span>
                </div>
                <div class="pt-2.5 mt-0.5 border-t border-surface-container flex justify-between items-baseline bg-surface-container-low p-3 rounded-xl">
                  <div>
                    <span class="font-headline-sm text-sm sm:text-base text-primary font-bold block">Total Payable</span>
                    <span class="text-[10.5px] text-on-surface-variant">All Taxes Included • Zero hidden charges</span>
                  </div>
                  <span id="total-payable" class="font-spec-numeral text-xl sm:text-2xl font-bold text-primary">${formatINR(summary.payable)}</span>
                </div>

                ${summary.hasOutOfStock ? `
                  <div class="mt-2 p-2.5 rounded-xl bg-[#ffe4de] border border-[#f5c2b7] text-[#9e3322] text-xs flex flex-col gap-2">
                    <div class="flex items-center gap-1.5 font-bold">
                      <span class="material-symbols-outlined text-base" aria-hidden="true">warning</span>
                      <span>Out-of-Stock Items in Bag (${summary.outOfStockCount})</span>
                    </div>
                    <p class="text-[11px] leading-relaxed">One or more items in your bag are currently out of stock. Please remove them to proceed with your order.</p>
                    <button type="button" onclick="window.handleRemoveAllOutOfStock()" class="w-full py-2 px-3 rounded-lg bg-[#9e3322] text-white font-bold text-xs hover:opacity-95 cursor-pointer">
                      Remove Out-of-Stock Items
                    </button>
                  </div>
                  <button type="button" disabled class="desktop-cart-checkout-btn w-full h-11 mt-1 rounded-xl bg-primary/40 text-on-primary/60 font-title-md text-sm font-bold items-center justify-center gap-2 cursor-not-allowed">
                    <span>Remove Out-of-Stock Items to Checkout</span>
                  </button>
                ` : `
                  <!-- Desktop In-Card Checkout Button (Hidden on Mobile to eliminate duplicate CTA, preserved on Desktop) -->
                  <button type="button" onclick="window.openCheckoutModal()" class="desktop-cart-checkout-btn hidden lg:flex btn-shimmer w-full h-11 sm:h-12 mt-1 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-title-md text-xs sm:text-sm font-bold items-center justify-center gap-2 shadow-md cursor-pointer active:scale-[0.99] transition-transform">
                    <span id="cart-desktop-checkout-btn-text">Proceed to Secure Checkout • ${formatINR(summary.payable)}</span>
                    <span class="material-symbols-outlined text-base sm:text-lg" aria-hidden="true">arrow_forward</span>
                  </button>
                `}

                <p class="text-[10.5px] text-center text-on-surface-variant pt-0.5 flex items-center justify-center gap-1.5">
                  <span class="material-symbols-outlined text-xs text-secondary" aria-hidden="true">lock</span>
                  <span>256-Bit Encrypted via <strong>Razorpay Payment Gateway</strong> • UPI, Cards &amp; NetBanking</span>
                </p>
              </div>
            </div>
          </div>

          <!-- Mobile Sticky Checkout Bar (Apple-Grade Thumb-Zone Priority Bar) -->
          <aside class="mobile-sticky-checkout-bar lg:hidden px-4 py-3">
            <div class="flex items-center justify-between gap-3 max-w-lg mx-auto">
              <div class="flex flex-col min-w-0 pr-1">
                <span class="text-[10px] text-on-surface-variant uppercase tracking-wider font-bold">Total Payable</span>
                <div class="flex items-baseline gap-1.5">
                  <span id="cart-sticky-total-payable" class="font-spec-numeral text-lg sm:text-xl font-extrabold text-primary tracking-tight">${formatINR(summary.payable)}</span>
                </div>
                <span id="cart-sticky-shipping-notice" class="text-[10px] text-on-surface-variant truncate">${summary.isFreeShipping ? '<span class="text-[#266b4e] font-semibold">Free Express Shipping</span>' : 'All Taxes Included'}</span>
              </div>
              ${summary.hasOutOfStock ? `
                <button type="button" onclick="window.handleRemoveAllOutOfStock()" class="h-12 px-5 rounded-xl bg-[#9e3322] hover:bg-[#85281a] text-white text-xs font-bold shadow-sm active:scale-[0.96] transition-all cursor-pointer shrink-0">
                  Remove Out of Stock
                </button>
              ` : `
                <button type="button" onclick="window.openCheckoutModal()" class="btn-shimmer flex-1 min-w-[130px] max-w-[215px] h-12 px-3 sm:px-5 rounded-xl bg-primary hover:bg-[#06244c] text-white font-title-md text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 sm:gap-2 shadow-[0_4px_16px_rgba(3,26,56,0.22)] active:scale-[0.96] transition-all cursor-pointer group shrink-0">
                  <span class="tracking-tight hidden xs:inline">Proceed to Checkout</span>
                  <span class="tracking-tight xs:hidden">Checkout</span>
                  <span class="material-symbols-outlined text-base transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true">arrow_forward</span>
                </button>
              `}
            </div>
          </aside>
        `}
      </div>
    `;
  }


  // Cart & Checkout Handlers
  window.handleCartQty = function (cartItemId, delta) {
    if (!cartItemId) return;
    const targetId = String(cartItemId).trim();
    const cart = getStore().getCart();
    const item = cart.find(i => i.cartItemId === targetId || i.productId === targetId || i.id === targetId);
    if (!item) return;

    if (delta > 0) {
      const maxStock = item.stockQuantity || 10;
      if (item.qty >= maxStock) {
        window.showToast('Maximum Artisan Stock Reached', `Only ${maxStock} units available for this handcrafted batch.`, {
          type: 'warning',
          icon: 'inventory_2'
        });
        return;
      }
    }

    const nextQty = item.qty + delta;
    if (nextQty <= 0) {
      // Delegate to optimistic slide-out removal
      window.handleCartRemove(targetId);
      return;
    }

    // 1. Synchronously update local store
    getStore().updateCartQty(targetId, delta, false);
    const newSummary = getStore().getCartSummary();
    const updatedItem = newSummary.cart.find(i => i.cartItemId === targetId || i.productId === targetId || i.id === targetId);
    if (!updatedItem) return;

    const effectiveUnit = getStore().getEffectiveUnitPrice(updatedItem);
    const isTierDiscounted = effectiveUnit < updatedItem.price;

    // 2. Surgical In-Place DOM Mutation of the Card
    let card = null;
    try {
      card = document.querySelector(`[data-cart-item-id="${CSS.escape(targetId)}"]`);
    } catch (_) {
      card = document.querySelector(`[data-cart-item-id="${targetId}"]`);
    }
    if (!card) {
      const allCards = document.querySelectorAll('[data-cart-item-id]');
      for (const c of allCards) {
        if (c.getAttribute('data-cart-item-id') === targetId) {
          card = c;
          break;
        }
      }
    }

    if (card) {
      const qtyEl = card.querySelector('.js-cart-item-qty');
      if (qtyEl) qtyEl.textContent = updatedItem.qty;

      const totalEl = card.querySelector('.js-cart-item-total');
      if (totalEl) {
        totalEl.textContent = formatINR(effectiveUnit * updatedItem.qty);
        totalEl.setAttribute('data-line-total', effectiveUnit * updatedItem.qty);
      }

      const unitEl = card.querySelector('.js-cart-item-unit');
      if (unitEl) {
        unitEl.textContent = `${formatINR(effectiveUnit)} × ${updatedItem.qty}`;
      }

      const tierBadge = card.querySelector('.js-cart-item-tier-badge');
      if (tierBadge) {
        if (isTierDiscounted) {
          tierBadge.classList.remove('hidden');
          tierBadge.classList.add('inline-flex');
        } else {
          tierBadge.classList.add('hidden');
          tierBadge.classList.remove('inline-flex');
        }
      }
    }

    // 3. Micro-reconcile invoice summary in-place
    reconcileCartInvoiceDom(newSummary);

    // 4. Update header badge with subtle bounce
    updateGlobalBadges();
  };

  // Micro-Reconciliation for Studio Bag Invoice Elements (Zero-Refresh, In-Place DOM Reconciliation)
  function reconcileCartInvoiceDom(summary) {
    if (!summary) summary = getStore().getCartSummary();
    const isFreeUnlocked = summary.subtotal >= summary.freeShippingThreshold && summary.subtotal > 0;

    // 1. Header Count
    const headerCount = document.getElementById('cart-header-count');
    if (headerCount) {
      headerCount.textContent = `(${summary.itemsCount})`;
    }

    // 2. Free Shipping Progression Strip
    const strip = document.getElementById('cart-free-shipping-strip');
    if (strip) {
      if (isFreeUnlocked) {
        strip.className = 'p-3 sm:p-3.5 rounded-2xl bg-[#f0f7f3] border border-[#266b4e]/30 shadow-2xs flex flex-col gap-2 transition-colors duration-300';
      } else {
        strip.className = 'p-3 sm:p-3.5 rounded-2xl bg-secondary-container/90 border border-secondary/20 shadow-2xs flex flex-col gap-2 transition-colors duration-300';
      }
    }

    const iconWrap = document.getElementById('cart-free-shipping-icon-wrap');
    if (iconWrap) {
      iconWrap.className = `flex items-center gap-1.5 sm:gap-2 ${isFreeUnlocked ? 'text-[#266b4e]' : 'text-primary'} min-w-0`;
    }

    const icon = document.getElementById('cart-free-shipping-icon');
    if (icon) {
      icon.className = `material-symbols-outlined text-base sm:text-lg ${isFreeUnlocked ? 'text-[#266b4e] scale-110' : 'text-secondary'} shrink-0 transition-transform`;
      icon.textContent = isFreeUnlocked ? 'verified' : 'local_shipping';
    }

    const message = document.getElementById('cart-free-shipping-message');
    if (message) {
      message.innerHTML = isFreeUnlocked
        ? 'Unlocked! Eligible for <strong class="text-[#266b4e]">Free Pan-India Express Delivery</strong> via DTDC &amp; Speed Post!'
        : `Add <strong class="text-secondary font-bold font-spec-numeral">${formatINR(summary.amountToFreeShipping)}</strong> more for <strong>Free Express Delivery</strong>!`;
    }

    const fraction = document.getElementById('cart-free-shipping-subtotal-fraction');
    if (fraction) {
      fraction.className = `font-spec-numeral font-bold ${isFreeUnlocked ? 'text-[#266b4e]' : 'text-primary'} text-[11px] sm:text-xs whitespace-nowrap bg-white/90 px-2 py-0.5 rounded-full border border-black/5 shadow-2xs shrink-0`;
      fraction.textContent = `${formatINR(summary.subtotal)} / ${formatINR(summary.freeShippingThreshold)}`;
    }

    const bar = document.getElementById('cart-free-shipping-bar');
    if (bar) {
      bar.className = `${isFreeUnlocked ? 'bg-gradient-to-r from-[#266b4e] to-emerald-400' : 'bg-gradient-to-r from-secondary to-[#d4af37]'} h-full rounded-full transition-all duration-700 ease-out shadow-xs`;
      bar.style.width = `${summary.shippingProgress}%`;
    }

    // 3. Invoice Summary Card
    const subtotalLabel = document.getElementById('cart-subtotal-items-label');
    if (subtotalLabel) {
      subtotalLabel.textContent = `Cart Subtotal (${summary.itemsCount} items)`;
    }

    const subtotalVal = document.getElementById('cart-subtotal');
    if (subtotalVal) {
      subtotalVal.textContent = formatINR(summary.subtotal);
    }

    const voucherRow = document.getElementById('cart-voucher-discount-row');
    const voucherDiscount = document.getElementById('cart-voucher-discount-val');
    const voucherLabel = document.getElementById('cart-voucher-discount-label');
    if (voucherRow) {
      if (summary.couponDiscount > 0) {
        voucherRow.classList.remove('hidden');
        if (voucherLabel) voucherLabel.textContent = `Voucher (${summary.couponCode})`;
        if (voucherDiscount) voucherDiscount.textContent = `-${formatINR(summary.couponDiscount)}`;
      } else {
        voucherRow.classList.add('hidden');
      }
    }

    const shippingFee = document.getElementById('cart-shipping-fee-val');
    if (shippingFee) {
      shippingFee.className = `font-spec-numeral font-bold ${summary.isFreeShipping ? 'text-[#266b4e]' : 'text-primary'}`;
      shippingFee.textContent = summary.isFreeShipping
        ? 'FREE'
        : (summary.shippingUnknown ? 'Calculated at checkout' : formatINR(summary.shippingFee));
    }

    const totalPayable = document.getElementById('total-payable');
    if (totalPayable) {
      totalPayable.textContent = formatINR(summary.payable);
    }

    const desktopBtnText = document.getElementById('cart-desktop-checkout-btn-text');
    if (desktopBtnText) {
      desktopBtnText.textContent = `Proceed to Secure Checkout • ${formatINR(summary.payable)}`;
    }

    // 4. Mobile Sticky Checkout Bar
    const stickyPayable = document.getElementById('cart-sticky-total-payable');
    if (stickyPayable) {
      stickyPayable.textContent = formatINR(summary.payable);
    }

    const stickyNotice = document.getElementById('cart-sticky-shipping-notice');
    if (stickyNotice) {
      stickyNotice.innerHTML = summary.isFreeShipping
        ? '<span class="text-[#266b4e] font-semibold">Free Express Shipping</span>'
        : 'All Taxes Included';
    }
  }

  window.handleCartRemove = function (cartItemId) {
    if (!cartItemId) return;
    const targetId = String(cartItemId).trim();

    let card = null;
    try {
      card = document.querySelector(`[data-cart-item-id="${CSS.escape(targetId)}"]`);
    } catch (_) {
      card = document.querySelector(`[data-cart-item-id="${targetId}"]`);
    }
    if (!card) {
      const allCards = document.querySelectorAll('[data-cart-item-id]');
      for (const c of allCards) {
        if (c.getAttribute('data-cart-item-id') === targetId) {
          card = c;
          break;
        }
      }
    }

    // 1. Optimistic UI (Visuals First): Smooth slide out and collapse height to 0px over 200ms
    if (card) {
      const origHeight = card.offsetHeight;
      card.style.overflow = 'hidden';
      card.style.transition = 'max-height 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), margin 0.22s ease-out, padding 0.22s ease-out, border-width 0.22s ease-out';
      card.style.maxHeight = origHeight + 'px';
      
      // Force layout reflow
      void card.offsetHeight;
      
      card.style.opacity = '0';
      card.style.transform = 'translateX(24px) scale(0.97)';
      card.style.maxHeight = '0px';
      card.style.paddingTop = '0px';
      card.style.paddingBottom = '0px';
      card.style.marginTop = '0px';
      card.style.marginBottom = '0px';
      card.style.borderWidth = '0px';
    }

    // 2. Halt Full Re-render: Synchronously update local store
    const newSummary = getStore().removeFromCart(targetId);
    updateGlobalBadges();

    // 3. Micro-Reconciliation: Update invoice and progress bar numbers in-place
    reconcileCartInvoiceDom(newSummary);

    // 4. Clean DOM removal & Empty Cart View Hand-off
    setTimeout(() => {
      if (card && card.parentNode) {
        card.remove();
      }
      if (newSummary.cart.length === 0) {
        const root = document.getElementById('app-view-root');
        if (root) {
          root.innerHTML = renderCartView();
        }
      }
    }, 220);

    // 5. Toast Feedback
    window.showToast('Item Removed from Bag', '', {
      type: 'info',
      icon: 'remove_shopping_cart'
    });

    // 6. Silent Background Sync with Supabase (if table exists)
    (async function syncCartDelete() {
      try {
        if (window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function') {
          const client = window.VistaraSupabase.getClient();
          if (client && typeof client.from === 'function') {
            const { error } = await client.from('cart').delete().eq('cart_item_id', targetId);
            const isTableMissing = !error ||
              error.code === 'PGRST205' ||
              error.code === '42P01' ||
              error.status === 404 ||
              (error.message && (
                error.message.includes('schema cache') ||
                error.message.includes('Could not find') ||
                error.message.includes('does not exist') ||
                error.message.includes('relation')
              ));
            if (error && !isTableMissing) {
              if (error.message && (error.message.includes('Failed to fetch') || error.message.includes('network') || error.message.includes('NetworkError'))) {
                throw error;
              }
            }
          }
        }
      } catch (err) {
        console.warn('[Cart Removal] Background Supabase deletion notice:', err);
        if (err && err.message && (err.message.includes('Failed to fetch') || err.message.includes('network'))) {
          window.showToast('Could not remove item. Please check your connection.', '', {
            type: 'error',
            icon: 'wifi_off'
          });
        }
      }
    })();
  };

  window.handleRemoveAllOutOfStock = function () {
    if (getStore() && typeof getStore().removeOutOfStockItems === 'function') {
      getStore().removeOutOfStockItems();
      updateGlobalBadges();
      renderActiveView();
      window.showToast('Out-of-Stock Items Removed', 'Your shopping bag has been refreshed.', {
        type: 'info',
        icon: 'cleaning_services'
      });
    }
  };

  window.handleSaveForLater = function (cartItemId, productId) {
    if (!getStore().isWishlisted(productId)) {
      getStore().toggleWishlist(productId);
    }
    getStore().removeFromCart(cartItemId);
    updateGlobalBadges();
    renderActiveView();
    const prod = getStore().getProductById(productId);
    window.showToast('Saved for Later', prod ? (prod.shortName || prod.name) : 'Moved item to your Wishlist', {
      type: 'success',
      icon: 'bookmark',
      action: {
        label: 'View →',
        onClick: () => {
          window.navigateTo('wishlist');
        }
      }
    });
  };

  window.clearCouponInlineError = function () {
    const input = document.getElementById('cart-coupon-input');
    if (input) {
      input.removeAttribute('aria-invalid');
      input.classList.remove('border-[#9e3322]', 'focus:border-[#9e3322]');
      input.classList.add('border-[#d1d1d6]');
    }
    const errEl = document.getElementById('cart-coupon-inline-error');
    if (errEl) errEl.remove();
  };

  function reconcileVoucherSectionDom(summary, applyResult = null) {
    if (!summary) summary = getStore().getCartSummary();

    const input = document.getElementById('cart-coupon-input');
    if (input) {
      if (summary.couponCode) {
        input.value = summary.couponCode;
        input.removeAttribute('aria-invalid');
        input.classList.remove('border-[#9e3322]', 'focus:border-[#9e3322]');
        input.classList.add('border-[#d1d1d6]');
      } else if (applyResult && applyResult.valid === false && !applyResult.removed) {
        // Keep the user's entered code visible on failed apply and mark invalid
        input.setAttribute('aria-invalid', 'true');
        input.classList.remove('border-[#d1d1d6]');
        input.classList.add('border-[#9e3322]', 'focus:border-[#9e3322]');
      } else {
        input.value = '';
        input.removeAttribute('aria-invalid');
        input.classList.remove('border-[#9e3322]', 'focus:border-[#9e3322]');
        input.classList.add('border-[#d1d1d6]');
      }
    }

    const headerRemoveWrap = document.getElementById('cart-coupon-header-remove-btn-wrap');
    if (headerRemoveWrap) {
      if (summary.couponCode) {
        headerRemoveWrap.classList.remove('hidden');
      } else {
        headerRemoveWrap.classList.add('hidden');
      }
    }

    const feedbackContainer = document.getElementById('cart-coupon-feedback-container');
    if (feedbackContainer) {
      if (summary.couponDiscount > 0) {
        feedbackContainer.innerHTML = `
          <div class="flex items-center justify-between p-2 rounded-lg bg-emerald-50/80 border border-emerald-200 text-xs">
            <div class="flex items-center gap-1.5 text-[#266b4e] font-semibold">
              <span class="material-symbols-outlined text-sm" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">check_circle</span>
              <span>Code <strong>${esc(summary.couponCode)}</strong> — <span class="font-bold">${formatINR(summary.couponDiscount)} saved!</span></span>
            </div>
            <button type="button" onclick="window.handleRemoveCoupon()" class="text-[10.5px] font-bold text-emerald-800 hover:underline cursor-pointer">
              Remove
            </button>
          </div>
        `;
      } else if (applyResult && applyResult.valid === false && !applyResult.removed) {
        const isMinOrder = applyResult.reason === 'min_order';
        feedbackContainer.innerHTML = isMinOrder ? `
          <div id="cart-coupon-inline-error" role="status" class="flex items-start gap-1.5 text-[#704600] bg-[#fff5e0] p-2 rounded-lg border border-[#fae2b4] text-xs font-medium">
            <span class="material-symbols-outlined text-sm shrink-0 mt-0.5 text-[#b57c1e]" aria-hidden="true">info</span>
            <span class="leading-snug">${esc(applyResult.message)}</span>
          </div>
        ` : `
          <div id="cart-coupon-inline-error" role="alert" class="flex items-start gap-1.5 text-[#9e3322] bg-red-50 p-2 rounded-lg border border-red-200 text-xs font-medium">
            <span class="material-symbols-outlined text-sm shrink-0 mt-0.5 text-[#9e3322]" aria-hidden="true">error</span>
            <span class="leading-snug">${esc(applyResult.message || 'Invalid coupon code.')}</span>
          </div>
        `;
      } else if (summary.couponInvalidReason) {
        feedbackContainer.innerHTML = `
          <div id="cart-coupon-warning" role="status" class="flex items-start gap-1.5 text-[#704600] bg-[#fff5e0] p-2 rounded-lg border border-[#fae2b4] text-xs font-medium">
            <span class="material-symbols-outlined text-sm shrink-0 mt-0.5 text-[#b57c1e]" aria-hidden="true">info</span>
            <span class="leading-snug">${esc(summary.couponInvalidReason)}</span>
          </div>
        `;
      } else {
        feedbackContainer.innerHTML = '';
      }
    }

    document.querySelectorAll('[data-quick-coupon-code]').forEach(btn => {
      const cCode = btn.getAttribute('data-quick-coupon-code');
      const isApplied = summary.couponCode === cCode;
      if (isApplied) {
        btn.className = 'shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer bg-emerald-600 text-white shadow-2xs';
        btn.textContent = '✓ Applied';
      } else {
        btn.className = 'shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer bg-[#1c1b18] text-[#cda851] hover:bg-[#2d2a24] active:scale-95 shadow-2xs';
        btn.textContent = 'Apply';
      }
    });

    reconcileCartInvoiceDom(summary);
  }

  window.handleApplyCoupon = function () {
    const rawCode = document.getElementById('cart-coupon-input')?.value || '';
    const code = rawCode.trim();
    const res = getStore().applyCoupon(code);
    const summary = getStore().getCartSummary();
    reconcileVoucherSectionDom(summary, res);
  };

  window.handleRemoveCoupon = function () {
    getStore().applyCoupon('');
    const summary = getStore().getCartSummary();
    reconcileVoucherSectionDom(summary, { removed: true });
  };

  window.quickSelectCoupon = function (code) {
    const res = getStore().applyCoupon(code);
    const summary = getStore().getCartSummary();
    reconcileVoucherSectionDom(summary, res);
  };


  window.addBagSuggestion = function (productId, btnEl) {
    const prod = getStore().getProductById(productId);
    if (!prod) {
      showBagButtonFeedback(btnEl, false);
      return;
    }
    getStore().addToCart(prod.id, null, 1);
    updateGlobalBadges();
    showBagButtonFeedback(btnEl, true);
  };


  function reconcileActiveCartView() {
    const StoreRef = getStore();
    const renderedCards = Array.from(document.querySelectorAll('#cart-line-items-container [data-cart-item-id]'));
    if (typeof StoreRef !== 'undefined' && typeof StoreRef.getCartSummary === 'function') {
      const summary = StoreRef.getCartSummary();
      if (renderedCards.length > 0) {
        const renderedIds = renderedCards.map((el) => el.getAttribute('data-cart-item-id') || '').join('|');
        const nextIds = (summary.cart || []).map((i) => String(i.cartItemId || i.productId || i.id || '')).join('|');
        if (renderedIds === nextIds) {
          reconcileCartInvoiceDom(summary);
          updateGlobalBadges();
          return true;
        }
      } else if (summary.cart.length === 0 && document.getElementById('vk-empty-cart-view')) {
        const rawCartCount = typeof StoreRef.getCart === 'function' ? StoreRef.getCart().length : 0;
        const isCatalogVerifying = (rawCartCount > 0 && typeof StoreRef.hasCatalogSynced === 'function' && !StoreRef.hasCatalogSynced());
        if (!isCatalogVerifying) {
          const bannerCourier = document.getElementById('cart-empty-courier-name');
          const bannerThresh = document.getElementById('cart-empty-threshold');
          if (bannerCourier) bannerCourier.textContent = StoreRef.getSettings()?.defaultCourier || 'DTDC Express';
          if (bannerThresh) bannerThresh.textContent = String(summary.freeShippingThreshold);
          const recSection = document.getElementById('cart-trending-picks-section');
          const recState = getCartTrendingPicksState();
          if (recSection && recSection.dataset.recSig !== recState.sig) {
            recSection.innerHTML = renderCartTrendingPicksInner(recState);
            recSection.dataset.recSig = recState.sig;
          }
          updateGlobalBadges();
          return true;
        }
      }
    }
    return false;
  }

  global.VistaraBag = {
    init(nextDeps = {}) {
      deps = { ...deps, ...nextDeps };
    },
    renderCartView,
    reconcileActiveCartView,
    reconcileCartInvoiceDom,
    reconcileVoucherSectionDom,
    getCartTrendingPicksState,
    renderCartTrendingPicksInner
  };
})(typeof window !== 'undefined' ? window : globalThis);
