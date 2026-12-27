(function (global) {
  'use strict';

  let deps = {};
  let Store = null;
  let AppState = null;
  let initialized = false;

  function esc(v) { return (deps.esc || global.esc || ((s) => String(s ?? '')))(v); }
  function renderActiveView(opts) { if (typeof (deps.renderActiveView || global.renderActiveView) === 'function') (deps.renderActiveView || global.renderActiveView)(opts); }
  function renderOrdersSkeletonHtml() { return typeof deps.renderOrdersSkeletonHtml === 'function' ? deps.renderOrdersSkeletonHtml() : ''; }
  function optimizeProductImgUrl(url, width) {
    const fn = deps.optimizeProductImgUrl || global.optimizeProductImgUrl;
    return typeof fn === 'function' ? fn(url, width) : url;
  }

  function bindHandlers() {
    const window = global;
    const document = global.document;

  function resolveOrderItemImage(item) {
    const FALLBACK = '/vistara-krafts-logo-128.webp';
    const isValidImg = (val) => {
      if (!val || typeof val !== 'string') return false;
      const s = val.trim();
      if (!s) return false;
      if (s.startsWith('./assets/') || s.includes('via.placeholder')) return false;
      return true;
    };
    const extractProdImg = (prod) => {
      if (!prod) return '';
      if (isValidImg(prod.image)) return prod.image;
      if (Array.isArray(prod.images) && isValidImg(prod.images[0])) return prod.images[0];
      return '';
    };
    if (!item) return FALLBACK;

    if (typeof Store !== 'undefined' && Store) {
      const customProds = typeof Store.getCustomOrderProducts === 'function' ? (Store.getCustomOrderProducts() || []) : [];
      const regularProds = typeof Store.getProducts === 'function' ? (Store.getProducts() || []) : [];
      const allLive = [...customProds, ...regularProds];

      // 1. Match live product by ID (Store.getProductById + custom order products)
      const pid = item.productId || item.product_id || item.id;
      if (pid) {
        let liveProd = null;
        if (typeof Store.getProductById === 'function') {
          liveProd = Store.getProductById(pid) || null;
        }
        if (!liveProd) {
          liveProd = customProds.find(p => p && String(p.id) === String(pid)) || null;
        }
        const liveImg = extractProdImg(liveProd);
        if (liveImg) return optimizeProductImgUrl(liveImg, 160);
      }

      // 2. Match live product by SKU or case-insensitive productName / name
      const itemSku = String(item.sku || '').trim();
      const targetName = String(item.productName || item.name || '').toLowerCase().trim();
      if (itemSku || targetName) {
        const matched = allLive.find(p => {
          if (!p) return false;
          if (itemSku && p.sku && String(p.sku).trim() === itemSku) return true;
          if (targetName) {
            const pName = String(p.name || '').toLowerCase().trim();
            const pShort = String(p.shortName || '').toLowerCase().trim();
            if (pName === targetName || pShort === targetName) return true;
          }
          return false;
        });
        const matchedImg = extractProdImg(matched);
        if (matchedImg) return optimizeProductImgUrl(matchedImg, 160);
      }
    }

    // 3. Fallback to saved order snapshot
    const rawImg = item.productImage || item.image || item.img || '';
    if (isValidImg(rawImg)) return optimizeProductImgUrl(rawImg, 160);

    // 4. Final fallback
    return FALLBACK;
  }

  function getOrderStatusMeta(ord) {
    const os = String(ord?.orderStatus || ord?.status || 'pending').toLowerCase().trim();
    const ps = String(ord?.paymentStatus || '').toLowerCase().trim();
    if (os === 'payment_failed' || ps === 'failed') {
      return { key: 'failed', label: 'Payment Failed', icon: 'error_outline', iconBg: 'bg-red-50 text-[#9e3322]', badgeClass: 'bg-red-50 text-[#9e3322] border-red-200' };
    }
    if (os === 'cancelled' || os === 'canceled' || os === 'refunded') {
      return { key: 'cancelled', label: os === 'refunded' ? 'Refunded' : 'Cancelled', icon: 'cancel', iconBg: 'bg-slate-100 text-slate-600', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
    if (os === 'delivered' || os === 'completed') {
      return { key: 'delivered', label: 'Delivered', icon: 'check_circle', iconBg: 'bg-emerald-50 text-emerald-700', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    }
    if (os === 'out_for_delivery') {
      return { key: 'shipped', label: 'Out for Delivery', icon: 'local_shipping', iconBg: 'bg-blue-50 text-blue-700', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' };
    }
    if (os === 'shipped' || os === 'dispatched' || os === 'in_transit') {
      return { key: 'shipped', label: 'Shipped', icon: 'local_shipping', iconBg: 'bg-blue-50 text-blue-700', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' };
    }
    if (os === 'packed' || os === 'ready_to_ship') {
      return { key: 'processing', label: 'Packed & Ready', icon: 'inventory_2', iconBg: 'bg-amber-50 text-amber-800', badgeClass: 'bg-amber-50 text-amber-900 border-amber-200' };
    }
    if (os === 'processing' || os === 'in_production') {
      return { key: 'processing', label: ord?.isCustom ? 'Crafting in Studio' : 'Processing', icon: ord?.isCustom ? 'spa' : 'inventory_2', iconBg: 'bg-[#faf5eb] text-[#9e3322]', badgeClass: 'bg-[#faf5eb] text-[#9e3322] border-[#e8dcc8]' };
    }
    if (os === 'confirmed') {
      return { key: 'confirmed', label: 'Confirmed', icon: 'verified', iconBg: 'bg-[#faf5eb] text-[#9e3322]', badgeClass: 'bg-[#faf5eb] text-[#9e3322] border-[#e8dcc8]' };
    }
    return { key: 'pending', label: 'Order Placed', icon: 'schedule', iconBg: 'bg-[#faf5eb] text-[#9e3322]', badgeClass: 'bg-[#faf5eb] text-[#9e3322] border-[#e8dcc8]' };
  }

  function resolveOrderTrackingUrl(courier, awb) {
    const cleanAwb = String(awb || '').trim();
    if (!cleanAwb || /^(pending|n\/a|na|tbd|-)$/i.test(cleanAwb)) return null;
    const c = String(courier || '').toLowerCase();
    const enc = encodeURIComponent(cleanAwb);
    if (c.includes('delhivery')) return `https://www.delhivery.com/track/package/${enc}`;
    if (c.includes('bluedart') || c.includes('blue dart')) return `https://www.bluedart.com/tracking?trackFor=0&trackNo=${enc}`;
    if (c.includes('dtdc')) return `https://www.dtdc.in/tracking.asp?strCnno=${enc}`;
    if (c.includes('xpressbees')) return `https://www.xpressbees.com/track?awb=${enc}`;
    if (c.includes('ekart')) return `https://ekartlogistics.com/track/${enc}`;
    if (c.includes('india post') || c.includes('indiapost')) return `https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx?consignment=${enc}`;
    if (c.includes('shadowfax')) return `https://tracker.shadowfax.in/#/track?awb=${enc}`;
    return `https://shiprocket.co/tracking/${enc}`;
  }

  function formatOrderShortDate(rawDate) {
    if (!rawDate) return '';
    try {
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch (_e) {
      return '';
    }
  }

  function renderOrdersView() {
    const allOrdersRaw = (typeof Store !== 'undefined' && typeof Store.getOrders === 'function') ? Store.getOrders() : [];
    const failedOrdersRaw = (typeof Store !== 'undefined' && typeof Store.getFailedPaymentOrders === 'function') ? Store.getFailedPaymentOrders() : [];
    const hasSynced = typeof Store !== 'undefined' && typeof Store.hasOrdersSynced === 'function' ? Store.hasOrdersSynced() : true;
    const isSyncing = typeof Store !== 'undefined' && typeof Store.isOrdersSyncing === 'function' ? Store.isOrdersSyncing() : false;

    const authSess = (typeof Store !== 'undefined' && typeof Store.getAuthSession === 'function') ? Store.getAuthSession() : null;
    const isLoggedIn = Boolean(authSess && authSess.isLoggedIn);

    if (isLoggedIn && (!hasSynced || isSyncing) && allOrdersRaw.length === 0 && failedOrdersRaw.length === 0) {
      return renderOrdersSkeletonHtml();
    }

    const q = (AppState.orderSearchQuery || '').trim().toLowerCase();
    const matchesSearch = (o) => {
      if (!q) return true;
      const num = String(o.orderNumber || o.order_number || o.orderId || o.id || '').toLowerCase();
      const id = String(o.orderId || o.id || '').toLowerCase();
      const itemMatch = Array.isArray(o.items) && o.items.some(it => String(it.productName || it.name || '').toLowerCase().includes(q));
      return num.includes(q) || id.includes(q) || itemMatch;
    };

    const failedIds = new Set(failedOrdersRaw.map(o => String(o.orderId || o.id || '')));
    const mainOrdersRaw = allOrdersRaw.filter(o => !failedIds.has(String(o.orderId || o.id || '')));
    const orders = mainOrdersRaw.filter(matchesSearch);
    const failedOrders = failedOrdersRaw.filter(matchesSearch);

    const justConfirmedId = AppState.justConfirmedOrderId ? String(AppState.justConfirmedOrderId).replace(/^#/, '').trim() : '';

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-24 sm:pt-4 sm:pb-6 gap-4">
        <!-- Page Header -->
        <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 w-full min-h-[48px] sm:min-h-[52px] border-b border-[#e4e0d8] pb-3.5">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" onclick="window.handleBackButton('catalog')" aria-label="Go back to catalogue" class="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-primary flex items-center justify-center shrink-0 active:scale-[0.95] transition cursor-pointer">
              <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
            </button>
            <div class="min-w-0">
              <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight leading-tight truncate">My Orders</h1>
            </div>
          </div>
          ${allOrdersRaw.length > 0 ? `
            <div class="w-full sm:w-72">
              <label for="account-order-search" class="sr-only">Search orders</label>
              <div class="relative flex items-center">
                <span class="material-symbols-outlined text-base text-outline absolute left-3 pointer-events-none" aria-hidden="true">search</span>
                <input id="account-order-search" type="search" value="${esc(AppState.orderSearchQuery)}" oninput="window.setAccountOrderSearch(this.value)" placeholder="Search by product name or order ID..." style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] pl-9 pr-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition box-border leading-normal">
              </div>
            </div>
          ` : ''}
        </div>

        ${justConfirmedId ? `
          <div class="rounded-2xl bg-emerald-50/90 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="material-symbols-outlined text-emerald-700 text-[20px] shrink-0">check_circle</span>
              <p class="text-xs sm:text-sm font-medium text-emerald-950 truncate">Order #${esc(justConfirmedId)} is confirmed.</p>
            </div>
            <button type="button" onclick="window.openOrderDetails('${esc(justConfirmedId)}')" class="text-xs font-bold text-emerald-800 hover:underline shrink-0 cursor-pointer">View</button>
          </div>
        ` : ''}

        ${failedOrders.length > 0 ? `
          <div class="rounded-2xl bg-white border border-[#eed7d2] overflow-hidden shadow-[0_1px_3px_rgba(20,25,38,0.03)]">
            <div class="px-4 py-3 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-[#fdf4f2] text-[#9e3322] flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-[20px]">error_outline</span>
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-bold text-primary truncate">Your failed order${failedOrders.length > 1 ? 's' : ''}</p>
                  <p class="text-xs text-on-surface-variant">${failedOrders.length} order${failedOrders.length === 1 ? '' : 's'}</p>
                </div>
              </div>
              ${(() => {
                const firstFailedId = String(failedOrders[0].orderId || failedOrders[0].id || '');
                return failedOrders.length === 1
                  ? `<button type="button" onclick="window.openOrderDetails('${esc(firstFailedId)}')" class="px-4 py-1.5 rounded-lg border border-[#9e3322]/40 text-[#9e3322] text-xs font-semibold hover:bg-[#fdf4f2] active:scale-95 transition cursor-pointer shrink-0">View</button>`
                  : `<button type="button" onclick="const el=document.getElementById('vk-failed-orders-list'); if(el) el.classList.toggle('hidden');" class="px-4 py-1.5 rounded-lg border border-[#9e3322]/40 text-[#9e3322] text-xs font-semibold hover:bg-[#fdf4f2] active:scale-95 transition cursor-pointer shrink-0">View</button>`;
              })()}
            </div>
            ${failedOrders.length > 1 ? `
              <div id="vk-failed-orders-list" class="hidden border-t border-[#f3e4e1] divide-y divide-[#f3e4e1] bg-[#fdfaf9]">
                ${failedOrders.slice(0, 5).map(fo => {
                  const fId = String(fo.orderId || fo.id || '');
                  const fDisplay = String(fo.orderNumber || fo.order_number || fId).replace(/^#/, '');
                  const fTotal = Number(fo.total || fo.totalAmount || 0);
                  const fDate = formatOrderShortDate(fo.createdAt || fo.created_at);
                  const firstItem = (Array.isArray(fo.items) && fo.items[0]) ? fo.items[0].productName : 'Order items';
                  return `
                    <div onclick="window.openOrderDetails('${esc(fId)}')" class="px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#fdf4f2] transition">
                      <div class="min-w-0">
                        <p class="text-xs font-semibold text-primary truncate">${esc(firstItem)}</p>
                        <p class="text-[11px] text-on-surface-variant">#${esc(fDisplay)}${fDate ? ` · ${esc(fDate)}` : ''}</p>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <span class="text-xs font-bold text-primary">₹${fTotal.toLocaleString('en-IN')}</span>
                        <span class="material-symbols-outlined text-[18px] text-[#9e3322]">chevron_right</span>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : ''}
          </div>
        ` : ''}

        ${orders.length === 0 ? `
          <div class="ram-card rounded-2xl border border-[#e4e0d8] bg-white px-6 py-8 sm:px-10 sm:py-12 text-center flex flex-col items-center gap-4 shadow-xs">
            <div class="relative w-52 h-48 sm:w-60 sm:h-52 flex items-center justify-center shrink-0 overflow-hidden">
              <img src="/empty-orders-vk.webp" alt="Vistāra Krafts character in an open keepsake shipping box" width="760" height="506" class="w-full h-full object-contain select-none" loading="eager" decoding="async" />
            </div>
            <div class="space-y-1.5 max-w-sm mx-auto">
              <h2 class="font-serif text-xl sm:text-2xl text-primary font-bold tracking-tight">${allOrdersRaw.length === 0 ? 'No Orders Yet' : 'No Matching Orders'}</h2>
              <p class="text-xs sm:text-sm text-on-surface-variant leading-relaxed">${allOrdersRaw.length === 0 ? 'Your handcrafted commissions, studio updates, and express tracking will appear here.' : 'Try a different order ID, product name, or clear your search.'}</p>
            </div>
            ${allOrdersRaw.length === 0 ? `
              <button type="button" onclick="window.navigateTo('catalog', 'all')" class="btn-shimmer inline-flex items-center justify-center min-h-[44px] h-11 w-full max-w-[260px] sm:w-auto sm:min-w-[220px] px-7 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-[13px] font-bold tracking-wide shadow-sm active:scale-[0.97] transition-all cursor-pointer">
                Browse products
              </button>
            ` : `
              <button type="button" onclick="window.setAccountOrderSearch('', true)" class="btn-shimmer inline-flex items-center justify-center min-h-[44px] h-11 w-full max-w-[260px] sm:w-auto sm:min-w-[220px] px-7 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-[13px] font-bold tracking-wide shadow-sm active:scale-[0.97] transition-all cursor-pointer">Show All Orders</button>
            `}
          </div>
        ` : `
          <div class="space-y-3.5">
            ${orders.map(ord => {
              const cleanOrderId = String(ord.orderId || ord.id || '').replace(/^#/, '').trim();
              const statusMeta = getOrderStatusMeta(ord);
              const totalAmt = Number(ord.total ?? ord.totalAmount ?? 0);
              const shortDate = formatOrderShortDate(ord.createdAt || ord.created_at);
              const items = Array.isArray(ord.items) ? ord.items : [];
              const thumbs = items.slice(0, 4);
              const extraCount = items.length > 4 ? items.length - 4 : 0;
              const firstTitle = items[0] ? (items[0].productName || items[0].name || 'Handcrafted Piece') : 'Vistāra Krafts Order';
              const extraItemsLabel = items.length > 1 ? ` + ${items.length - 1} more` : '';
              const trackUrl = resolveOrderTrackingUrl(ord.courier || ord.courier_name, ord.awb || ord.tracking_number);
              const canRate = statusMeta.key === 'delivered' && items.some(it => it && it.productId);
              const firstRatePid = canRate ? (items.find(it => it && it.productId)?.productId || '') : '';
              const isMenuOpen = AppState.openOrderMenuId === cleanOrderId;

              return `
                <article onclick="window.openOrderDetails('${esc(cleanOrderId)}')" class="relative rounded-2xl bg-white border border-[#e6e1d8] overflow-hidden shadow-[0_1px_3px_rgba(20,25,38,0.03)] hover:border-[#cfc7b8] transition-all cursor-pointer">
                  <div class="p-4 pb-3.5">
                    <div class="flex items-start justify-between gap-3">
                      <div class="flex items-center gap-3 min-w-0">
                        <div class="w-11 h-11 rounded-xl ${statusMeta.iconBg} flex items-center justify-center shrink-0">
                          <span class="material-symbols-outlined text-[22px]">${statusMeta.icon}</span>
                        </div>
                        <div class="min-w-0">
                          <div class="flex items-center gap-2">
                            <h2 class="text-[15px] sm:text-base font-bold text-primary truncate">${esc(statusMeta.label)}</h2>
                            ${ord.isCustom ? '<span class="px-1.5 py-0.5 rounded-md bg-[#faf5eb] text-[#9e3322] text-[10px] font-bold uppercase tracking-wider shrink-0">Custom</span>' : ''}
                          </div>
                          <p class="text-xs text-on-surface-variant mt-0.5">₹${totalAmt.toLocaleString('en-IN')}${shortDate ? ` · ${esc(shortDate)}` : ''}</p>
                        </div>
                      </div>

                      <div class="relative shrink-0" onclick="event.stopPropagation()">
                        <button type="button" onclick="window.toggleOrderCardMenu(event, '${esc(cleanOrderId)}')" aria-label="Order options" aria-expanded="${isMenuOpen ? 'true' : 'false'}" class="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition cursor-pointer">
                          <span class="material-symbols-outlined text-[20px]">more_vert</span>
                        </button>
                        <div data-order-menu="${esc(cleanOrderId)}" class="${isMenuOpen ? '' : 'hidden '}absolute right-0 top-9 z-30 w-44 rounded-xl bg-white border border-[#e4dfd6] shadow-lg py-1.5 text-left">
                          <button type="button" onclick="window.openOrderDetails('${esc(cleanOrderId)}')" class="w-full px-3.5 py-2 text-xs font-medium text-primary hover:bg-surface-container-low flex items-center gap-2 cursor-pointer">
                            <span class="material-symbols-outlined text-[16px]">receipt_long</span>View Details
                          </button>
                          ${statusMeta.key !== 'failed' ? `
                            <button type="button" onclick="window.closeAllOrderMenus(); window.openOrderInvoiceModal('${esc(cleanOrderId)}')" class="w-full px-3.5 py-2 text-xs font-medium text-primary hover:bg-surface-container-low flex items-center gap-2 cursor-pointer">
                              <span class="material-symbols-outlined text-[16px]">description</span>Download Invoice
                            </button>
                          ` : ''}
                          ${items.length > 0 ? `
                            <button type="button" onclick="window.closeAllOrderMenus(); window.handleReorder('${esc(cleanOrderId)}')" class="w-full px-3.5 py-2 text-xs font-medium text-primary hover:bg-surface-container-low flex items-center gap-2 cursor-pointer">
                              <span class="material-symbols-outlined text-[16px]">replay</span>Buy Again
                            </button>
                          ` : ''}
                          ${trackUrl ? `
                            <a href="${esc(trackUrl)}" target="_blank" rel="noopener noreferrer" onclick="window.closeAllOrderMenus()" class="w-full px-3.5 py-2 text-xs font-medium text-primary hover:bg-surface-container-low flex items-center gap-2">
                              <span class="material-symbols-outlined text-[16px]">local_shipping</span>Track Order
                            </a>
                          ` : ''}
                          <button type="button" onclick="window.closeAllOrderMenus(); window.openOrderSupport('${esc(cleanOrderId)}')" class="w-full px-3.5 py-2 text-xs font-medium text-primary hover:bg-surface-container-low flex items-center gap-2 cursor-pointer">
                            <span class="material-symbols-outlined text-[16px]">help_outline</span>Get Help
                          </button>
                        </div>
                      </div>
                    </div>

                    ${thumbs.length > 0 ? `
                      <div class="flex items-center gap-2.5 mt-3.5 overflow-hidden">
                        ${thumbs.map((it, idx) => `
                          <div class="relative w-14 h-14 rounded-xl border border-[#ece8e0] bg-[#faf8f4] overflow-hidden shrink-0">
                            <img src="${esc(resolveOrderItemImage(it))}" alt="${esc(it.productName || 'Order item')}" loading="lazy" onerror="this.onerror=null;this.src='/vistara-krafts-logo-128.webp';" class="w-full h-full object-cover">
                            ${idx === 3 && extraCount > 0 ? `
                              <div class="absolute inset-0 bg-primary/70 text-white text-xs font-bold flex items-center justify-center">+${extraCount}</div>
                            ` : ''}
                          </div>
                        `).join('')}
                      </div>
                    ` : `
                      <p class="text-[13px] font-medium text-primary/90 truncate mt-3">${esc(firstTitle)}${extraItemsLabel ? `<span class="text-on-surface-variant font-normal">${esc(extraItemsLabel)}</span>` : ''}</p>
                    `}
                  </div>

                  ${(() => {
                    const actions = [];
                    if (trackUrl) {
                      actions.push(`<a href="${esc(trackUrl)}" target="_blank" rel="noopener noreferrer" class="py-3 px-3 text-center text-xs sm:text-[13px] font-semibold text-primary hover:bg-[#faf8f4] transition">Track order</a>`);
                    }
                    if (items.length > 0 && statusMeta.key !== 'failed') {
                      actions.push(`<button type="button" onclick="window.handleReorder('${esc(cleanOrderId)}')" class="py-3 px-3 text-center text-xs sm:text-[13px] font-semibold text-primary hover:bg-[#faf8f4] transition cursor-pointer">Reorder</button>`);
                    }
                    if (canRate && firstRatePid && actions.length < 2) {
                      actions.push(`<button type="button" onclick="window.openReviewSheet('${esc(firstRatePid)}')" class="py-3 px-3 text-center text-xs sm:text-[13px] font-semibold text-primary hover:bg-[#faf8f4] transition cursor-pointer">Rate order</button>`);
                    }
                    if (actions.length === 0) return '';
                    return `<div class="grid grid-flow-col auto-cols-fr border-t border-[#ede9e0] divide-x divide-[#ede9e0]" onclick="event.stopPropagation()">${actions.join('')}</div>`;
                  })()}
                </article>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  }

  function renderOrderDetailView() {
    const orderId = String(AppState.currentOrderId || '').replace(/^#/, '').trim();
    const allPool = [
      ...((typeof Store !== 'undefined' && typeof Store.getOrders === 'function') ? Store.getOrders() : []),
      ...((typeof Store !== 'undefined' && typeof Store.getFailedPaymentOrders === 'function') ? Store.getFailedPaymentOrders() : [])
    ];
    const targetNorm = orderId.toLowerCase();
    const ord = orderId ? (allPool.find(o => {
      if (!o) return false;
      const oid = String(o.orderId || o.id || '').replace(/^#/, '').trim().toLowerCase();
      const onum = String(o.orderNumber || o.order_number || '').replace(/^#/, '').trim().toLowerCase();
      return oid === targetNorm || onum === targetNorm;
    }) || null) : null;
    const hasSynced = typeof Store !== 'undefined' && typeof Store.hasOrdersSynced === 'function' ? Store.hasOrdersSynced() : true;
    const isSyncing = typeof Store !== 'undefined' && typeof Store.isOrdersSyncing === 'function' ? Store.isOrdersSyncing() : false;

    if (!ord && (!hasSynced || isSyncing)) {
      return `
        <div id="order-detail-loading-skeleton" class="max-w-3xl mx-auto px-4 sm:px-6 pt-3 pb-24">
          <div class="flex items-center gap-3 mb-5">
            <div class="w-10 h-10 rounded-full bg-surface-container-low animate-pulse"></div>
            <div class="h-7 w-40 rounded-lg bg-surface-container-low animate-pulse"></div>
          </div>
          <div class="space-y-4">
            <div class="h-36 rounded-2xl bg-white border border-[#e6e1d8] animate-pulse"></div>
            <div class="h-44 rounded-2xl bg-white border border-[#e6e1d8] animate-pulse"></div>
            <div class="h-32 rounded-2xl bg-white border border-[#e6e1d8] animate-pulse"></div>
          </div>
        </div>
      `;
    }

    if (!ord) {
      return `
        <div class="max-w-2xl mx-auto px-4 sm:px-6 pt-3 pb-24">
          <div class="flex items-center gap-3 mb-5">
            <button type="button" onclick="window.goBackFromOrderDetail()" aria-label="Back to My Orders" class="w-10 h-10 rounded-full bg-white border border-[#e4e0d8] flex items-center justify-center text-primary hover:bg-surface-container-low active:scale-95 transition cursor-pointer">
              <span class="material-symbols-outlined text-[20px]">arrow_back</span>
            </button>
            <h1 class="font-headline text-2xl font-bold text-primary">Order Details</h1>
          </div>
          <div class="bg-white rounded-3xl p-8 text-center border border-[#e6e1d8]">
            <div class="w-14 h-14 rounded-full bg-[#faf5eb] text-[#9e3322] flex items-center justify-center mx-auto mb-4">
              <span class="material-symbols-outlined text-2xl">receipt_long</span>
            </div>
            <h2 class="font-headline text-xl font-bold text-primary mb-2">Order not found</h2>
            <p class="text-sm text-on-surface-variant mb-6">This order could not be found in your account.</p>
            <button type="button" onclick="window.goBackFromOrderDetail()" class="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-white text-xs sm:text-sm font-bold cursor-pointer">Back to My Orders</button>
          </div>
        </div>
      `;
    }

    const cleanOrderId = String(ord.orderId || ord.id || '').replace(/^#/, '').trim();
    const displayOrderNumber = String(ord.orderNumber || ord.order_number || cleanOrderId).replace(/^#/, '').trim();
    const statusMeta = getOrderStatusMeta(ord);
    const items = Array.isArray(ord.items) ? ord.items : [];
    const totalNum = Number(ord.total ?? ord.totalAmount ?? 0);
    const computedItemsSub = items.reduce((acc, it) => acc + Number(it.totalPrice ?? (Number(it.price ?? it.unitPrice ?? 0) * Number(it.qty ?? it.quantity ?? 1))), 0);
    const subtotalNum = (ord.subtotal != null && Number(ord.subtotal) > 0) ? Number(ord.subtotal) : computedItemsSub;
    const discountNum = Number(ord.discount ?? ord.discountAmount ?? 0);
    const shippingNum = Number(ord.shippingFee ?? ord.shipping_fee ?? ord.shipping ?? ord.shippingAmount ?? 0);
    const createdDateStr = ord.createdAt || ord.created_at || ord.date
      ? (() => {
          const rawD = ord.createdAt || ord.created_at;
          if (!rawD) return String(ord.date || '');
          const d = new Date(rawD);
          return isNaN(d.getTime()) ? String(ord.date || '') : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        })()
      : '';
    const awbVal = String(ord.awb || ord.tracking_number || '').trim();
    const courierVal = String(ord.courier || ord.courier_name || '').trim();
    const trackUrl = resolveOrderTrackingUrl(courierVal, awbVal);

    const stdStatus = String(ord.orderStatus || ord.status || 'pending').toLowerCase();
    const stdIdx = stdStatus === 'delivered' || stdStatus === 'completed' ? 4 :
                   (stdStatus === 'shipped' || stdStatus === 'dispatched' || stdStatus === 'in_transit' || stdStatus === 'out_for_delivery') ? 3 :
                   (stdStatus === 'packed' || stdStatus === 'ready_to_ship' || stdStatus === 'processing' || stdStatus === 'in_production') ? 2 : 1;

    const isCustomOrder = Boolean(ord.isCustom || ord.isCustomPreservation);
    const isFloralPreservation = Boolean(
      ord.isFloralPreservation === true ||
      ord.orderType === 'floral_preservation' ||
      ord.order_type === 'floral_preservation'
    );
    const preservationStages = Array.isArray(ord.stages) && isFloralPreservation && ord.stages.length >= 6
      ? ord.stages
      : [
          'Awaiting Garland Dispatch',
          'Garland Received & Drying',
          '2D Design Mockup Ready',
          'Multi-Layer Resin Pour',
          'Edge Grinding & Polish',
          '24K Gold & Brass Finishing',
          'Studio Quality Check',
          'Shipped to Customer'
        ];
    const currentStage = Number(ord.customStage) || (typeof ord.stageIndex === 'number' ? Math.max(1, ord.stageIndex + 1) : 1);
    const canRate = statusMeta.key === 'delivered' && items.some(it => it && it.productId);
    const firstRatePid = canRate ? (items.find(it => it && it.productId)?.productId || '') : '';
    const isPreDispatch = ['pending', 'confirmed', 'processing', 'packed', 'ready_to_ship'].includes(stdStatus);
    const rawAddr = ord.address;
    const addrObj = (rawAddr && typeof rawAddr === 'object') ? rawAddr : (ord.shippingAddress && typeof ord.shippingAddress === 'object' ? ord.shippingAddress : {});
    const cust = ord.customer || {};
    const custName = cust.name || ord.customerName || addrObj.fullName || addrObj.name || '';
    const custPhone = cust.phone || ord.customerPhone || ord.phone || addrObj.phone || '';
    const custEmail = cust.email || ord.customerEmail || ord.email || '';
    const streetLine = (typeof rawAddr === 'string' ? rawAddr.trim() : '') || addrObj.street || addrObj.line1 || ord.address_line1 || '';
    const cityLine = [addrObj.city || ord.city, addrObj.state || ord.state, addrObj.pin || addrObj.pincode || ord.pincode].filter(Boolean).join(', ');
    const payStatusRaw = String(ord.paymentStatus || ord.payment_status || (statusMeta.key === 'failed' ? 'failed' : 'paid')).toLowerCase();
    const payStatusLabel = payStatusRaw === 'paid' || payStatusRaw === 'captured' ? 'Paid' : payStatusRaw === 'failed' ? 'Failed' : 'Pending';
    const payMethodLabel = ord.paymentMethod || ord.payment_method || 'Razorpay Online';

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-6 sm:pt-4 sm:pb-8 gap-4">
        <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 w-full min-h-[48px] sm:min-h-[52px] border-b border-[#e4e0d8] pb-3.5">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" onclick="window.goBackFromOrderDetail()" aria-label="Back to My Orders" class="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-primary flex items-center justify-center shrink-0 active:scale-[0.95] transition cursor-pointer">
              <span class="material-symbols-outlined text-lg" aria-hidden="true">arrow_back</span>
            </button>
            <div class="min-w-0">
              <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight leading-tight truncate">Order Details</h1>
              <p class="text-xs text-on-surface-variant truncate">#${esc(displayOrderNumber)}${createdDateStr ? ` · ${esc(createdDateStr)}` : ''}</p>
            </div>
          </div>
          <button type="button" onclick="window.copyOrderField('${esc(displayOrderNumber)}', this, 'Copy ID')" class="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-full bg-white border border-[#e4e0d8] text-xs font-semibold text-primary hover:bg-surface-container-low cursor-pointer shrink-0">
            <span class="material-symbols-outlined text-[14px]">content_copy</span><span>Copy ID</span>
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div class="lg:col-span-7 space-y-3.5">
            <!-- Status & Progress Timeline -->
            <section class="rounded-2xl bg-white border border-[#e6e1d8] p-3.5 sm:p-4">
              <div class="flex items-center justify-between gap-3 mb-3.5">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-10 h-10 rounded-xl ${statusMeta.iconBg} flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[20px]">${statusMeta.icon}</span>
                  </div>
                  <div class="min-w-0">
                    <h2 class="text-[15px] font-bold text-primary truncate">${esc(statusMeta.label)}</h2>
                    <p class="text-xs text-on-surface-variant">${isFloralPreservation ? 'Floral Preservation Order' : isCustomOrder ? 'Custom Order' : 'Standard Storefront Order'}</p>
                  </div>
                </div>
                <span class="px-2.5 py-1 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass} shrink-0">${esc(payStatusLabel)}</span>
              </div>

              ${(statusMeta.key === 'cancelled' || statusMeta.key === 'failed') ? `
                <div class="rounded-xl bg-[#faf8f4] border border-[#ece7dc] p-3 text-xs text-on-surface-variant">
                  ${statusMeta.key === 'failed'
                    ? 'Payment was not completed for this order. No amount was charged.'
                    : 'This order has been cancelled.'}
                </div>
              ` : isFloralPreservation ? `
                <div class="space-y-2.5 pt-2.5 border-t border-[#f0ece4]">
                  <div class="flex items-center justify-between text-xs font-semibold text-primary">
                    <span>Bespoke Stage ${currentStage} of ${preservationStages.length}</span>
                    <span class="text-[#9e3322]">${Math.round((currentStage / preservationStages.length) * 100)}%</span>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    ${preservationStages.map((st, idx) => {
                      const stepNum = idx + 1;
                      const done = stepNum <= currentStage;
                      return `
                        <div class="flex items-center gap-2 text-xs ${done ? 'text-primary font-semibold' : 'text-on-surface-variant/65'}">
                          <span class="material-symbols-outlined text-[16px] ${done ? 'text-[#9e3322]' : 'text-[#cfc9be]'}">${done ? 'check_circle' : 'radio_button_unchecked'}</span>
                          <span class="truncate">${stepNum}. ${esc(st)}</span>
                        </div>
                      `;
                    }).join('')}
                  </div>
                  ${currentStage === 3 ? `
                    <button type="button" onclick="window.handleApproveOrderMockup('${esc(cleanOrderId)}')" class="mt-2 w-full sm:w-auto min-h-[38px] px-4 py-2 rounded-xl bg-[#9e3322] text-white text-xs font-bold cursor-pointer">
                      Approve 2D Layout Mockup
                    </button>
                  ` : ''}
                </div>
              ` : `
                <div class="grid grid-cols-4 gap-2 pt-3 border-t border-[#f0ece4]">
                  ${[
                    { label: 'Placed', step: 1 },
                    { label: isCustomOrder ? 'In Making' : 'Packed', step: 2 },
                    { label: 'Shipped', step: 3 },
                    { label: 'Delivered', step: 4 }
                  ].map(st => {
                    const done = stdIdx >= st.step;
                    return `
                      <div class="flex flex-col items-center text-center">
                        <div class="w-full h-1.5 rounded-full mb-1.5 ${done ? 'bg-[#9e3322]' : 'bg-[#eae4d9]'}"></div>
                        <span class="text-[11px] ${done ? 'font-bold text-primary' : 'text-on-surface-variant/70'}">${st.label}</span>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </section>

            <!-- Items Ordered -->
            <section class="rounded-2xl bg-white border border-[#e6e1d8] p-3.5 sm:p-4">
              <h2 class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-3">Items (${items.length})</h2>
              <div class="divide-y divide-[#f1ede5]">
                ${items.map(it => {
                  const qty = Number(it.qty ?? it.quantity ?? 1);
                  const unitPrice = Number(it.price ?? it.unitPrice ?? 0);
                  const lineTotal = Number(it.totalPrice ?? (unitPrice * qty));
                  const variantLabel = it.variantName || it.variantLabel || it.variant || '';
                  const pid = it.productId ? String(it.productId) : '';
                  const pData = it.personalization && typeof it.personalization === 'object' ? it.personalization : null;
                  const pFields = pData && Array.isArray(pData.fields) ? pData.fields : [];
                  return `
                    <div class="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
                      <img src="${esc(resolveOrderItemImage(it))}" alt="${esc(it.productName || 'Product')}" onclick="${pid ? `navigateTo('product', '${esc(pid)}')` : ''}" onerror="this.onerror=null;this.src='/vistara-krafts-logo-128.webp';" class="w-14 h-14 rounded-xl border border-[#ece8e0] bg-[#faf8f4] object-cover shrink-0 ${pid ? 'cursor-pointer' : ''}">
                      <div class="flex-1 min-w-0">
                        <p onclick="${pid ? `navigateTo('product', '${esc(pid)}')` : ''}" class="text-sm font-semibold text-primary ${pid ? 'hover:underline cursor-pointer' : ''}">${esc(it.productName || it.name || 'Handcrafted Piece')}</p>
                        ${variantLabel ? `<p class="text-xs text-on-surface-variant mt-0.5">${esc(variantLabel)}</p>` : ''}
                        <p class="text-xs text-on-surface-variant mt-0.5">Qty ${qty} × ₹${unitPrice.toLocaleString('en-IN')}</p>
                        ${pFields.length > 0 ? `
                          <div class="mt-2 rounded-xl bg-[#faf8f4] border border-[#ece7dc] p-2.5 space-y-1 text-xs">
                            ${pFields.map(pf => pf.type === 'photo' && pf.value ? `
                              <div class="flex items-center justify-between gap-2">
                                <span class="text-on-surface-variant">${esc(pf.label)}:</span>
                                <button type="button" onclick="window.viewPrivateCustomOrderPhoto('${esc(pf.value)}', '${esc(pf.label)}')" class="font-semibold text-[#9e3322] hover:underline cursor-pointer">View Photo</button>
                              </div>
                            ` : `
                              <div><span class="text-on-surface-variant">${esc(pf.label)}:</span> <span class="font-medium text-primary">${esc(pf.value)}</span></div>
                            `).join('')}
                          </div>
                        ` : ''}
                      </div>
                      <span class="text-sm font-bold text-primary shrink-0">₹${lineTotal.toLocaleString('en-IN')}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </section>

            <!-- Courier & Tracking -->
            ${(awbVal || courierVal || statusMeta.key === 'shipped' || statusMeta.key === 'delivered') ? `
              <section class="rounded-2xl bg-white border border-[#e6e1d8] p-3.5 sm:p-4">
                <h2 class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2.5">Shipment & Tracking</h2>
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="space-y-0.5 text-sm">
                    <p class="font-semibold text-primary">${esc(courierVal || 'Courier Partner')}</p>
                    <p class="text-xs text-on-surface-variant">Tracking ID: <span class="font-mono text-primary font-semibold">${esc(awbVal || 'Pending dispatch')}</span></p>
                  </div>
                  <div class="flex items-center gap-2">
                    ${awbVal ? `
                      <button type="button" onclick="window.copyOrderField('${esc(awbVal)}', this, 'Copy AWB')" class="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-full border border-[#dfd9ce] bg-white text-xs font-semibold text-primary hover:bg-surface-container-low cursor-pointer">
                        <span class="material-symbols-outlined text-[15px]">content_copy</span><span>Copy AWB</span>
                      </button>
                    ` : ''}
                    ${trackUrl ? `
                      <a href="${esc(trackUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 min-h-[34px] px-3.5 py-1.5 rounded-full bg-primary text-white text-xs font-semibold hover:bg-[#06244c]">
                        <span class="material-symbols-outlined text-[15px]">open_in_new</span>Track Shipment
                      </a>
                    ` : ''}
                  </div>
                </div>
              </section>
            ` : ''}
          </div>

          <div class="lg:col-span-5 space-y-3.5">
            <!-- Payment Breakdown -->
            <section class="rounded-2xl bg-white border border-[#e6e1d8] p-3.5 sm:p-4">
              <h2 class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2.5">Payment Summary</h2>
              <div class="space-y-1.5 text-xs sm:text-sm">
                <div class="flex justify-between text-on-surface-variant"><span>Subtotal</span><span>₹${subtotalNum.toLocaleString('en-IN')}</span></div>
                ${discountNum > 0 ? `<div class="flex justify-between text-emerald-700 font-medium"><span>Discount</span><span>-₹${discountNum.toLocaleString('en-IN')}</span></div>` : ''}
                <div class="flex justify-between text-on-surface-variant"><span>Delivery</span><span>${shippingNum === 0 ? 'Free' : `₹${shippingNum.toLocaleString('en-IN')}`}</span></div>
                <div class="pt-2 border-t border-[#f0ece4] flex justify-between font-bold text-primary text-sm sm:text-base">
                  <span>Total ${payStatusLabel === 'Paid' ? 'Paid' : ''}</span>
                  <span>₹${totalNum.toLocaleString('en-IN')}</span>
                </div>
                <div class="pt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
                  <span>Method: <strong class="text-primary font-semibold">${esc(payMethodLabel)}</strong></span>
                  <span>Status: <strong class="text-primary font-semibold">${esc(payStatusLabel)}</strong></span>
                </div>
              </div>
            </section>

            <!-- Delivery Address (Never hidden when missing) -->
            <section class="rounded-2xl bg-white border border-[#e6e1d8] p-3.5 sm:p-4">
              <div class="flex items-center justify-between gap-2 mb-2">
                <h2 class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Delivery Details</h2>
                ${(!streetLine && !cityLine) ? `<button type="button" onclick="navigateTo('profile')" class="text-[11px] font-semibold text-[#9e3322] hover:underline cursor-pointer">Update Saved Address</button>` : ''}
              </div>
              <div class="text-xs sm:text-sm text-primary space-y-1">
                ${custName ? `<p class="font-semibold">${esc(custName)}</p>` : ''}
                ${streetLine ? `<p class="text-on-surface-variant">${esc(streetLine)}</p>` : ''}
                ${cityLine ? `<p class="text-on-surface-variant">${esc(cityLine)}</p>` : ''}
                ${(!streetLine && !cityLine) ? `<p class="text-xs text-on-surface-variant italic">Delivery address was not recorded on this order.</p>` : ''}
                ${custPhone ? `<p class="text-xs text-on-surface-variant pt-0.5">Phone: ${esc(custPhone)}</p>` : ''}
                ${custEmail ? `<p class="text-xs text-on-surface-variant">Email: ${esc(custEmail)}</p>` : ''}
              </div>
            </section>

            <!-- Actions -->
            <section class="flex flex-wrap items-center gap-2 pt-0.5">
              ${statusMeta.key !== 'failed' ? `
                <button type="button" onclick="window.openOrderInvoiceModal('${esc(cleanOrderId)}')" class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfd9ce] bg-white hover:bg-surface-container-low text-primary text-xs font-semibold cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">description</span>Download Invoice
                </button>
              ` : ''}
              ${items.length > 0 && statusMeta.key !== 'failed' ? `
                <button type="button" onclick="window.handleReorder('${esc(cleanOrderId)}')" class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-primary hover:bg-[#06244c] text-white text-xs font-semibold cursor-pointer">
                  <span class="material-symbols-outlined text-[16px]">replay</span>Buy Again
                </button>
              ` : ''}
              ${canRate && firstRatePid ? `
                <button type="button" onclick="window.openReviewSheet('${esc(firstRatePid)}')" class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfd9ce] bg-white hover:bg-surface-container-low text-primary text-xs font-semibold cursor-pointer">
                  <span class="material-symbols-outlined text-[16px] text-amber-600">star</span>Rate Order
                </button>
              ` : ''}
              <button type="button" onclick="window.openOrderSupport('${esc(displayOrderNumber)}', ${isPreDispatch ? 'true' : 'false'})" class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-[#dfd9ce] bg-white hover:bg-surface-container-low text-primary text-xs font-semibold cursor-pointer">
                <span class="material-symbols-outlined text-[16px]">help_outline</span>${isPreDispatch ? 'Cancel / Get Help' : 'Get Help'}
              </button>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  window.openOrderDetails = function (orderId) {
    if (AppState.currentRoute === 'orders' && typeof window !== 'undefined') {
      AppState.ordersScrollY = window.scrollY || 0;
    }
    AppState.openOrderMenuId = null;
    navigateTo('order', orderId);
  };

  window.goBackFromOrderDetail = function () {
    AppState.pendingOrdersScrollRestore = true;
    AppState.openOrderMenuId = null;
    navigateTo('orders');
  };

  window.closeAllOrderMenus = function () {
    AppState.openOrderMenuId = null;
    document.querySelectorAll('[data-order-menu]').forEach(el => el.classList.add('hidden'));
  };

  window.toggleOrderCardMenu = function (event, orderId) {
    if (event) event.stopPropagation();
    const id = String(orderId || '');
    const wasOpen = AppState.openOrderMenuId === id;
    window.closeAllOrderMenus();
    if (!wasOpen) {
      AppState.openOrderMenuId = id;
      const target = document.querySelector(`[data-order-menu="${CSS && CSS.escape ? CSS.escape(id) : id}"]`);
      if (target) target.classList.remove('hidden');
    }
  };

  window.copyOrderField = function (text, btnEl, defaultLabel = 'Copy') {
    const val = String(text || '').trim();
    if (!val) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(val).catch(() => {});
    }
    if (btnEl) {
      const span = btnEl.querySelector('span:last-child') || btnEl;
      span.textContent = 'Copied';
      setTimeout(() => { span.textContent = defaultLabel; }, 1500);
    }
  };

  window.openOrderSupport = function (orderId, isCancelRequest = false) {
    const clean = String(orderId || '').replace(/^#/, '').trim();
    const msg = isCancelRequest
      ? `Hi Vistāra Krafts, I need help or would like to request cancellation for Order #${clean}.`
      : `Hi Vistāra Krafts, I need help with my Order #${clean}.`;
    const waUrl = `https://wa.me/918638767597?text=${encodeURIComponent(msg)}`;
    if (typeof window !== 'undefined') window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

    return {
      renderOrdersView,
      renderOrderDetailView,
      resolveOrderItemImage,
      getOrderStatusMeta,
      resolveOrderTrackingUrl,
      formatOrderShortDate
    };
  }

  let api = null;

  global.VistaraOrders = {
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
    renderOrdersView() {
      return api ? api.renderOrdersView() : '';
    },
    renderOrderDetailView() {
      return api ? api.renderOrderDetailView() : '';
    },
    resolveOrderItemImage(item) {
      return api ? api.resolveOrderItemImage(item) : '/product-1.webp';
    },
    getOrderStatusMeta(ord) {
      return api ? api.getOrderStatusMeta(ord) : null;
    },
    resolveOrderTrackingUrl(courier, awb) {
      return api ? api.resolveOrderTrackingUrl(courier, awb) : '';
    },
    formatOrderShortDate(rawDate) {
      return api ? api.formatOrderShortDate(rawDate) : '';
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
