// Fail-safe immediate splash screen handler
if (typeof window !== 'undefined' && typeof window.dismissVkSplash !== 'function') {
  window.dismissVkSplash = function () {
    const splash = document.getElementById('vkSplashContainer');
    if (splash) {
      splash.classList.add('splash-dismissed');
      setTimeout(() => {
        splash.style.display = 'none';
        splash.style.pointerEvents = 'none';
      }, 300);
    }
  };
}

/**
 * Resin Art Memories (@resin.art.memories) × Vistāra Krafts
 * Complete Customer Social E-Commerce Application Controller
 */
(function () {
  'use strict';

  const Store = window.ResinStore;

  const AppState = {
    currentRoute: 'home',
    currentProductId: 'vk-cat-res-301',
    selectedVariantIdx: 1,
    pdpQty: 1,
    pdpGalleryIdx: 0,
    pdpCustomNote: '',
    catalogCategory: 'all',
    catalogSearch: '',
    catalogSort: 'popular',
    catalogView: 'grid', // 'grid' | 'list'
    catalogRatioFilter: 'all',
    catalogMaxPrice: 12000,
    catalogVisibleCount: 8,
    checkoutMode: 'cart', // 'cart' | 'buy_now'
    buyNowItem: null,
    customOrderDrafts: (function(){ try { return JSON.parse(sessionStorage.getItem('vk_custom_order_drafts') || '{}') || {}; } catch(_) { return {}; } })(),
    customOrderErrors: {},
    customOrderUploading: {},
    customOrderPendingItem: null,
    customOrderProductId: null,
    socialTagFilter: 'all',
    feedPersona: (typeof Store !== 'undefined' && typeof Store.getPersonaPreference === 'function' ? Store.getPersonaPreference() : 'all') || 'all',
    cardVarieties: {},
    pdpSelectedColorIdx: 0,
    pdpSelectedShapeIdx: 0,
    pdpSelectedSizeIdx: 0,
    quizStep: 0,
    quizAnswers: {},
    quizCompleted: false,
    studioPieces: [],
    studioCategory: 'all',
    studioLoading: false,
    studioLoadedOnce: false,
    studioError: null,
    selectedStudioPieceId: '',
    studioRequestModalOpen: false,
    studioRequestMode: 'piece',
    studioRequestIdemKey: '',
    studioRequestSubmitting: false,
    studioRequestSubmitted: null,
    studioRequestError: '',
    studioRequestPhotos: [],
    studioPhotoUploading: false,
    myStudioRequests: [],
    checkoutStudioRequest: null,
    customBuilder: {
      step: 1,
      productType: 'block',
      productName: 'Preservation Block',
      itemToPreserve: 'Wedding Varmala & Jaimala',
      occasion: 'Wedding Varmala & Jaimala',
      itemPhotoUrl: '',
      itemPhotoName: '',
      itemPhotoSizeKb: 0,
      referencePhotoUrl: '',
      referencePhotoName: '',
      referencePhotoSizeKb: 0,
      uploadingItemPhoto: false,
      uploadingRefPhoto: false,
      uploadError: '',
      shape: '12" Royal Heirloom Block',
      shapePrice: 4499,
      sizeDimensions: '30 × 30 × 5 cm (50mm depth)',
      metallic: '24K Gold Leaf + Champagne Rim',
      metallicAddon: 350,
      secondaryKeepsake: 'None (Main Keepsake Only)',
      secondaryAddon: 0,
      hasEngraving: false,
      engraving: '',
      fontStyle: 'Royal Italic Serif',
      eventDate: '2026-11-18',
      weddingDate: '2026-11-18',
      pickupSlot: 'Morning Slot (9:00 AM – 1:00 PM)',
      flowerSource: 'Fresh Wedding Varmala (Free Doorstep Pickup)',
      sourceAddon: 0,
      ledBase: true,
      photoUrl: '',
      photoName: '',
      photoSizeKb: 0,
      stepError: ''
    },
    orderSearchQuery: '',
    currentOrderId: '',
    ordersScrollY: 0,
    pendingOrdersScrollRestore: false,
    openOrderMenuId: null,
    editingAccountProfile: false,
    pendingCheckoutAfterAuth: false,
    calcShape: 'rect', // 'rect' | 'circle'
    calcLength: 20,
    calcWidth: 20,
    calcDiameter: 25,
    calcDepth: 1.5,
    calcSystem: '3:1',
    activeStoryIdx: null,
    storyTimer: null,
    reviews: getStoredReviews()
  };


  function getStoredReviews() {
    try {
      const raw = localStorage.getItem('vk_customer_reviews_v1');
      if (raw) return JSON.parse(raw);
    } catch (_e) {}
    return {};
  }

  function saveStoredReviews(reviews) {
    try {
      localStorage.setItem('vk_customer_reviews_v1', JSON.stringify(reviews));
    } catch (_e) {}
  }

  // Utility: Escape HTML to prevent XSS on user inputs
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(num) {
    const val = Math.round(Number(num) || 0);
    return '₹' + val.toLocaleString('en-IN');
  }

  // Modal Scroll-Lock & Accessibility Helpers
  const MODAL_IDS = [
    'mobile-menu-drawer',
    'global-filter-drawer',
    'catalog-sort-modal',
    'story-viewer-modal',
    'lightbox-modal',
    'tds-spec-modal',
    'share-memory-modal',
    'checkout-modal',
    'payment-processing-modal',
    'global-pincode-modal',
    'cloudflare-auth-modal',
    'account-bar-modal',
    'dpdp-notice-modal',
    'dpdp-preferences-modal',
    'dpdp-grievance-modal'
  ];

  let lastActiveModalId = null;
  let lastModalTriggerEl = null;

  function syncBodyModalLock() {
    if (typeof document === 'undefined' || !document.body) return;
    const openModalId = MODAL_IDS.find(id => {
      const el = document.getElementById(id);
      return el && !el.classList.contains('hidden');
    }) || null;
    const anyOpen = Boolean(openModalId);
    if (document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.toggle('modal-open', anyOpen);
    }
    document.body.classList.toggle('modal-open', anyOpen);

    if (openModalId && openModalId !== lastActiveModalId) {
      const modalEl = document.getElementById(openModalId);
      if (document.activeElement && document.activeElement !== document.body && (!modalEl || !modalEl.contains(document.activeElement))) {
        lastModalTriggerEl = document.activeElement;
      }
      lastActiveModalId = openModalId;
      if (modalEl) {
        const focusable = modalEl.querySelectorAll(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length > 0 && !modalEl.contains(document.activeElement)) {
          focusable[0].focus({ preventScroll: true });
        }
      }
    } else if (!openModalId && lastActiveModalId) {
      lastActiveModalId = null;
      if (lastModalTriggerEl && typeof lastModalTriggerEl.focus === 'function' && document.contains(lastModalTriggerEl)) {
        lastModalTriggerEl.focus({ preventScroll: true });
      }
      lastModalTriggerEl = null;
    }
  }

  window.openModalById = function (id) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('hidden');
      syncBodyModalLock();
      if (id === 'mobile-menu-drawer') {
        if (typeof updateNavHighlight === 'function') updateNavHighlight();
        if (typeof updateGlobalBadges === 'function') updateGlobalBadges();
      }
    }
  };

  window.closeModalById = function (id) {
    if (id === 'checkout-modal' && typeof window.__vkCloseReactCheckoutSheet === 'function') {
      window.__vkCloseReactCheckoutSheet();
      AppState.checkoutMode = 'cart';
      AppState.buyNowItem = null;
      if (typeof syncAdaptiveNavigation === 'function') {
        syncAdaptiveNavigation();
      }
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.classList.add('hidden');
      syncBodyModalLock();
      if (id === 'cloudflare-auth-modal' && typeof window.resetGoogleOAuthButtonState === 'function') {
        window.resetGoogleOAuthButtonState();
      }
      if (id === 'checkout-modal') {
        if (typeof window.__vkCleanupCheckoutSheet === 'function') {
          window.__vkCleanupCheckoutSheet();
        }
        AppState.checkoutMode = 'cart';
        AppState.buyNowItem = null;
        if (typeof syncAdaptiveNavigation === 'function') {
          syncAdaptiveNavigation();
        }
      }
    }
  };

  window.scrollToSection = function (sectionId) {
    const el = document.getElementById(sectionId);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Toast Notification System (Shadcn / Radix UI Inspired Frosted Glass Architecture)
  let toastTimer = null;
  let toastRemainingTime = 2800;
  let toastStartTime = null;

  window.showToast = function (message, subtitle = '', options = {}) {
    let opts = {};
    let title = message;
    let sub = subtitle;
    if (typeof message === 'object' && message !== null) {
      opts = message;
      title = opts.title || opts.message || '';
      sub = opts.subtitle || opts.description || '';
    } else if (typeof subtitle === 'object' && subtitle !== null) {
      opts = subtitle;
      sub = opts.subtitle || opts.description || '';
    } else if (typeof options === 'object' && options !== null) {
      opts = options;
    }

    const container = document.getElementById('global-toast');
    const titleEl = document.getElementById('global-toast-title');
    const subEl = document.getElementById('global-toast-sub');
    const iconEl = document.getElementById('global-toast-icon');
    const actionContainer = document.getElementById('global-toast-action-container');
    const actionBtn = document.getElementById('global-toast-action-btn');
    const actionText = document.getElementById('global-toast-action-text');

    if (!container || !titleEl) return;

    titleEl.textContent = title;
    if (subEl) {
      subEl.textContent = sub;
      subEl.classList.toggle('hidden', !sub);
    }

    // Set Icon & Accent Color
    const iconName = opts.icon || (
      opts.type === 'error' ? 'error' :
      opts.type === 'warning' ? 'warning' :
      opts.type === 'info' ? 'info' :
      opts.type === 'offline' ? 'wifi_off' :
      opts.type === 'online' ? 'wifi' : 'check_circle'
    );
    if (iconEl) {
      iconEl.textContent = iconName;
      iconEl.className = 'material-symbols-outlined text-lg shrink-0';
      if (opts.type === 'error') {
        iconEl.classList.add('text-[#f87171]');
      } else if (opts.type === 'warning') {
        iconEl.classList.add('text-[#f59e0b]');
      } else if (opts.type === 'info') {
        iconEl.classList.add('text-[#38bdf8]');
      } else if (opts.type === 'offline') {
        iconEl.classList.add('text-[#94a3b8]');
      } else if (opts.type === 'online') {
        iconEl.classList.add('text-[#22c55e]');
      } else {
        iconEl.classList.add('text-secondary');
      }
    }

    // Handle Action Button (Discrete text-only link with arrow icon e.g. "View →", "Undo ↺")
    if (opts.action && opts.action.label && typeof opts.action.onClick === 'function') {
      if (actionContainer && actionBtn && actionText) {
        actionText.textContent = opts.action.label;
        actionBtn.onclick = (e) => {
          e.stopPropagation();
          try {
            opts.action.onClick(e);
          } finally {
            window.hideToast();
          }
        };
        actionContainer.classList.remove('hidden');
      }
    } else if (actionContainer) {
      actionContainer.classList.add('hidden');
    }

    // Reveal Toast
    container.classList.add('active');
    container.classList.remove('opacity-0', 'pointer-events-none', '-translate-y-4');
    container.classList.add('opacity-100', 'translate-y-0');

    // Timer with hover/touch pause (Standard Shadcn/Radix behavior)
    const duration = typeof opts.duration === 'number' ? opts.duration : 2800;
    toastRemainingTime = duration;
    toastStartTime = Date.now();

    const startTimer = (ms) => {
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        window.hideToast();
      }, ms);
    };

    startTimer(toastRemainingTime);

    // Bind hover/touch pause listeners once
    if (!container._shadcnBound && typeof container.addEventListener === 'function') {
      container._shadcnBound = true;
      container.addEventListener('mouseenter', () => {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
          toastRemainingTime -= (Date.now() - toastStartTime);
          if (toastRemainingTime < 600) toastRemainingTime = 600;
        }
      });
      container.addEventListener('mouseleave', () => {
        if (!toastTimer && container.classList.contains('active')) {
          toastStartTime = Date.now();
          startTimer(toastRemainingTime);
        }
      });
      container.addEventListener('touchstart', () => {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
          toastRemainingTime -= (Date.now() - toastStartTime);
          if (toastRemainingTime < 600) toastRemainingTime = 600;
        }
      }, { passive: true });
      container.addEventListener('touchend', () => {
        if (!toastTimer && container.classList.contains('active')) {
          toastStartTime = Date.now();
          startTimer(toastRemainingTime);
        }
      }, { passive: true });
    }
  };

  window.hideToast = function () {
    const container = document.getElementById('global-toast');
    if (!container) return;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    container.classList.remove('active', 'opacity-100', 'translate-y-0');
    container.classList.add('opacity-0', 'pointer-events-none', '-translate-y-4');
  };

  // Floating Mini-Cart Slide-Over Confirmation Pill / Micro-Drawer
  let miniCartToastTimer = null;
  window.showMiniCartToast = function (item) {
    if (!item) return;
    const toast = document.getElementById('mini-cart-toast');
    if (!toast) return;
    const imgEl = document.getElementById('mini-cart-toast-img');
    const nameEl = document.getElementById('mini-cart-toast-name');
    const detailEl = document.getElementById('mini-cart-toast-detail');
    if (imgEl && item.image) imgEl.src = item.image;
    if (nameEl) nameEl.textContent = item.name || item.shortName || 'Added to Bag';
    if (detailEl) {
      const priceStr = formatINR(item.price || 0);
      const variantStr = item.variantLabel ? ` • ${item.variantLabel}` : '';
      detailEl.textContent = `${priceStr}${variantStr} • Added to Bag`;
    }
    toast.classList.add('active');
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.add('has-mini-cart-toast');
    }
    if (miniCartToastTimer) clearTimeout(miniCartToastTimer);
    miniCartToastTimer = setTimeout(() => {
      window.hideMiniCartToast();
    }, 2800);
  };

  window.hideMiniCartToast = function () {
    const toast = document.getElementById('mini-cart-toast');
    if (toast) toast.classList.remove('active');
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove('has-mini-cart-toast');
    }
  };

  // =========================================================================
  // AWWWARDS SOTD FLUID MICRO-INTERACTIONS & TACTILE FEEDBACK ENGINE
  // (Zero Audio • 100% Focused Luxury E-Commerce Experience)
  // =========================================================================

  // Liquid Resin Ripple Effect on Click
  function sotdResinRipple(e) {
    if (!e || typeof document === 'undefined') return;
    const btn = e.currentTarget || e.target;
    if (!btn || !btn.getBoundingClientRect) return;
    const rect = btn.getBoundingClientRect();
    const circle = document.createElement('span');
    const d = Math.max(rect.width, rect.height);
    const clientX = e.clientX ?? (rect.left + rect.width / 2);
    const clientY = e.clientY ?? (rect.top + rect.height / 2);
    const x = clientX - rect.left - d / 2;
    const y = clientY - rect.top - d / 2;

    circle.className = 'sotd-ripple-effect';
    circle.style.width = circle.style.height = `${d}px`;
    circle.style.left = `${x}px`;
    circle.style.top = `${y}px`;
    btn.appendChild(circle);

    setTimeout(() => {
      try { circle.remove(); } catch (_e) {}
    }, 700);
  }
  window.sotdResinRipple = sotdResinRipple;

  function animateWishlistImageMorph(btnTarget, productId, onDone) {
    const prefersReduced = typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof document === 'undefined' || !btnTarget || !btnTarget.getBoundingClientRect) {
      if (typeof onDone === 'function') onDone();
      return;
    }

    const card = btnTarget.closest ? btnTarget.closest('article[data-product-id]') : null;
    const sourceImg = (card && card.querySelector('img')) ||
      document.getElementById('pdp-main-img') ||
      document.querySelector('#pdp-gallery-track [data-gallery-slide="0"]');

    const targetRect = btnTarget.getBoundingClientRect();
    const srcRect = sourceImg && sourceImg.getBoundingClientRect ? sourceImg.getBoundingClientRect() : null;
    const imgSrc = sourceImg ? (sourceImg.currentSrc || sourceImg.getAttribute('src') || '') : '';

    if (!srcRect || srcRect.width <= 0 || targetRect.width <= 0 || !imgSrc) {
      if (typeof onDone === 'function') onDone();
      return;
    }

    const ghost = document.createElement('img');
    ghost.src = imgSrc;
    ghost.alt = '';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.position = 'fixed';
    ghost.style.left = `${srcRect.left}px`;
    ghost.style.top = `${srcRect.top}px`;
    ghost.style.width = `${srcRect.width}px`;
    ghost.style.height = `${srcRect.height}px`;
    ghost.style.objectFit = 'cover';
    ghost.style.borderRadius = '12px';
    ghost.style.pointerEvents = 'none';
    ghost.style.zIndex = '90';
    ghost.style.transformOrigin = 'center center';
    ghost.style.willChange = 'transform, opacity, border-radius';
    ghost.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out, border-radius 220ms ease-out';
    document.body.appendChild(ghost);

    const dx = (targetRect.left + targetRect.width / 2) - (srcRect.left + srcRect.width / 2);
    const dy = (targetRect.top + targetRect.height / 2) - (srcRect.top + srcRect.height / 2);
    const scale = Math.max(0.08, 18 / Math.max(srcRect.width, srcRect.height));

    requestAnimationFrame(() => {
      ghost.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      ghost.style.borderRadius = '9999px';
      ghost.style.opacity = '0.2';
    });

    setTimeout(() => {
      try { ghost.remove(); } catch (_e) {}
      if (typeof onDone === 'function') onDone();
    }, 220);
  }

  function showContextualWishlistError(btnTarget, productId, msg) {
    if (typeof document === 'undefined') return;
    const host = (btnTarget && btnTarget.closest && (btnTarget.closest('article[data-product-id]') || btnTarget.closest('#pdp-specimen-stage'))) ||
      document.getElementById('wishlist-items-grid');
    if (!host) return;
    const errId = `vk-wish-err-${String(productId || 'item').replace(/[^a-zA-Z0-9_-]/g, '')}`;
    let el = document.getElementById(errId);
    if (!el) {
      el = document.createElement('p');
      el.id = errId;
      el.setAttribute('role', 'alert');
      el.className = 'mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#fdf6f3] border border-[#f5c2b7] text-[#9e3322] text-[11px] font-semibold';
      host.appendChild(el);
    }
    el.textContent = msg;
    setTimeout(() => { try { el.remove(); } catch (_e) {} }, 4000);
  }

  // Heart-Burst Multi-Particle Physics on Wishlist Toggle
  function sotdHeartBurst(btn) {
    if (!btn || typeof document === 'undefined' || !btn.getBoundingClientRect) return;
    const prefersReduced = typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;
    const rect = btn.getBoundingClientRect();
    const wrap = document.createElement('div');
    wrap.className = 'sotd-heart-burst-wrap';
    wrap.style.left = `${rect.left + rect.width / 2}px`;
    wrap.style.top = `${rect.top + rect.height / 2}px`;
    document.body.appendChild(wrap);

    const colors = ['#9e3322', '#b08d57', '#ffd79b', '#e05b45', '#ffdeae'];
    for (let i = 0; i < 8; i++) {
      const p = document.createElement('span');
      p.className = 'sotd-burst-particle';
      const angle = (i / 8) * 2 * Math.PI;
      const dist = 24 + (i % 3) * 6;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 8;
      p.style.setProperty('--tx', `${tx.toFixed(1)}px`);
      p.style.setProperty('--ty', `${ty.toFixed(1)}px`);
      p.style.backgroundColor = colors[i % colors.length];
      wrap.appendChild(p);
    }

    setTimeout(() => {
      try { wrap.remove(); } catch (_e) {}
    }, 700);
  }
  window.sotdHeartBurst = sotdHeartBurst;

  if (typeof window !== 'undefined' && window.history && 'scrollRestoration' in window.history) {
    try {
      window.history.scrollRestoration = 'manual';
    } catch (_e) {}
  }

  // Universal Back Navigation for Non-Technical Users & Accessibility
  window.handleBackButton = function (fallbackRoute = 'home') {
    if (typeof window !== 'undefined' && window.history && window.history.length > 1) {
      window.history.back();
    } else {
      window.navigateTo(fallbackRoute);
    }
  };

  // Physical Backspace Key Navigation (when user is not editing an input field)
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace') {
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        const isEditable = document.activeElement && (document.activeElement.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag));
        if (!isEditable) {
          const nonHomeRoutes = ['catalog', 'product', 'social', 'custom-studio', 'wishlist', 'cart', 'account', 'orders', 'profile', '404'];
          if (nonHomeRoutes.includes(AppState.currentRoute)) {
            e.preventDefault();
            window.handleBackButton('home');
          }
        }
      }
    });
  }

  // 3D Card Tilt & Specular Light Reflection
  function initSotdTilt() {
    if (typeof document === 'undefined') return;
    if (window.matchMedia) {
      if (window.matchMedia('(hover: none) or (pointer: coarse)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    }
    const cards = document.querySelectorAll('.sotd-tilt, .ram-card');
    cards.forEach(card => {
      if (card._sotdTiltBound) return;
      card._sotdTiltBound = true;

      let glare = card.querySelector('.sotd-glare');
      if (!glare) {
        glare = document.createElement('div');
        glare.className = 'sotd-glare';
        card.appendChild(glare);
      }

      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        const px = (x - cx) / cx;
        const py = (y - cy) / cy;

        const rotX = -py * 5;
        const rotY = px * 5;

        card.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(4px)`;
        const glareX = (x / rect.width) * 100;
        const glareY = (y / rect.height) * 100;
        glare.style.opacity = '1';
        glare.style.background = `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 65%)`;
      }, { passive: true });

      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
        if (glare) glare.style.opacity = '0';
      });
    });
  }

  // Magnetic Button Snaps
  function initSotdMagnetic() {
    if (typeof document === 'undefined') return;
    if (window.matchMedia) {
      if (window.matchMedia('(hover: none) or (pointer: coarse)').matches) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    }
    const btns = document.querySelectorAll('.sotd-magnetic');
    btns.forEach(btn => {
      if (btn._sotdMagBound) return;
      btn._sotdMagBound = true;

      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - (rect.left + rect.width / 2);
        const y = e.clientY - (rect.top + rect.height / 2);
        const pullX = Math.max(-6, Math.min(6, x * 0.18));
        const pullY = Math.max(-6, Math.min(6, y * 0.18));
        btn.style.transform = `translate3d(${pullX.toFixed(1)}px, ${pullY.toFixed(1)}px, 0)`;
      }, { passive: true });

      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // Interactive Before/After Flower Dehydration Slider Controller
  window.updateSotdSlider = function (rangeEl) {
    if (!rangeEl) return;
    const container = rangeEl.closest('.sotd-dehydration-slider');
    if (!container) return;
    const val = Number(rangeEl.value) || 50;
    container.dataset.split = String(val);
    const beforeLayer = container.querySelector('.sotd-before-layer');
    const divider = container.querySelector('.sotd-slider-divider');
    const pctReadout = container.querySelector('.sotd-slider-pct');
    if (beforeLayer) beforeLayer.style.width = `${val}%`;
    if (divider) divider.style.left = `${val}%`;
    if (pctReadout) pctReadout.textContent = `${val}%`;
  };

  // Specimen Inspection Loupe on PDP
  function initSotdSpecimenLoupe() {
    if (typeof document === 'undefined') return;
    const stage = document.getElementById('pdp-specimen-stage');
    const loupe = document.getElementById('pdp-specimen-loupe');
    const inner = document.getElementById('pdp-loupe-inner');
    if (!stage || !loupe || !inner) return;
    if (stage._sotdLoupeBound) return;
    stage._sotdLoupeBound = true;

    stage.addEventListener('mouseenter', () => {
      loupe.classList.remove('hidden');
    });
    stage.addEventListener('mouseleave', () => {
      loupe.classList.add('hidden');
    });
    stage.addEventListener('mousemove', (e) => {
      const rect = stage.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const px = x / rect.width;
      const py = y / rect.height;

      loupe.style.transform = `translate3d(${x - 72}px, ${y - 72}px, 0)`;
      const innerX = -(px * 200);
      const innerY = -(py * 200);
      inner.style.transform = `translate3d(${innerX.toFixed(1)}%, ${innerY.toFixed(1)}%, 0)`;
    }, { passive: true });
  }

  // Fluid Viewport Scroll Reveals
  function initSotdScrollReveals() {
    if (typeof document === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    const reveals = document.querySelectorAll('.sotd-reveal:not(.is-visible)');
    if (!reveals.length) return;
    const obs = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach(el => obs.observe(el));
  }

  // Master Interaction Binder
  function initSotdInteractions() {
    initSotdTilt();
    initSotdMagnetic();
    initSotdSpecimenLoupe();
    initSotdScrollReveals();
  }
  window.initSotdInteractions = initSotdInteractions;

  function renderBarOrdersHtml(orders) {
    if (!Array.isArray(orders) || orders.length === 0) {
      return `<p class="text-xs text-on-surface-variant">No orders placed yet.</p>`;
    }
    return orders.map(ord => {
      const stages = ord.stages || ['Order Confirmed', 'Materials Prepped', 'Silica Dehydration', 'Deep Cast Pour', 'Polish & Dispatch'];
      const stageIdx = Number(ord.stageIndex ?? 1);
      const cleanOrderId = String(ord.orderId || ord.orderNumber || ord.id || '').replace(/^#/, '');
      return `
        <div class="p-3 rounded-xl bg-surface-container-low border border-[#e4e0d8] space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <span class="font-spec-numeral text-xs font-bold text-primary whitespace-nowrap block tracking-tight shrink-0">#${esc(cleanOrderId)}</span>
              <span class="text-[10px] text-on-surface-variant block whitespace-nowrap mt-0.5">${esc(ord.date || 'Active Batch')} • <strong class="text-primary font-semibold">${formatINR(ord.total)}</strong></span>
            </div>
            <span class="px-2 py-0.5 rounded-full bg-secondary-container/50 text-on-secondary-container text-[10px] font-bold truncate shrink-0 max-w-[115px] sm:max-w-[160px] text-right" title="${esc(ord.status)}">${esc(ord.status)}</span>
          </div>
          <div class="grid grid-cols-5 gap-1 pt-0.5">
            ${stages.map((st, idx) => `
              <div class="flex flex-col gap-0.5">
                <div class="h-1.5 rounded-full ${idx <= stageIdx ? 'bg-emerald-700' : 'bg-[#e4e0d8]'}"></div>
                <span class="text-[9px] leading-tight truncate ${idx <= stageIdx ? 'font-bold text-primary' : 'text-on-surface-variant'}">${idx + 1}. ${esc(st.split(' ')[0])}</span>
              </div>
            `).join('')}
          </div>
          <p class="text-[10px] text-on-surface-variant truncate">🚚 ${esc(ord.courier || 'DTDC Express')}${(ord.trackingNumber || ord.tracking_number) ? ` • AWB: <strong class="text-emerald-800">${esc(ord.trackingNumber || ord.tracking_number)}</strong>` : ''}</p>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            ${!ord.mockupApproved ? `
              <button type="button" onclick="window.handleApproveOrderMockup('${esc(ord.orderId)}')" class="flex-1 min-h-[44px] px-2.5 py-1.5 rounded-lg bg-[#9e3322] text-white text-[11px] font-bold cursor-pointer">
                Approve Pre-Pour Layout
              </button>
            ` : `
              <span class="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold inline-flex items-center">✓ Layout Approved</span>
            `}
            <button type="button" onclick="window.openOrderInvoiceModal('${esc(ord.orderId)}')" class="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-white border border-[#e4e0d8] text-primary text-[11px] font-semibold cursor-pointer">
              Tax Invoice
            </button>
            <button type="button" onclick="window.closeModalById('account-bar-modal'); window.handleReorder('${esc(ord.orderId)}');" class="min-h-[44px] px-2.5 py-1.5 rounded-lg bg-white border border-[#e4e0d8] text-primary text-[11px] font-semibold cursor-pointer">
              Reorder
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // Sync Header, Bottom Nav Badges & Top-Bar Account Drawer Slots
  function updateGlobalBadges() {
    const summary = Store.getCartSummary();
    const wishlist = Store.getWishlist();
    const pinInfo = Store.getPincodeInfo();
    const isAuth = typeof Store.isAuthenticated === 'function' ? Store.isAuthenticated() : false;
    const auth = (typeof Store.getAuthSession === 'function' && Store.getAuthSession()) || {};
    const profile = Store.getPatronProfile();

    document.querySelectorAll('.js-cart-badge').forEach(el => {
      const prevCount = parseInt(el.textContent, 10) || 0;
      el.textContent = summary.itemsCount;
      const isVisible = summary.itemsCount > 0;
      el.classList.toggle('hidden', !isVisible);
      if (isVisible && summary.itemsCount > prevCount) {
        el.classList.remove('badge-pop');
        void el.offsetWidth; // Force DOM reflow to re-trigger spring animation
        el.classList.add('badge-pop');
      }
    });
    try {
      window.dispatchEvent(new CustomEvent('vk-ui-updated'));
    } catch (_e) {}
    document.querySelectorAll('.js-wishlist-badge').forEach(el => {
      const prevCount = parseInt(el.textContent, 10) || 0;
      el.textContent = wishlist.length;
      const isVisible = wishlist.length > 0;
      el.classList.toggle('hidden', !isVisible);
      if (isVisible && wishlist.length > prevCount) {
        el.classList.remove('badge-pop');
        void el.offsetWidth; // Force DOM reflow to re-trigger spring animation
        el.classList.add('badge-pop');
      }
    });
    document.querySelectorAll('.js-header-pin').forEach(el => {
      el.textContent = pinInfo.pin;
    });

    // Update Top-Bar Account Button Label & Status Dot (if present)
    const barLabel = document.getElementById('header-account-bar-label');
    const barDot = document.getElementById('header-account-bar-dot');
    const displayName = (auth.name || (isAuth ? profile.name : '') || '').trim();
    if (barLabel) {
      barLabel.textContent = isAuth && displayName ? displayName.split(' ')[0] : 'Sign In';
    }
    if (barDot) {
      barDot.classList.toggle('hidden', !isAuth);
    }

    // Update Slide-Over Navigation Bar Account Card (#bar-drawer-account-slot)
    const drawerSlot = document.getElementById('bar-drawer-account-slot');
    if (drawerSlot) {
      if (isAuth) {
        const addrText = auth.address || profile.defaultAddress || '';
        const userFullName = displayName || auth.name || profile.name || auth.email || 'Patron';
        const userInitial = (userFullName[0] || 'V').toUpperCase();
        drawerSlot.innerHTML = `
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-10 h-10 rounded-full bg-primary text-white font-bold flex items-center justify-center text-sm shrink-0 shadow-2xs">${esc(userInitial)}</div>
              <div class="min-w-0">
                <p class="text-sm font-bold text-primary truncate mt-0.5" title="${esc(userFullName)}">${esc(userFullName)}</p>
                ${auth.email ? `<p class="text-[11px] text-on-surface-variant truncate">${esc(auth.email)}</p>` : ''}
              </div>
            </div>
          </div>
          ${addrText ? `<p class="text-[11px] text-on-surface-variant line-clamp-1 mt-2 bg-surface-container-low px-2 py-1 rounded border border-[#e4e0d8]">📍 ${esc(addrText)}</p>` : ''}
        `;
      } else {
        drawerSlot.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] uppercase tracking-wider font-bold text-primary flex items-center gap-1">
              <span class="material-symbols-outlined text-base text-secondary" aria-hidden="true">account_circle</span>
              <span>Account &amp; Orders</span>
            </span>
          </div>
          <p class="text-[11px] text-on-surface-variant leading-snug mt-1.5">Sign in to track orders, save delivery addresses, and view invoices.</p>
          <div class="pt-2.5">
            <button type="button" onclick="window.closeModalById('mobile-menu-drawer'); window.openCloudflareAuthModal(false);" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs hover:bg-primary-container transition">
              <span class="material-symbols-outlined text-base" aria-hidden="true">login</span>
              <span>Sign In / Create Account</span>
            </button>
          </div>
        `;
      }
    }

    // Update Slide-Over Drawer Authenticated Actions (#drawer-authenticated-actions)
    const drawerAuthActions = document.getElementById('drawer-authenticated-actions');
    if (drawerAuthActions) {
      if (isAuth) {
        drawerAuthActions.classList.remove('hidden');
        drawerAuthActions.innerHTML = `
          <span class="text-[10px] uppercase tracking-wider text-secondary font-bold px-1 pt-1 block">My Account</span>
          <button type="button" data-drawer-route="orders" onclick="window.closeModalById('mobile-menu-drawer'); window.navigateTo('orders');" class="drawer-nav-item min-h-[44px] p-2.5 rounded-xl text-left text-xs font-semibold text-primary hover:bg-surface-container flex items-center justify-between cursor-pointer transition">
            <span class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-secondary" aria-hidden="true">receipt_long</span>
              <span>My Orders</span>
            </span>
            <span class="material-symbols-outlined text-base text-outline drawer-nav-chevron" aria-hidden="true">chevron_right</span>
          </button>
          <button type="button" data-drawer-route="profile" onclick="window.closeModalById('mobile-menu-drawer'); window.navigateTo('profile');" class="drawer-nav-item min-h-[44px] p-2.5 rounded-xl text-left text-xs font-semibold text-primary hover:bg-surface-container flex items-center justify-between cursor-pointer transition">
            <span class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-secondary" aria-hidden="true">badge</span>
              <span>Manage Profile &amp; Address</span>
            </span>
            <span class="material-symbols-outlined text-base text-outline drawer-nav-chevron" aria-hidden="true">chevron_right</span>
          </button>
          <button type="button" onclick="window.closeModalById('mobile-menu-drawer'); window.handlePatronLogout();" class="drawer-nav-item min-h-[44px] p-2.5 rounded-xl text-left text-xs font-semibold text-[#9e3322] hover:bg-[#ffe4de]/40 flex items-center justify-between cursor-pointer transition">
            <span class="flex items-center gap-2.5">
              <span class="material-symbols-outlined text-base text-[#9e3322]" aria-hidden="true">logout</span>
              <span>Sign Out</span>
            </span>
            <span class="material-symbols-outlined text-base text-[#9e3322] drawer-nav-chevron" aria-hidden="true">chevron_right</span>
          </button>
        `;
      } else {
        drawerAuthActions.classList.add('hidden');
        drawerAuthActions.innerHTML = '';
      }
    }

    // Dynamic catalog count in drawer
    const totalCatalogItems = (typeof Store !== 'undefined' && Store.getProducts) ? Store.getProducts().length : 19;
    document.querySelectorAll('.js-drawer-catalog-count').forEach(el => {
      el.textContent = String(totalCatalogItems);
    });

    // Update Top-Bar Account & Shipping Popup Drawer (#account-bar-modal-body) - Strictly Profile & Address ONLY
    const barModalBody = document.getElementById('account-bar-modal-body');
    if (barModalBody) {
      if (isAuth) {
        const providerBadge = String(auth.provider || 'email').toUpperCase();
        const curName = auth.name || profile.name || '';
        const curPhone = auth.phone || profile.phone || '';
        const curEmail = auth.email || profile.email || '';
        const curAddr = (auth.address || profile.defaultAddress || '').trim();
        const curCity = (auth.city || profile.city || '').trim();
        const rawCurPin = (auth.pincode || profile.pincode || '').trim();
        const curPinMatch = curAddr ? curAddr.match(/\b([1-9][0-9]{5})\b/) : null;
        const curPin = rawCurPin || (curPinMatch ? curPinMatch[1] : '');
        const curFormattedAddr = [curAddr, curCity && !curAddr.toLowerCase().includes(curCity.toLowerCase()) ? curCity : ''].filter(Boolean).join(', ') + (curPin && !curAddr.includes(curPin) ? ` - ${curPin}` : '');

        barModalBody.innerHTML = `
          <div class="p-3.5 rounded-xl bg-white border border-[#e4e0d8] space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold uppercase">${esc(providerBadge)} VERIFIED</span>
              <button type="button" onclick="window.handlePatronLogout()" class="min-h-[44px] px-2 flex items-center text-xs font-bold text-[#9e3322] hover:underline cursor-pointer">Sign Out</button>
            </div>
            <p class="text-sm font-bold text-primary break-words">${esc(curName)}</p>
            <p class="text-xs text-on-surface-variant break-words">${esc(curEmail)}${curPhone ? ' • ' + esc(curPhone) : ''}</p>
            <p class="text-xs text-primary bg-surface-container-low p-2.5 rounded-lg border border-[#e4e0d8] break-words">
              <strong class="block text-[10px] uppercase tracking-wider text-secondary mb-0.5">Saved Delivery Address</strong>
              ${curFormattedAddr ? esc(curFormattedAddr) : 'No address saved yet — will be collected at checkout or below.'}
            </p>
          </div>

          <form novalidate id="bar-account-form" onsubmit="window.saveBarAccountDetails(event)" class="p-3.5 rounded-xl bg-white border border-[#e4e0d8] space-y-2.5">
            <h4 class="text-xs font-bold text-primary uppercase tracking-wider">Update Account &amp; Delivery Address</h4>
            <div>
              <label for="bar-prof-name" class="text-[11.5px] font-semibold text-primary block mb-1">Full Name *</label>
              <input id="bar-prof-name" type="text" required value="${esc(curName)}" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition box-border leading-normal">
            </div>
            <div>
              <label for="bar-prof-phone" class="text-[11.5px] font-semibold text-primary block mb-1">Mobile / WhatsApp *</label>
              <input id="bar-prof-phone" type="tel" required value="${esc(curPhone)}" placeholder="+91 98765 43210" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 font-spec-numeral text-[13.5px] text-primary focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition box-border leading-normal">
            </div>
            <div>
              <label for="bar-prof-email" class="text-[11.5px] font-semibold text-primary block mb-1">Email Address *</label>
              <input id="bar-prof-email" type="email" required value="${esc(curEmail)}" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition box-border leading-normal">
            </div>
            <div class="flex flex-col gap-1">
              <label for="bar-prof-address" class="text-[14px] leading-[1.3] font-semibold text-gray-800 block">Street address</label>
              <textarea id="bar-prof-address" rows="1" required autocomplete="shipping street-address" placeholder="House no., street, locality" oninput="window.syncAutoGrowTextarea && window.syncAutoGrowTextarea(this)" onpaste="requestAnimationFrame(() => window.syncAutoGrowTextarea && window.syncAutoGrowTextarea(this))" style="height: 40px; overflow-y: hidden;" class="w-full min-h-[40px] py-2 px-3 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] resize-none transition-colors outline-none leading-[22px] box-border">${esc(curAddr)}</textarea>
            </div>
            <div class="vk-city-pin-grid">
              <div class="flex flex-col gap-1 min-w-0">
                <label for="bar-prof-city" class="text-[14px] leading-[1.3] font-semibold text-gray-800 block">City</label>
                <input id="bar-prof-city" type="text" required autocomplete="shipping address-level2" value="${esc(curCity)}" placeholder="City" class="w-full min-h-[40px] h-[40px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal">
              </div>
              <div class="flex flex-col gap-1 min-w-0">
                <label for="bar-prof-pincode" class="text-[14px] leading-[1.3] font-semibold text-gray-800 block">PIN code</label>
                <input id="bar-prof-pincode" type="text" inputmode="numeric" required maxlength="6" pattern="[1-9][0-9]{5}" autocomplete="shipping postal-code" value="${esc(curPin)}" placeholder="6 digits" class="w-full min-h-[40px] h-[40px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 font-spec-numeral text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal">
              </div>
            </div>
            <button type="submit" style="height: 40px; min-height: 40px;" class="w-full min-h-[40px] h-10 py-2 rounded-[10px] bg-primary text-white text-[13.5px] font-semibold cursor-pointer shadow-2xs active:scale-98 transition">Save Account Details</button>
          </form>

          <div class="pt-2 border-t border-[#e4e0d8]">
            <button type="button" onclick="window.closeModalById('account-bar-modal'); window.navigateTo('orders');" class="w-full min-h-[44px] py-2 px-3 rounded-xl bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-primary text-xs font-bold flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-base text-secondary" aria-hidden="true">package_2</span>
                <span>Looking for Orders? Track Orders &amp; Floral Timeline</span>
              </span>
              <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        `;
      } else {
        barModalBody.innerHTML = `
          <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary text-[10px] font-bold uppercase">Guest Mode</span>
              <span class="text-[11px] text-secondary font-semibold">Verified Account</span>
            </div>
            <p class="text-xs text-on-surface-variant leading-relaxed">
              You can browse all <strong>Vistāra Krafts</strong> keepsakes, save items to your wishlist, and build your bag freely. Sign in with 1 click when you are ready to place an order.
            </p>
            <button type="button" onclick="window.closeModalById('account-bar-modal'); window.openCloudflareAuthModal(false);" class="btn-shimmer w-full min-h-[48px] py-2.5 rounded-xl bg-primary text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer">
              <span class="material-symbols-outlined text-base" aria-hidden="true">login</span>
              <span>Sign In / Create Account</span>
            </button>
          </div>

          <div class="pt-2 border-t border-[#e4e0d8]">
            <button type="button" onclick="window.closeModalById('account-bar-modal'); window.navigateTo('orders');" class="w-full min-h-[44px] py-2 px-3 rounded-xl bg-surface-container-low hover:bg-surface-container border border-[#e4e0d8] text-primary text-xs font-bold flex items-center justify-between cursor-pointer">
              <span class="flex items-center gap-1.5">
                <span class="material-symbols-outlined text-base text-secondary" aria-hidden="true">package_2</span>
                <span>Track Orders &amp; Floral Timeline</span>
              </span>
              <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        `;
      }
    }
  }
  window.updateGlobalBadges = updateGlobalBadges;

  let lastRenderedRouteKey = '';
  let pendingCatalogRestorePlace = null;

  function captureCatalogHistoryPlace(productId) {
    if (typeof window === 'undefined' || !window.history || typeof window.history.replaceState !== 'function') return null;
    try {
      const cardEl = productId ? document.getElementById('product-card-' + productId) : null;
      const viewportTop = cardEl ? Math.round(cardEl.getBoundingClientRect().top) : null;
      const place = {
        productId: productId ? String(productId) : null,
        viewportTop: viewportTop,
        scrollY: Math.round(window.scrollY || 0),
        filters: {
          category: AppState.catalogCategory || 'all',
          ratio: AppState.catalogRatioFilter || 'all',
          maxPrice: Number(AppState.catalogMaxPrice || 12000),
          search: AppState.catalogSearch || '',
          persona: AppState.feedPersona || 'all'
        },
        sort: AppState.catalogSort || 'popular',
        visibleCount: Number(AppState.catalogVisibleCount || 8)
      };
      const nextState = Object.assign({}, window.history.state || {}, { vkCatalogPlace: place });
      window.history.replaceState(nextState, document.title, window.location.href);
      return place;
    } catch (_e) {
      return null;
    }
  }

  function clearCatalogHistoryPlace() {
    pendingCatalogRestorePlace = null;
    try {
      sessionStorage.removeItem('vk_catalog_scrollY');
      sessionStorage.removeItem('vk_last_viewed_product_id');
      sessionStorage.removeItem('vk_catalog_visibleCount');
    } catch (_e) {}
    if (typeof window !== 'undefined' && window.history && typeof window.history.replaceState === 'function') {
      try {
        if (window.history.state && window.history.state.vkCatalogPlace) {
          const nextState = Object.assign({}, window.history.state);
          delete nextState.vkCatalogPlace;
          window.history.replaceState(nextState, document.title, window.location.href);
        }
      } catch (_e) {}
    }
  }

  // Route Navigation
  window.navigateTo = function (route, param = null) {
    const currentHash = window.location.hash || '#/';
    if (AppState.currentRoute === 'catalog' && route !== 'catalog') {
      captureCatalogHistoryPlace(route === 'product' ? param : null);
      try {
        if (window.scrollY >= 150) {
          sessionStorage.setItem('vk_catalog_scrollY', String(Math.round(window.scrollY)));
          sessionStorage.setItem('vk_catalog_visibleCount', String(AppState.catalogVisibleCount || 8));
        } else {
          sessionStorage.removeItem('vk_catalog_scrollY');
        }
      } catch (_e) {}
    } else if (route === 'catalog' && AppState.currentRoute !== 'catalog' && param !== null) {
      clearCatalogHistoryPlace();
      try {
        window.scrollTo(0, 0);
      } catch (_e) {}
    }
    let targetHash = '#/' + route;
    if (route === 'product' && param) {
      try {
        sessionStorage.setItem('vk_last_viewed_product_id', String(param));
        if (AppState.currentRoute === 'catalog' && window.scrollY >= 150) {
          sessionStorage.setItem('vk_catalog_scrollY', String(Math.round(window.scrollY)));
        }
      } catch (_e) {}
      AppState.currentProductId = param;
      AppState.selectedVariantIdx = 0;
      const prod = Store.getProductById(param);
      if (prod && prod.variants) {
        const popIdx = prod.variants.findIndex(v => v.popular);
        AppState.selectedVariantIdx = popIdx > -1 ? popIdx : 0;
      }
      AppState.pdpQty = 1;
      AppState.pdpGalleryIdx = 0;
      AppState.pdpCustomNote = '';
      targetHash = '#/product/' + param;
    } else if (route === 'order-confirmed' && param) {
      AppState.confirmedOrderId = String(param).replace(/^#/, '').trim();
      targetHash = `#/order-confirmed/${encodeURIComponent(AppState.confirmedOrderId)}`;
    } else if (route === 'order' && param) {
      AppState.currentOrderId = String(param).replace(/^#/, '').trim();
      targetHash = `#/order/${encodeURIComponent(AppState.currentOrderId)}`;
    } else if (route === 'catalog') {
      if (param !== null) {
        const normalizedCat = typeof normalizeCatalogCategory === 'function'
          ? normalizeCatalogCategory(param || 'all')
          : (param || 'all');
        AppState.catalogCategory = normalizedCat;
        AppState.catalogVisibleCount = 8;
        targetHash = normalizedCat && normalizedCat !== 'all'
          ? '#/catalog?category=' + encodeURIComponent(normalizedCat)
          : '#/catalog';
      } else {
        targetHash = (AppState.catalogCategory && AppState.catalogCategory !== 'all')
          ? '#/catalog?category=' + encodeURIComponent(AppState.catalogCategory)
          : '#/catalog';
      }
    }

    // Never re-render from scratch if user taps/double-taps the exact active route
    const isSameHome = route === 'home' && AppState.currentRoute === 'home' && (currentHash === '#/' || currentHash === '#/home' || currentHash === '#');
    const isSameExactRoute = isSameHome || (AppState.currentRoute === route && currentHash === targetHash && (route !== 'product' || param === AppState.currentProductId));
    if (isSameExactRoute) {
      if (typeof window.scrollTo === 'function' && window.scrollY > 24) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    handleRouteChange(true);
  };

  function parseHash() {
    let raw = (window.location.hash || '').replace(/^#\/?/, '');
    if (!raw && typeof window !== 'undefined' && window.location && window.location.pathname) {
      const pathClean = window.location.pathname.replace(/^\/+|\/+$/g, '');
      const knownPrefixes = ['product/', 'order-confirmed/', 'order/', 'payment-failed', 'catalog', 'cat', 'catalogue', 'cart', 'wishlist', 'orders', 'account', 'profile', 'social', 'custom-studio'];
      if (pathClean && knownPrefixes.some(pref => pathClean === pref || pathClean.startsWith(pref))) {
        raw = pathClean + (window.location.search || '');
      }
    }
    if (!raw) raw = 'home';
    // Guard against OAuth callback tokens in hash (e.g., #access_token=... or #error_description=...)
    if (raw.startsWith('access_token=') || raw.includes('&access_token=') || raw.startsWith('error_description=') || raw.startsWith('error=')) {
      try {
        const saved = sessionStorage.getItem('vk_route_before_auth');
        if (saved && saved !== '#' && saved !== '#/' && !saved.includes('access_token=') && !saved.includes('error=')) {
          raw = saved.replace(/^#\/?/, '');
        } else {
          raw = 'home';
        }
      } catch (_e) {
        raw = 'home';
      }
    }
    const qIdx = raw.indexOf('?');
    const pathPart = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
    const queryPart = qIdx >= 0 ? raw.slice(qIdx + 1) : '';
    const parts = (pathPart || '').split('/');
    let route = parts[0] || 'home';
    if (route === 'cat' || route === 'catalogue') {
      route = 'catalog';
    } else if (route === 'order') {
      route = 'order-detail';
    }
    const param = parts[1] || null;
    const queryParams = {};
    if (queryPart) {
      queryPart.split('&').forEach(pair => {
        if (!pair) return;
        const eqIdx = pair.indexOf('=');
        const k = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
        const v = eqIdx >= 0 ? pair.slice(eqIdx + 1) : '';
        try {
          queryParams[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
        } catch (_e) {
          queryParams[k] = v;
        }
      });
    }
    return { route, param, queryParams };
  }

  function handleRouteChange(forceResetScroll = false) {
    if (isAccountSuspendedActive) {
      window.renderSuspensionLockoutScreen(suspendedUserEmail);
      return;
    }
    const { route, param, queryParams } = parseHash();
    if (route === 'privacy') {
      window.location.href = '/privacy';
      return;
    }
    if (route === 'terms') {
      window.location.href = '/terms';
      return;
    }
    if (route === 'verify' || route === 'confirm' || route === 'auth') {
      AppState.currentRoute = 'home';
      setTimeout(() => {
        const email = queryParams?.email || '';
        const code = queryParams?.code || queryParams?.token || '';
        if (typeof window.openCloudflareAuthModal === 'function') {
          window.openCloudflareAuthModal();
        }
        if (typeof window.openEmailOtpStep === 'function') {
          window.openEmailOtpStep(email, {});
          if (code) {
            const otpInput = document.getElementById('cf-auth-otp-input');
            if (otpInput) otpInput.value = code;
          }
        }
      }, 150);
      return;
    }
    const validRoutes = ['home', 'catalog', 'cat', 'catalogue', 'product', 'order-confirmed', 'order-detail', 'payment-failed', 'social', 'custom-studio', 'wishlist', 'cart', 'account', 'orders', 'profile', '404', '500'];

    if (AppState.currentRoute === 'catalog' && route !== 'catalog') {
      try {
        if (window.scrollY >= 150) {
          sessionStorage.setItem('vk_catalog_scrollY', String(Math.round(window.scrollY)));
          sessionStorage.setItem('vk_catalog_visibleCount', String(AppState.catalogVisibleCount || 8));
        } else {
          sessionStorage.removeItem('vk_catalog_scrollY');
        }
      } catch (_e) {}
    }

    if (!validRoutes.includes(route)) {
      AppState.currentRoute = '404';
    } else if (route === 'product') {
      if (!param) {
        AppState.currentRoute = '404';
      } else {
        const prod = Store.getProductById(param);
        if (!prod) {
          const catalogSettled = typeof Store.hasCatalogSynced === 'function' ? Store.hasCatalogSynced() : false;
          if (!catalogSettled && typeof Store.syncFromSupabase === 'function') {
            AppState.currentRoute = 'product';
            AppState.currentProductId = param;
            Store.syncFromSupabase();
          } else {
            AppState.currentRoute = '404';
          }
        } else {
          AppState.currentRoute = 'product';
          AppState.currentProductId = prod.id;
          if (prod.variants && AppState.selectedVariantIdx >= prod.variants.length) {
            AppState.selectedVariantIdx = 0;
          }
          if (typeof Store.recordRecentlyViewed === 'function') {
            Store.recordRecentlyViewed(AppState.currentProductId);
          }
        }
      }
    } else {
      if (AppState.currentRoute === 'orders' && route === 'order-detail' && typeof window !== 'undefined') {
        AppState.ordersScrollY = window.scrollY || 0;
      }
      if (AppState.currentRoute === 'order-detail' && route === 'orders') {
        AppState.pendingOrdersScrollRestore = true;
      }
      AppState.currentRoute = route;
      if (route === 'custom-studio' && !AppState.studioLoadedOnce && !AppState.studioLoading && typeof window.loadCustomStudioPieces === 'function') {
        window.loadCustomStudioPieces();
      }
      if (route === 'order-detail') {
        AppState.currentOrderId = param ? String(param).replace(/^#/, '').trim() : '';
        if (Store && typeof Store.syncOrdersFromSupabase === 'function' && (!Store.hasOrdersSynced || !Store.hasOrdersSynced())) {
          Store.syncOrdersFromSupabase().catch(() => {});
        }
      }
      if (route === 'order-confirmed') {
        AppState.confirmedOrderId = param || '';
        AppState.orderReconcilePending = Boolean(queryParams && queryParams.reconciling === '1');
        if (Store && typeof Store.syncOrdersFromSupabase === 'function') {
          Store.syncOrdersFromSupabase().catch(() => {});
        }
      }
    }

    if (AppState.currentRoute === 'catalog' && queryParams && Object.prototype.hasOwnProperty.call(queryParams, 'q')) {
      AppState.catalogSearch = queryParams.q || '';
    }
    if (AppState.currentRoute === 'catalog') {
      const urlCat = (queryParams && queryParams.category) || param;
      if (urlCat) {
        AppState.catalogCategory = typeof normalizeCatalogCategory === 'function'
          ? normalizeCatalogCategory(urlCat)
          : String(urlCat).toLowerCase().trim();
      } else if (!pendingCatalogRestorePlace && !(typeof window !== 'undefined' && window.history && window.history.state && window.history.state.vkCatalogPlace)) {
        AppState.catalogCategory = 'all';
      }
    }

    if (AppState.currentRoute === 'catalog') {
      const historyPlace = pendingCatalogRestorePlace ||
        (typeof window !== 'undefined' && window.history && window.history.state && window.history.state.vkCatalogPlace
          ? window.history.state.vkCatalogPlace
          : null);

      if (historyPlace && typeof historyPlace === 'object') {
        pendingCatalogRestorePlace = historyPlace;
        if (historyPlace.filters) {
          AppState.catalogCategory = historyPlace.filters.category || 'all';
          AppState.catalogRatioFilter = historyPlace.filters.ratio || 'all';
          AppState.catalogMaxPrice = Number(historyPlace.filters.maxPrice || 12000);
          AppState.catalogSearch = historyPlace.filters.search || '';
          AppState.feedPersona = historyPlace.filters.persona || 'all';
        }
        if (historyPlace.sort) {
          AppState.catalogSort = historyPlace.sort;
        }
        const filteredForRestore = getFilteredCatalogProducts();
        const targetIdx = historyPlace.productId
          ? filteredForRestore.findIndex(p => String(p.id) === String(historyPlace.productId))
          : -1;
        const neededCount = targetIdx >= 0 ? targetIdx + 1 : 8;
        AppState.catalogVisibleCount = Math.max(8, Number(historyPlace.visibleCount || 8), neededCount);
      } else {
        try {
          const savedCount = parseInt(sessionStorage.getItem('vk_catalog_visibleCount') || '0', 10);
          if (savedCount > AppState.catalogVisibleCount) {
            AppState.catalogVisibleCount = savedCount;
          }
        } catch (_e) {}
      }
    }

    const nextRouteKey = `${AppState.currentRoute}:${AppState.currentRoute === 'product' ? AppState.currentProductId : AppState.currentRoute === 'catalog' ? `${AppState.catalogCategory}:${AppState.catalogSearch}` : ''}`;
    const isInitialBoot = (lastRenderedRouteKey === '');
    const routeChanged = Boolean(forceResetScroll === true) || nextRouteKey !== lastRenderedRouteKey;
    if (nextRouteKey === lastRenderedRouteKey && forceResetScroll !== true) {
      return;
    }
    lastRenderedRouteKey = nextRouteKey;

    const shouldResetOnTransition = Boolean(forceResetScroll === true) || (!isInitialBoot && routeChanged && !pendingCatalogRestorePlace);
    renderActiveView({ resetScroll: shouldResetOnTransition });
    updateNavHighlight();
    syncAdaptiveNavigation();
    updateGlobalBadges();
    syncBodyModalLock();

    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('route-product', AppState.currentRoute === 'product');
      document.body.classList.toggle('route-cart', AppState.currentRoute === 'cart');
    }

    if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackPageView === 'function') {
      window.VistaraAnalytics.trackPageView(AppState.currentRoute, document.title);
    }

    if ((AppState.currentRoute === 'account' || AppState.currentRoute === 'orders') && Store && typeof Store.syncOrdersFromSupabase === 'function') {
      Store.syncOrdersFromSupabase().catch(() => {});
    }
  }
  window.handleRouteChange = handleRouteChange;

  function updateNavHighlight() {
    const active = AppState.currentRoute;
    try {
      window.dispatchEvent(new CustomEvent('vk-route-change', { detail: { route: active } }));
    } catch (_e) {}
    document.querySelectorAll('[data-nav-route]').forEach(btn => {
      const r = btn.getAttribute('data-nav-route');
      const isCurrent = (r === active) || 
                        (active === 'product' && r === 'catalog') || 
                        (r === 'orders' && (active === 'orders' || active === 'order-detail' || active === 'account')) ||
                        (r === 'account' && (active === 'account' || active === 'orders'));
      if (btn.classList.contains('bottom-tab-item')) {
        btn.classList.toggle('text-primary', isCurrent);
        btn.classList.toggle('font-bold', isCurrent);
        btn.classList.toggle('bg-[#9e3322]/10', isCurrent);
        btn.classList.toggle('text-on-surface-variant', !isCurrent);
        const icon = btn.querySelector('.material-symbols-outlined');
        if (icon) icon.style.fontVariationSettings = isCurrent ? "'FILL' 1" : "'FILL' 0";
      } else if (btn.classList.contains('desktop-nav-item')) {
        btn.classList.toggle('text-primary', isCurrent);
        btn.classList.toggle('border-b-2', isCurrent);
        btn.classList.toggle('border-secondary', isCurrent);
        btn.classList.toggle('font-semibold', isCurrent);
        btn.classList.toggle('text-on-surface-variant', !isCurrent);
      }
    });

    // Mobile Drawer Navigation Item Highlighting
    document.querySelectorAll('.drawer-nav-item[data-drawer-route]').forEach(btn => {
      const r = btn.getAttribute('data-drawer-route');
      const isCurrent = (r === active) || (active === 'product' && r === 'catalog');
      btn.classList.toggle('text-[#9e3322]', isCurrent);
      btn.classList.toggle('bg-[#ffe4de]/50', isCurrent);
      btn.classList.toggle('font-bold', isCurrent);
      btn.classList.toggle('text-primary', !isCurrent);
      btn.classList.toggle('font-semibold', !isCurrent);
      const chevron = btn.querySelector('.drawer-nav-chevron');
      if (chevron) {
        chevron.classList.toggle('text-[#9e3322]', isCurrent);
        chevron.classList.toggle('text-outline', !isCurrent);
      }
      const icon = btn.querySelector('.material-symbols-outlined:not(.drawer-nav-chevron)');
      if (icon) {
        icon.classList.toggle('text-[#9e3322]', isCurrent);
        icon.classList.toggle('text-secondary', !isCurrent);
      }
    });
  }

  // Adaptive Navigation System: Context-Aware Navigation Presentation
  function syncAdaptiveNavigation() {
    const active = AppState.currentRoute;
    if (typeof document === 'undefined') return;

    // 1. Top Header Bag Icon:
    // Hidden on mobile (<1024px) where the floating bottom Bag tab is primary;
    // persistently visible on desktop (>=1024px) where the bottom bar is hidden.
    const headerCartBtn = document.getElementById('btn-header-cart');
    if (headerCartBtn) {
      headerCartBtn.classList.remove('hidden');
      headerCartBtn.style.display = '';
    }

    // 2. Hamburger Menu Button:
    // Persistently visible across all routes and viewports.
    const headerMenuBtn = document.getElementById('btn-header-menu');
    if (headerMenuBtn) {
      headerMenuBtn.classList.remove('hidden');
      headerMenuBtn.style.display = '';
    }

    // 3. Top Header Search Icon (Hide on Catalog, Custom Studio, Shopping Bag, Orders, Order Details, Checkout, and Profile/Settings)
    const headerSearchBtn = document.getElementById('btn-header-search');
    if (headerSearchBtn) {
      const hideSearchRoutes = ['catalog', 'cat', 'catalogue', 'custom-studio', 'cart', 'orders', 'order-detail', 'checkout', 'profile', 'account'];
      const checkoutModalEl = document.getElementById('checkout-modal');
      const isCheckoutOpen = Boolean(checkoutModalEl && !checkoutModalEl.classList.contains('hidden'));
      const shouldHideSearch = hideSearchRoutes.includes(active) || isCheckoutOpen;
      if (shouldHideSearch) {
        headerSearchBtn.classList.add('hidden');
        headerSearchBtn.classList.remove('flex');
        headerSearchBtn.style.display = 'none';
        const drawerEl = document.getElementById('header-search-bar-drawer');
        if (drawerEl) drawerEl.classList.add('hidden');
      } else {
        headerSearchBtn.classList.remove('hidden', 'sm:hidden');
        headerSearchBtn.classList.add('flex');
        headerSearchBtn.style.display = '';
      }
    }

    if (typeof Store !== 'undefined' && typeof Store.applyAnnouncementBar === 'function') {
      Store.applyAnnouncementBar();
    }
  }
  window.syncAdaptiveNavigation = syncAdaptiveNavigation;

  // Apple-Grade Shimmer Skeleton Card Renderer for Catalogue Progressive Streaming
  function renderProductSkeletonCard(isListView = false) {
    if (isListView) {
      return `
        <div class="ram-card p-3.5 sm:p-4 rounded-2xl bg-white border border-[#e4e0d8] shadow-2xs flex items-center gap-3.5 sm:gap-4 overflow-hidden" aria-hidden="true">
          <div class="w-20 h-20 sm:w-24 sm:h-24 rounded-xl skeleton-box shrink-0"></div>
          <div class="flex-1 flex flex-col gap-2 min-w-0">
            <div class="h-3.5 w-3/4 rounded-full skeleton-box"></div>
            <div class="h-2.5 w-1/2 rounded-full skeleton-box"></div>
            <div class="h-4 w-20 rounded-md skeleton-box mt-1"></div>
          </div>
        </div>
      `;
    }
    return `
      <div class="ram-card p-3 sm:p-3.5 rounded-2xl bg-white border border-[#e4e0d8] shadow-2xs flex flex-col gap-2.5 overflow-hidden" aria-hidden="true">
        <div class="w-full aspect-square rounded-xl skeleton-box"></div>
        <div class="flex flex-col gap-1.5 pt-1">
          <div class="h-3.5 w-3/4 rounded-full skeleton-box"></div>
          <div class="h-2.5 w-1/2 rounded-full skeleton-box"></div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t border-[#f0ede6]">
          <div class="h-4 w-16 rounded-md skeleton-box"></div>
          <div class="h-7 w-20 rounded-xl skeleton-box"></div>
        </div>
      </div>
    `;
  }

  // Helper: Route Storage / Cloudinary images for optimal edge CDN & viewport sizing
  function optimizeProductImgUrl(rawUrl, targetWidth = 480) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    let url = rawUrl.trim();
    const supaMarker = 'niamxrskqhjvzwxomxrx.supabase.co/storage/v1/object/public/';
    if (url.includes(supaMarker) && typeof window !== 'undefined' && window.location) {
      const host = window.location.hostname || '';
      if (host === 'vistarakrafts.com' || host.endsWith('.vistarakrafts.com') || host.endsWith('.workers.dev')) {
        const idx = url.indexOf(supaMarker);
        url = '/cdn-assets/' + url.slice(idx + supaMarker.length);
      }
    }
    if (url.includes('res.cloudinary.com') && typeof window !== 'undefined' && window.VistaraCloudinary && typeof window.VistaraCloudinary.optimize === 'function') {
      return window.VistaraCloudinary.optimize(url, { width: targetWidth, crop: 'limit', quality: 'auto', format: 'auto' });
    }
    return url;
  }

  // Reusable Product Card Renderer
  function isCustomerVisibleProduct(p) {
    if (!p) return false;
    const id = String(p.id || '').toLowerCase();
    const sku = String(p.sku || '').toLowerCase();
    const name = String(p.name || '').toLowerCase();
    const img = String(p.image || '').toLowerCase();
    if (id === 'prod_test_compete_1unit' || id.startsWith('prod_test_')) return false;
    if (sku.startsWith('sku-compete')) return false;
    if (name.includes('competitor piece')) return false;
    if (img.endsWith('/test.jpg') || img === 'test.jpg') return false;
    return true;
  }

  function getCategoryCardSpecs(p) {
    const cat = String(p.category || '').toLowerCase();
    const id = String(p.id || '').toLowerCase();
    const specs = (p.specs && typeof p.specs === 'object') ? p.specs : {};
    const sizes = Array.isArray(p.sizes) ? p.sizes : [];
    const firstSize = sizes[0] ? (typeof sizes[0] === 'string' ? sizes[0] : sizes[0].label) : '';
    const isResin = id.startsWith('vk-cat-res-') || cat === 'casting' || cat === 'deep_pour' || cat === 'uv_resin';

    if (isResin) {
      if (id === 'vk-cat-res-uvcs' || cat === 'uv_resin') {
        return ['UV Cure', specs.hardness ? String(specs.hardness).split(' ')[0] : 'Crystal Clear'];
      }
      const parts = [];
      if (p.ratio) parts.push(`Mix ${p.ratio}`);
      if (p.pourDepth) parts.push(`Pour ${p.pourDepth}`);
      return parts.length ? parts : ['Clear Epoxy'];
    }
    if (cat === 'molds') {
      const parts = [];
      if (firstSize) parts.push(firstSize);
      else if (specs.dimensions) parts.push(String(specs.dimensions));
      parts.push('Reusable Silicone');
      return parts;
    }
    if (cat === 'pigments') {
      const parts = [];
      if (p.unitPriceLabel) parts.push(p.unitPriceLabel);
      else if (specs.weight) parts.push(String(specs.weight));
      parts.push('Resin Colour');
      return parts;
    }
    if (cat === 'keepsakes') {
      return ['Made to Order', firstSize || 'Custom Keepsake'];
    }
    const parts = [];
    if (p.unitPriceLabel) parts.push(p.unitPriceLabel);
    else if (firstSize) parts.push(firstSize);
    else if (specs.volume || specs.weight || specs.dimensions) parts.push(String(specs.volume || specs.weight || specs.dimensions));
    if (parts.length === 0) parts.push('Studio Supply');
    return parts;
  }

  function renderProductCard(p, isListView = false, cardIndex = 0) {
    const isFav = Store.isWishlisted(p.id);
    const discountPct = p.regularPrice > p.price ? Math.round(((p.regularPrice - p.price) / p.regularPrice) * 100) : 0;

    const rawColors = Array.isArray(p.colors) ? p.colors : [];
    const rawShapes = Array.isArray(p.shapes) ? p.shapes : [];
    const rawSizes = Array.isArray(p.sizes) ? p.sizes : [];

    const colors = rawColors.map((c, i) => (typeof c === 'string' ? { id: 'c' + i, label: c, hex: '#cda851' } : c));
    const shapes = rawShapes.map((s, i) => (typeof s === 'string' ? { id: 's' + i, label: s } : s));
    const sizes = rawSizes.map((sz, i) => (typeof sz === 'string' ? { id: 'sz' + i, label: sz, priceDelta: 0 } : sz));

    const hasVarieties = colors.length > 0 || shapes.length > 0 || sizes.length > 0;

    if (!AppState.cardVarieties[p.id]) {
      AppState.cardVarieties[p.id] = { colorIdx: 0, shapeIdx: 0, sizeIdx: 0, open: false };
    }
    const varState = AppState.cardVarieties[p.id];
    const currentColorIdx = colors.length ? Math.min(varState.colorIdx || 0, colors.length - 1) : -1;
    const currentShapeIdx = shapes.length ? Math.min(varState.shapeIdx || 0, shapes.length - 1) : -1;
    const currentSizeIdx = sizes.length ? Math.min(varState.sizeIdx || 0, sizes.length - 1) : -1;
    const currentColor = currentColorIdx >= 0 ? colors[currentColorIdx] : null;
    const currentShape = currentShapeIdx >= 0 ? shapes[currentShapeIdx] : null;
    const currentSize = currentSizeIdx >= 0 ? sizes[currentSizeIdx] : null;
    const isOpen = Boolean(varState.open);
    const activePrice = p.price + (currentSize?.priceDelta || 0);
    const prodReviews = (AppState.reviews && AppState.reviews[p.id]) || [];
    const reviewsCount = prodReviews.length;
    const avgRating = reviewsCount > 0
      ? (prodReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / reviewsCount).toFixed(1)
      : null;

    const isMasculine = p.gender === 'men' || p.genderAffinity === 'masculine';
    const isFeminine = p.gender === 'women' || p.genderAffinity === 'feminine';
    const affinityTag = isMasculine
      ? `<span class="gifting-badge gifting-badge-him" title="Curated for Him • Wood & Dark Resin">👔 For Him</span>`
      : (isFeminine ? `<span class="gifting-badge gifting-badge-her" title="Curated for Her • Floral Keepsake">🌸 For Her</span>` : '');

    if (isListView) {
      return `
        <article id="product-card-${esc(p.id)}" class="ram-card product-card-contain sotd-reveal p-3 sm:p-3.5 flex flex-col sm:flex-row gap-3.5 items-start sm:items-center group" data-product-id="${esc(p.id)}">
          <div class="relative w-full sm:w-28 h-32 sm:h-28 rounded-xl bg-surface-container-low overflow-hidden shrink-0 cursor-pointer" onclick="window.navigateTo('product', '${esc(p.id)}')">
            <img src="${esc(optimizeProductImgUrl(p.image, 360))}" alt="${esc(p.name)}" width="112" height="112" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="${cardIndex < 4 ? 'eager' : 'lazy'}" fetchpriority="${cardIndex < 2 ? 'high' : (cardIndex < 4 ? 'auto' : 'low')}" decoding="async">
            <div class="absolute top-1.5 left-1.5 flex flex-col gap-0.5 max-w-[calc(100%-1rem)] pointer-events-none">
              <span class="truncate px-1.5 py-0.5 rounded-md bg-primary text-on-primary text-[8.5px] font-semibold shadow-xs">${esc(p.badge)}</span>
              ${affinityTag}
            </div>
          </div>
          <div class="flex-1 min-w-0 w-full flex flex-col justify-between gap-2">
            <div>
              <div class="flex items-center justify-between gap-2">
${avgRating ? `
                  <div class="flex items-center gap-1.5 text-xs text-secondary">
                    <span class="material-symbols-outlined text-[14px]" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span>
                    <span class="font-spec-numeral font-bold text-primary">${avgRating}</span>
                    <span class="text-outline font-spec-numeral">(${reviewsCount})</span>
                    ${affinityTag ? `<span class="hidden sm:inline-block">${affinityTag}</span>` : ''}
                  </div>
                ` : (affinityTag ? `<div class="flex items-center gap-1.5">${affinityTag}</div>` : `<div></div>`)}
                <button type="button" aria-label="Toggle Wishlist" data-wishlist-btn="${esc(p.id)}" onclick="window.handleWishlistToggle(event, '${esc(p.id)}')" class="w-8 h-8 bg-transparent border-0 flex items-center justify-center ${isFav ? 'text-[#9e3322]' : 'text-primary'} hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Save to Wishlist">
                  <svg class="w-4 h-4 ${isFav ? 'fill-[#9e3322] stroke-[#9e3322]' : 'fill-none stroke-current'} transition-colors" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                  </svg>
                </button>
              </div>
              <h2 class="font-headline-sm text-base text-primary font-semibold cursor-pointer hover:text-secondary transition-colors line-clamp-2" onclick="window.navigateTo('product', '${esc(p.id)}')">${esc(p.name)}</h2>
              <p class="text-xs text-on-surface-variant line-clamp-2 mt-0.5">${esc(p.subtitle)}</p>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${getCategoryCardSpecs(p).map(lbl => `<span class="px-2 py-0.5 rounded bg-surface-container-high text-primary font-spec-numeral text-[11px]">${esc(lbl)}</span>`).join('')}
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container">
              <div class="flex items-baseline gap-2">
                <span class="font-spec-numeral text-lg font-bold text-primary">${formatINR(activePrice)}</span>
                <span class="font-spec-numeral text-xs text-outline line-through">${formatINR(p.regularPrice + (currentSize?.priceDelta || 0))}</span>
                ${discountPct > 0 ? `<span class="text-[11px] font-bold text-[#9e3322]">${discountPct}% OFF</span>` : ''}
              </div>
              <div class="flex items-center gap-2">
                <button type="button" onclick="window.navigateTo('product', '${esc(p.id)}')" class="min-h-[44px] px-3.5 py-2 rounded-lg border border-primary text-primary text-xs font-semibold hover:bg-surface-container-high transition-colors cursor-pointer">Specs</button>
                <button type="button" onclick="window.handleQuickAdd(this, '${esc(p.id)}')" ${p.inStock === false ? 'disabled' : ''} class="vk-bag-add min-h-[44px] px-4 py-2 rounded-lg ${p.inStock === false ? 'bg-surface-container text-on-surface-variant cursor-not-allowed opacity-60' : 'bg-primary text-on-primary cursor-pointer hover:bg-primary-container'} text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all">
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">${p.inStock === false ? 'block' : 'add_shopping_cart'}</span>
                  <span>${p.inStock === false ? 'Sold Out' : 'Add to Bag'}</span>
                </button>
              </div>
            </div>
            ${hasVarieties ? `
            <!-- Hidden variety drawer for automated state compatibility without affecting card height -->
            <div id="variety-drawer-${esc(p.id)}" class="variety-drawer hidden" style="display:none;" aria-hidden="true">
              <div class="pt-2 pb-1 border-t border-[#e4e0d8] flex flex-col gap-2">
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span class="font-bold text-primary">Varieties:</span>
                  <span class="text-[11px] text-secondary font-semibold">${[currentColor?.label, currentShape?.label, currentSize?.label].filter(Boolean).join(' • ')}</span>
                </div>
                ${colors.length > 0 ? `
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-[11px] text-on-surface-variant font-medium">Colors:</span>
                  ${colors.map((c, cIdx) => `
                    <button type="button" aria-label="${esc(c.label)}" title="${esc(c.label)}" onclick="window.selectCardVariety('${esc(p.id)}', 'color', ${cIdx}, event)" class="variety-swatch w-6 h-6 rounded-full cursor-pointer relative ${cIdx === currentColorIdx ? 'active ring-2 ring-primary ring-offset-1 scale-110' : 'opacity-80 hover:opacity-100'}" style="background-color: ${esc(c.hex || '#cda851')}; border: 1.5px solid ${(c.hex || '').toLowerCase() === '#ffffff' ? '#ccc' : '#d4af37'};">
                      ${cIdx === currentColorIdx ? '<span class="absolute inset-0 flex items-center justify-center text-[9px] text-white font-bold drop-shadow">✓</span>' : ''}
                    </button>
                  `).join('')}
                </div>
                ` : ''}
                ${shapes.length > 0 ? `
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[11px] text-on-surface-variant font-medium">Shapes:</span>
                  ${shapes.map((s, sIdx) => `
                    <button type="button" onclick="window.selectCardVariety('${esc(p.id)}', 'shape', ${sIdx}, event)" class="variety-chip px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${sIdx === currentShapeIdx ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-[#e4e0d8]' }">
                      <span>${esc(s.label)}</span>
                    </button>
                  `).join('')}
                </div>
                ` : ''}
                ${sizes.length > 0 ? `
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[11px] text-on-surface-variant font-medium">Sizes:</span>
                  ${sizes.map((sz, szIdx) => `
                    <button type="button" onclick="window.selectCardVariety('${esc(p.id)}', 'size', ${szIdx}, event)" class="variety-chip px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${szIdx === currentSizeIdx ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-[#e4e0d8]' }">
                      <span>${esc(sz.label)}</span>
                      ${(sz.priceDelta || 0) > 0 ? `<span class="text-[9px] font-normal">(+${formatINR(sz.priceDelta)})</span>` : ''}
                    </button>
                  `).join('')}
                </div>
                ` : ''}
                <button type="button" onclick="window.addCustomVarietyToCart('${esc(p.id)}')" ${p.inStock === false ? 'disabled' : ''} class="w-full sm:w-auto self-start min-h-[38px] px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary/90 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer mt-1">
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">add_shopping_cart</span>
                  <span id="var-cta-text-${esc(p.id)}">Add Selected Variety • ${formatINR(activePrice)}</span>
                </button>
              </div>
            </div>
            ` : ''}
          </div>
        </article>
      `;
    }

    return `
      <article id="product-card-${esc(p.id)}" class="ram-card product-card-contain sotd-tilt sotd-reveal p-2 sm:p-2.5 flex flex-col justify-between relative group h-full" data-product-id="${esc(p.id)}" data-price="${activePrice}" data-ratio="${esc(p.ratio)}">
        <div class="flex flex-col flex-1">
          <!-- Section A: Primary Image Focus (~48-50% Card Height, Tactile & Dominant) -->
          <div class="catalog-card-media relative w-full aspect-square rounded-xl bg-surface-container-low overflow-hidden mb-1.5 cursor-pointer" onclick="window.navigateTo('product', '${esc(p.id)}')">
            <img src="${esc(optimizeProductImgUrl(p.image, 480))}" alt="${esc(p.name)}" width="400" height="400" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="${cardIndex < 4 ? 'eager' : 'lazy'}" fetchpriority="${cardIndex < 2 ? 'high' : (cardIndex < 4 ? 'auto' : 'low')}" decoding="async">
            <div class="absolute top-1.5 left-1.5 max-w-[calc(100%-2.25rem)] flex flex-col gap-0.5 pointer-events-none">
              <span class="px-1.5 py-0.5 rounded-md bg-primary/90 text-on-primary font-label-sm text-[8.5px] sm:text-[9px] font-semibold tracking-normal shadow-2xs leading-tight truncate block">${esc(p.badge)}</span>
              ${affinityTag}
            </div>
            <button type="button" aria-label="Save to Wishlist" data-wishlist-btn="${esc(p.id)}" onclick="event.stopPropagation(); window.handleWishlistToggle(event, '${esc(p.id)}')" class="absolute top-1.5 right-1.5 z-10 w-10 h-10 min-w-[40px] min-h-[40px] p-2 bg-transparent border-0 flex items-center justify-center ${isFav ? 'text-[#9e3322]' : 'text-white'} hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Save to Wishlist">
              <svg class="w-4 h-4 ${isFav ? 'fill-[#9e3322]' : 'fill-none'} filter drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] transition-colors" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
              </svg>
            </button>
          </div>

          <!-- Section B: Product Information (Compact, Well-Organized Hierarchy) -->
          <div class="flex items-center justify-between gap-1 mb-0.5">
            ${avgRating ? `
              <div class="flex items-center gap-1 min-w-0">
                <span class="material-symbols-outlined text-secondary text-[13px] shrink-0" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span>
                <span class="font-spec-numeral text-xs text-primary font-bold">${avgRating}</span>
                <span class="font-spec-numeral text-[10px] text-outline truncate">(${reviewsCount})</span>
              </div>
            ` : `<div class="min-w-0"></div>`}
            ${discountPct > 0 ? `<span class="font-spec-numeral text-[9px] font-bold px-1 py-0.5 rounded bg-[#ffe4de] text-[#9e3322] shrink-0 leading-none">${discountPct}% OFF</span>` : ''}
          </div>

          <h2 class="font-title-md text-[13.5px] sm:text-[14px] leading-snug text-primary font-semibold tracking-[-0.015em] line-clamp-2 cursor-pointer hover:text-secondary transition-colors break-words mt-0.5" onclick="window.navigateTo('product', '${esc(p.id)}')">
            ${esc(p.shortName || p.name)}
          </h2>

          <!-- Compact Attribute Specifications directly beneath title (category-relevant) -->
          <div class="flex items-center gap-1 text-[10px] text-on-surface-variant font-spec-numeral mt-0.5 truncate">
            ${getCategoryCardSpecs(p).map((lbl, idx) => `${idx > 0 ? '<span class="text-outline/40">•</span>' : ''}<span class="${idx === 0 ? 'font-medium text-primary' : ''}">${esc(lbl)}</span>`).join('')}
          </div>
        </div>

        <!-- Section C & D: Purchase Information & Primary Action (Compact, Tightly Grouped) -->
        <div class="pt-1.5 mt-1.5 border-t border-surface-container flex flex-col gap-1.5">
          <div class="flex items-center justify-between gap-1 flex-wrap">
            <div class="flex items-baseline gap-1.5 min-w-0 flex-wrap">
              <span id="card-price-${esc(p.id)}" class="font-spec-numeral text-sm min-[360px]:text-base sm:text-lg text-primary font-bold">${formatINR(activePrice)}</span>
              ${p.regularPrice > activePrice ? `<span class="font-spec-numeral text-[10px] min-[360px]:text-[11px] text-outline line-through">${formatINR(p.regularPrice + (currentSize?.priceDelta || 0))}</span>` : ''}
            </div>
            <button type="button" onclick="window.navigateTo('product', '${esc(p.id)}')" class="px-1.5 py-0.5 inline-flex items-center text-[11px] font-semibold text-secondary hover:underline cursor-pointer shrink-0">Details</button>
          </div>
          ${p.isCustomOrderPiece ? `
          <button type="button" onclick="window.buyNowCustomOrderPiece('${esc(p.id)}')" class="catalog-quick-add-btn w-full h-10 min-h-[40px] py-2 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary cursor-pointer font-label-md text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-2xs">
            <span class="material-symbols-outlined text-[16px] shrink-0 leading-none" aria-hidden="true">bolt</span>
            <span class="truncate leading-none">Buy Now</span>
          </button>
          ` : `
          <button type="button" onclick="window.handleQuickAdd(this, '${esc(p.id)}')" ${p.inStock === false ? 'disabled' : ''} class="vk-bag-add catalog-quick-add-btn w-full h-10 min-h-[40px] py-2 px-3 rounded-xl ${p.inStock === false ? 'bg-surface-container text-on-surface-variant cursor-not-allowed opacity-60' : 'bg-primary hover:bg-primary-container text-on-primary cursor-pointer'} font-label-md text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-2xs">
            <span class="material-symbols-outlined text-[16px] shrink-0 leading-none" aria-hidden="true">${p.inStock === false ? 'block' : 'add_shopping_cart'}</span>
            <span class="truncate leading-none">${p.inStock === false ? 'Sold Out' : 'Add to Bag'}</span>
          </button>
          `}
        </div>
        ${hasVarieties ? `
        <!-- Hidden variety drawer for automated state compatibility without affecting card height -->
        <div id="variety-drawer-${esc(p.id)}" class="variety-drawer hidden" style="display:none;" aria-hidden="true">
          <div class="pt-2 pb-1 flex flex-col gap-2 text-xs">
            ${colors.length > 0 ? `
            <div class="flex flex-col gap-1">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-primary">🎨 Colors:</span>
                <span id="var-color-label-${esc(p.id)}" class="font-semibold text-secondary truncate max-w-[130px]">${esc(currentColor ? currentColor.label : '')}</span>
              </div>
              <div class="flex items-center gap-1.5 flex-wrap">
                ${colors.map((c, cIdx) => `
                  <button type="button" aria-label="${esc(c.label)}" title="${esc(c.label)}" onclick="window.selectCardVariety('${esc(p.id)}', 'color', ${cIdx}, event)" class="variety-swatch w-6 h-6 rounded-full cursor-pointer relative ${cIdx === currentColorIdx ? 'active ring-2 ring-primary ring-offset-1 scale-110' : 'opacity-80 hover:opacity-100 hover:scale-105'}" style="background-color: ${esc(c.hex || '#cda851')}; border: 1.5px solid ${(c.hex || '').toLowerCase() === '#ffffff' ? '#ccc' : '#d4af37'};">
                    ${cIdx === currentColorIdx ? '<span class="absolute inset-0 flex items-center justify-center text-[9px] text-white font-bold drop-shadow">✓</span>' : ''}
                  </button>
                `).join('')}
              </div>
            </div>
            ` : ''}

            ${shapes.length > 0 ? `
            <div class="flex flex-col gap-1">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-primary">📐 Shapes:</span>
                <span id="var-shape-label-${esc(p.id)}" class="font-semibold text-secondary truncate max-w-[130px]">${esc(currentShape ? currentShape.label : '')}</span>
              </div>
              <div class="flex items-center gap-1 flex-wrap">
                ${shapes.map((s, sIdx) => `
                  <button type="button" onclick="window.selectCardVariety('${esc(p.id)}', 'shape', ${sIdx}, event)" class="variety-chip px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${sIdx === currentShapeIdx ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-[#e4e0d8] hover:bg-surface-container-low'}">
                    <span>${esc(s.label)}</span>
                  </button>
                `).join('')}
              </div>
            </div>
            ` : ''}

            ${sizes.length > 0 ? `
            <div class="flex flex-col gap-1">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-bold text-primary">📏 Sizes:</span>
                <span id="var-size-label-${esc(p.id)}" class="font-semibold text-secondary truncate max-w-[130px]">${esc(currentSize ? currentSize.label : '')}</span>
              </div>
              <div class="flex items-center gap-1 flex-wrap">
                ${sizes.map((sz, szIdx) => `
                  <button type="button" onclick="window.selectCardVariety('${esc(p.id)}', 'size', ${szIdx}, event)" class="variety-chip px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${szIdx === currentSizeIdx ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-[#e4e0d8] hover:bg-surface-container-low'}">
                    <span>${esc(sz.label)}</span>
                    ${(sz.priceDelta || 0) > 0 ? `<span class="text-[9px] ${szIdx === currentSizeIdx ? 'text-[#ffd79b]' : 'text-secondary'} font-normal">(+${formatINR(sz.priceDelta)})</span>` : ''}
                  </button>
                `).join('')}
              </div>
            </div>
            ` : ''}

            <button type="button" onclick="window.addCustomVarietyToCart('${esc(p.id)}')" ${p.inStock === false ? 'disabled' : ''} class="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/90 text-white text-[11px] font-bold flex items-center justify-center gap-1 shadow-2xs active:scale-[0.98] transition-all cursor-pointer mt-0.5">
              <span class="material-symbols-outlined text-sm" aria-hidden="true">add_shopping_cart</span>
              <span id="var-cta-text-${esc(p.id)}">Add Selected Variety • ${formatINR(activePrice)}</span>
            </button>
          </div>
        </div>
        ` : ''}
      </article>
    `;
  }

  // =========================================================================
  // 1. HOME / DISCOVER VIEW (Bespoke Luxury Resin Atelier Architecture)
  // =========================================================================
  function renderHomeLoadingOrErrorView(syncError = null) {
    if (syncError) {
      return `
        <div id="home-loading-shell" class="w-full max-w-7xl mx-auto px-4 sm:px-8 py-12">
          <div class="rounded-2xl bg-white border border-[#e4e0d8] p-6 text-center max-w-md mx-auto space-y-3 shadow-2xs">
            <p class="font-serif text-lg font-bold text-primary">Could not load catalogue</p>
            <p class="text-xs text-on-surface-variant">${esc(syncError)}</p>
            <button type="button" onclick="window.retryCatalogSync()" class="min-h-[42px] px-5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer">
              Retry
            </button>
          </div>
        </div>
      `;
    }
    return `
      <div id="home-loading-shell" class="flex flex-col w-full max-w-7xl mx-auto" aria-busy="true" aria-label="Loading storefront">
        <section class="w-full px-3.5 sm:px-8 py-3.5 sm:py-5 bg-white border-b border-[#e4e0d8]" aria-hidden="true">
          <div class="flex items-center justify-start lg:justify-between gap-3 sm:gap-6 overflow-x-hidden py-1">
            ${[1,2,3,4,5].map(i => `<div class="w-[84px] sm:w-[96px] ${i === 5 ? 'hidden sm:flex' : 'flex'} flex-col items-center gap-1.5 shrink-0"><div class="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#f0ece3] animate-pulse"></div><div class="h-2.5 w-14 rounded bg-[#ebe6dc] animate-pulse"></div><div class="h-2 w-10 rounded bg-[#f3efe7] animate-pulse"></div></div>`).join('')}
          </div>
        </section>
        <section class="w-full px-3.5 sm:px-8 py-2.5 sm:py-4 bg-[#faf8f5] border-b border-[#e4e0d8]" aria-hidden="true">
          <div class="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-[#e4e0d8] bg-[#f0ece3]">
            <div class="aspect-square sm:aspect-auto sm:min-h-[340px] lg:min-h-[390px] flex items-end sm:items-center p-4 sm:p-10 lg:p-12">
              <div class="w-full max-w-lg space-y-3">
                <div class="h-7 sm:h-9 w-4/5 rounded-xl bg-[#e4ded2] animate-pulse"></div>
                <div class="h-4 w-3/5 rounded-lg bg-[#e8e3d8] animate-pulse"></div>
                <div class="h-10 w-36 rounded-xl bg-[#dfd9cc] animate-pulse mt-2"></div>
              </div>
            </div>
          </div>
        </section>
        <section class="w-full px-3.5 sm:px-8 py-4 sm:py-5 bg-white border-b border-[#e4e0d8]" aria-hidden="true">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            ${[1,2,3,4].map(() => `<div class="h-14 rounded-xl bg-[#faf8f5] border border-[#e4e0d8] animate-pulse"></div>`).join('')}
          </div>
        </section>
        <section class="w-full px-3.5 sm:px-8 py-5" aria-hidden="true">
          <div class="h-6 w-44 rounded-lg bg-[#ebe6dc] animate-pulse mb-4"></div>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            ${[1,2,3,4].map(i => `<div class="${i > 2 ? 'hidden lg:flex' : 'flex'} rounded-2xl bg-[#faf8f5] border border-[#e4e0d8] p-2.5 sm:p-3.5 flex-col gap-2.5"><div class="w-full aspect-square rounded-xl bg-[#f0ece3] animate-pulse"></div><div class="h-3.5 w-4/5 rounded bg-[#ebe6dc] animate-pulse"></div><div class="h-3 w-2/5 rounded bg-[#f0ece3] animate-pulse"></div></div>`).join('')}
          </div>
        </section>
      </div>
    `;
  }

  function renderHomeView() {
    const products = Store.getProducts().filter(isCustomerVisibleProduct);
    const catalogSettled = typeof Store.hasCatalogSynced === 'function' ? Store.hasCatalogSynced() : true;
    const syncError = typeof Store.getCatalogSyncError === 'function' ? Store.getCatalogSyncError() : null;
    if (products.length === 0 && (!catalogSettled || syncError)) {
      return renderHomeLoadingOrErrorView(catalogSettled ? syncError : null);
    }
    const persona = AppState.feedPersona || 'all';

    let homeProducts = [...products];
    if (persona === 'masculine') {
      homeProducts.sort((a, b) => {
        const aScore = a.genderAffinity === 'masculine' ? 2 : (a.genderAffinity === 'unisex' ? 1 : 0);
        const bScore = b.genderAffinity === 'masculine' ? 2 : (b.genderAffinity === 'unisex' ? 1 : 0);
        return bScore - aScore || b.reviewsCount - a.reviewsCount;
      });
    } else if (persona === 'feminine') {
      homeProducts.sort((a, b) => {
        const aScore = a.genderAffinity === 'feminine' ? 2 : (a.genderAffinity === 'unisex' ? 1 : 0);
        const bScore = b.genderAffinity === 'feminine' ? 2 : (b.genderAffinity === 'unisex' ? 1 : 0);
        return bScore - aScore || b.reviewsCount - a.reviewsCount;
      });
    }
    const epoxyKits = products.filter(p => p.id.startsWith('vk-cat-res-') || p.category === 'casting' || p.category === 'deep_pour' || p.category === 'uv_resin');
    const nonEpoxyProducts = homeProducts.filter(p => !(p.id.startsWith('vk-cat-res-') || p.category === 'casting' || p.category === 'deep_pour' || p.category === 'uv_resin'));
    const featuredSupplies = nonEpoxyProducts.slice(0, 8);
    const pinInfo = Store.getPincodeInfo();
    const socialPosts = Store.getSocialPosts().slice(0, 3);
    const storeSettings = (typeof Store !== 'undefined' && typeof Store.getSettings === 'function' ? Store.getSettings() : null) || {};
    const showFloralTransformation = Boolean(storeSettings.enableFloralTransformationSection);

    // Dynamic Bestseller Tab Filter
    const activeBestsellerTab = AppState.homeBestsellerTab || 'all';
    let bestsellers = [...homeProducts];
    if (activeBestsellerTab === 'casting') {
      bestsellers = products.filter(p => p.id.startsWith('vk-cat-res-') || p.category === 'casting' || p.category === 'deep_pour' || p.category === 'uv_resin');
    } else if (activeBestsellerTab === 'molds') {
      bestsellers = products.filter(p => p.category === 'molds');
    } else if (activeBestsellerTab === 'keepsakes') {
      bestsellers = products.filter(p => p.id === 'vk-cat-acc-sili' || p.id === 'vk-cat-res-301' || p.id === 'vk-cat-acc-smfl' || p.id === 'vk-cat-mld-flw4');
    } else if (activeBestsellerTab === 'pigments') {
      bestsellers = products.filter(p => p.category === 'pigments');
    }
    const bestsellersToShow = bestsellers.slice(0, 8);

    // Top Category Curation Circles
    const categoryCircles = [
      { id: 'casting', label: 'Resin Kits', image: Store.IMAGES.resin201, badge: 'From ₹599', route: 'catalog', param: 'casting' },
      { id: 'keepsakes', label: 'Bridal Flowers', image: Store.IMAGES.smallFlowers, badge: 'Made to Order', route: 'custom-studio', param: null },
      { id: 'molds', label: 'Silicone Moulds', image: Store.IMAGES.agateMold, badge: '50+ Uses', route: 'catalog', param: 'molds' },
      { id: 'pigments', label: 'Colours & Foil', image: Store.IMAGES.foilFlakes, badge: 'Bright Shimmer', route: 'catalog', param: 'pigments' },
      { id: 'uv', label: 'UV Resin', image: Store.IMAGES.uvResin, badge: 'Quick Cure', route: 'catalog', param: 'uv_resin' },
      { id: 'care', label: 'Flower Drying Gel', image: Store.IMAGES.magicSilicaGel, badge: 'Reusable', route: 'catalog', param: 'accessories' },
      { id: 'decor', label: 'Display & Stands', image: Store.IMAGES.metalStand, badge: 'Ready Craft', route: 'catalog', param: 'accessories' },
      { id: 'gifting', label: 'Gift Sets', image: Store.IMAGES.mould6CavityAgate, badge: 'Gift Ready', route: 'catalog', param: 'gifting' }
    ];

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto">
        <!-- 1. Atelier Iconic Category Circles Strip (Spacious, Original Size, Zero Congestion) -->
        <section class="w-full px-3.5 sm:px-8 pt-2 pb-3 sm:pt-3 sm:pb-4 bg-white border-b border-[#e4e0d8]">
          <div class="atelier-curation-strip flex items-center justify-start lg:justify-between gap-3 sm:gap-6 overflow-x-auto py-1 scroll-smooth [mask-image:linear-gradient(to_right,black_88%,transparent_100%)] lg:[mask-image:none] pr-6 lg:pr-0">
            ${categoryCircles.map(c => `
              <button type="button" onclick="window.navigateTo('${c.route}', ${c.param ? `'${c.param}'` : 'null'})" class="atelier-curation-item w-[84px] sm:w-[96px] lg:w-auto flex flex-col items-center gap-1.5 sm:gap-2 group cursor-pointer shrink-0 text-center snap-start">
                <div class="atelier-curation-circle w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#e4e0d8] overflow-hidden p-0.5 bg-white shadow-2xs relative">
                  <img src="${esc(c.image)}" alt="${esc(c.label)}" class="w-full h-full object-cover rounded-full group-hover:scale-110 transition-transform duration-500">
                </div>
                <div class="flex flex-col items-center w-full px-0.5">
                  <span class="text-[10.5px] sm:text-xs font-bold text-primary group-hover:text-secondary transition-colors text-center leading-tight whitespace-normal break-words w-full">${c.label}</span>
                  <span class="text-[9.5px] sm:text-[10px] text-on-surface-variant/80 font-medium text-center leading-tight whitespace-nowrap mt-0.5">${c.badge}</span>
                </div>
              </button>
            `).join('')}
          </div>
        </section>

        <!-- 2. Atelier Single Strong Hero Banner (No Auto-Cycling, One Clear CTA) -->
        <section class="w-full px-3.5 sm:px-8 py-2.5 sm:py-4 bg-[#faf8f5] border-b border-[#e4e0d8]">
          <div id="atelier-hero-carousel-container" class="relative rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg border border-[#e4e0d8] bg-[#0d0d12]">
            <div class="aspect-square sm:aspect-auto sm:min-h-[340px] lg:min-h-[390px] flex items-end sm:items-center relative overflow-hidden">
              <div class="absolute inset-0 z-0">
                <img src="${esc(Store.IMAGES.resin201)}" alt="Vistāra Krafts Clear Epoxy Resin and Silicone Moulds" fetchpriority="high" decoding="async" class="w-full h-full object-cover object-center sm:object-right scale-105">
                <div class="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/85 via-50% to-transparent sm:bg-gradient-to-r sm:from-[#0a0a0f] sm:via-[#0a0a0f]/95 sm:via-60% sm:to-transparent z-0"></div>
              </div>
              <div class="relative z-10 px-4 sm:px-10 lg:px-12 py-6 max-w-2xl flex flex-col items-start gap-2 sm:gap-3 text-white">
                <h1 class="font-headline-lg text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-[1.18] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
                  Crystal-Clear Resin, Moulds &amp; Studio Supplies.
                </h1>
                <p class="text-xs sm:text-sm text-[#f5f3ef] font-medium max-w-lg leading-snug sm:leading-relaxed drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                  Small-batch epoxy systems, reusable silicone moulds, and craft pigments built for reliable results.
                </p>
                <div class="pt-1">
                  <button type="button" onclick="window.navigateTo('catalog', 'all')" class="btn-shimmer min-h-[42px] px-5 sm:px-6 rounded-xl bg-white text-primary font-bold text-xs uppercase tracking-wider shadow-md hover:bg-[#faf8f5] active:scale-95 transition-all cursor-pointer inline-flex items-center gap-1.5">
                    <span>Shop Catalogue</span>
                    <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_forward</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 4. Sleek 4-Pillar Trust Signals Bar (Plain English) -->
        <section class="w-full px-3.5 sm:px-8 py-4 sm:py-5 bg-white border-b border-[#e4e0d8]">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-primary">
            <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf8f5] border border-[#e4e0d8]">
              <span class="material-symbols-outlined text-secondary text-2xl" aria-hidden="true">diamond</span>
              <div>
                <p class="font-bold text-xs text-primary leading-tight">Glass-Clear &amp; Anti-Yellow</p>
                <p class="text-[11px] text-on-surface-variant leading-tight">UV protected for Indian weather</p>
              </div>
            </div>
            <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf8f5] border border-[#e4e0d8]">
              <span class="material-symbols-outlined text-[#266b4e] text-2xl" aria-hidden="true">local_shipping</span>
              <div>
                <p class="font-bold text-xs text-primary leading-tight">Insured Express Delivery</p>
                <p class="text-[11px] text-on-surface-variant leading-tight">All-India safe courier shipping</p>
              </div>
            </div>
            <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf8f5] border border-[#e4e0d8]">
              <span class="material-symbols-outlined text-[#9e3322] text-2xl" aria-hidden="true">local_florist</span>
              <div>
                <p class="font-bold text-xs text-primary leading-tight">24h Flower Pickup</p>
                <p class="text-[11px] text-on-surface-variant leading-tight">Safe pickup from your home</p>
              </div>
            </div>
            <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#faf8f5] border border-[#e4e0d8]">
              <span class="material-symbols-outlined text-primary text-2xl" aria-hidden="true">receipt_long</span>
              <div>
                <p class="font-bold text-xs text-primary leading-tight">Official Tax Invoice</p>
                <p class="text-[11px] text-on-surface-variant leading-tight">All prices inclusive of taxes</p>
              </div>
            </div>
          </div>
        </section>

        <!-- 5. Bestsellers & Trending Now Section -->
        <section class="px-4 sm:px-8 py-8 sm:py-10 bg-[#faf8f5] flex flex-col gap-6 border-b border-[#e4e0d8]" id="home-catalogue">
          <div class="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full bg-[#9e3322] text-white text-[10px] font-bold uppercase tracking-wider">Most Loved</span>
                <span class="text-xs text-secondary font-semibold">Handmade in our Guwahati studio • Fresh small batches</span>
              </div>
              <h2 class="font-headline-sm text-2xl sm:text-3xl text-primary font-bold tracking-tight mt-1">Bestsellers &amp; Popular Picks</h2>
            </div>

            <!-- Category Quick Filter Tabs -->
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 shrink-0">
              <button type="button" data-tab="all" onclick="window.filterHomeBestsellers('all')" class="atelier-tab-btn px-4 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${activeBestsellerTab === 'all' ? 'bg-primary text-white border-primary' : 'bg-white text-primary border border-[#e4e0d8]'}">
                All
              </button>
              <button type="button" data-tab="casting" onclick="window.filterHomeBestsellers('casting')" class="atelier-tab-btn px-4 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${activeBestsellerTab === 'casting' ? 'bg-primary text-white border-primary' : 'bg-white text-primary border border-[#e4e0d8]'}">
                Resin Kits
              </button>
              <button type="button" data-tab="molds" onclick="window.filterHomeBestsellers('molds')" class="atelier-tab-btn px-4 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${activeBestsellerTab === 'molds' ? 'bg-primary text-white border-primary' : 'bg-white text-primary border border-[#e4e0d8]'}">
                Silicone Moulds
              </button>
              <button type="button" data-tab="keepsakes" onclick="window.filterHomeBestsellers('keepsakes')" class="atelier-tab-btn px-4 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${activeBestsellerTab === 'keepsakes' ? 'bg-primary text-white border-primary' : 'bg-white text-primary border border-[#e4e0d8]'}">
                Flower Keepsakes
              </button>
              <button type="button" data-tab="pigments" onclick="window.filterHomeBestsellers('pigments')" class="atelier-tab-btn px-4 py-1.5 rounded-full text-xs font-bold transition-all shrink-0 cursor-pointer ${activeBestsellerTab === 'pigments' ? 'bg-primary text-white border-primary' : 'bg-white text-primary border border-[#e4e0d8]'}">
                Colours &amp; Foil
              </button>
            </div>
          </div>

          <!-- Gift Preference Sub-Bar -->
          <div class="px-4 py-2.5 rounded-xl bg-white border border-[#e4e0d8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div class="space-y-0.5">
              <span class="text-xs font-bold text-primary block">Looking for a Gift?</span>
              <span class="text-[11px] text-on-surface-variant block">Pick gift ideas for him, for her, or ready gift sets.</span>
            </div>
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 shrink-0">
              <button type="button" onclick="window.setFeedPersona('masculine')" class="min-h-[34px] px-3.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${persona === 'masculine' ? 'bg-primary text-white shadow-xs' : 'bg-[#faf8f5] text-primary border border-[#e4e0d8] hover:border-secondary'}">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">man</span>
                <span>Gifts for Him</span>
              </button>
              <button type="button" onclick="window.setFeedPersona('feminine')" class="min-h-[34px] px-3.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${persona === 'feminine' ? 'bg-primary text-white shadow-xs' : 'bg-[#faf8f5] text-primary border border-[#e4e0d8] hover:border-secondary'}">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">woman</span>
                <span>Gifts for Her</span>
              </button>
              <button type="button" onclick="window.navigateTo('catalog', 'all'); window.setCatalogSort('gifting');" class="min-h-[34px] px-3.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer bg-[#faf8f5] text-primary border border-[#e4e0d8] hover:border-secondary">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">featured_seasonal_and_gifts</span>
                <span>Gift Sets</span>
              </button>
            </div>
          </div>

          <!-- Bestseller Product Grid -->
          <div id="home-bestsellers-grid" class="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 items-stretch">
            ${bestsellersToShow.map((p, idx) => renderProductCard(p, false, idx)).join('')}
          </div>

          <div class="flex justify-center pt-2">
            <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[46px] px-8 rounded-xl bg-primary text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 shadow-xs hover:bg-primary-container active:scale-95 transition-all cursor-pointer">
              <span>View Full Catalogue</span>
              <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        </section>

        <!-- 6. Categories in Spotlight (4-Banner Studio Grid) -->
        <section class="px-4 sm:px-8 py-8 sm:py-10 bg-white border-b border-[#e4e0d8] flex flex-col gap-6">
          <div class="flex items-end justify-between">
            <div>
              <span class="text-xs font-bold text-secondary uppercase tracking-widest block">Browse Categories</span>
              <h2 class="font-headline-sm text-2xl sm:text-3xl text-primary font-bold tracking-tight mt-0.5">Shop by Category</h2>
            </div>
            <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[44px] px-2 text-xs font-semibold text-secondary inline-flex items-center gap-0.5 hover:underline cursor-pointer">
              <span>See All</span>
              <span class="material-symbols-outlined text-sm" aria-hidden="true">chevron_right</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <!-- Banner 1: Clear Epoxy Resin -->
            <div class="atelier-spotlight-tile group relative h-64 rounded-2xl overflow-hidden cursor-pointer shadow-sm border border-[#e4e0d8]" onclick="window.navigateTo('catalog', 'casting')">
              <img src="${esc(Store.IMAGES.resin201)}" alt="Clear Epoxy Resin Kits" class="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700">
              <div class="absolute inset-0 bg-gradient-to-t from-[#0d0d12] via-[#0d0d12]/50 to-transparent flex flex-col justify-end p-5 text-white">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#ffd79b]">From ₹599</span>
                <h3 class="font-title-md text-lg font-bold text-white mt-0.5">Clear Epoxy Resin</h3>
                <p class="text-xs text-white/80 mt-0.5">3:1 Thick Pour &amp; 2:1 Gloss Coat</p>
                <span class="inline-flex items-center gap-1 text-xs font-semibold text-[#ffd79b] mt-3 group-hover:translate-x-1 transition-transform">
                  <span>Shop Resin</span>
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
                </span>
              </div>
            </div>

            <!-- Banner 2: Silicone Art Moulds -->
            <div class="atelier-spotlight-tile group relative h-64 rounded-2xl overflow-hidden cursor-pointer shadow-sm border border-[#e4e0d8]" onclick="window.navigateTo('catalog', 'molds')">
              <img src="${esc(Store.IMAGES.agateMold)}" alt="Silicone Moulds" class="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700">
              <div class="absolute inset-0 bg-gradient-to-t from-[#0d0d12] via-[#0d0d12]/50 to-transparent flex flex-col justify-end p-5 text-white">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#ffd79b]">From ₹249</span>
                <h3 class="font-title-md text-lg font-bold text-white mt-0.5">Silicone Moulds</h3>
                <p class="text-xs text-white/80 mt-0.5">Shapes for coasters, trays &amp; art</p>
                <span class="inline-flex items-center gap-1 text-xs font-semibold text-[#ffd79b] mt-3 group-hover:translate-x-1 transition-transform">
                  <span>Shop Moulds</span>
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
                </span>
              </div>
            </div>

            <!-- Banner 3: Wedding Keepsake Preservation -->
            <div class="atelier-spotlight-tile group relative h-64 rounded-2xl overflow-hidden cursor-pointer shadow-sm border border-[#e4e0d8]" onclick="window.navigateTo('custom-studio')">
              <img src="${esc(Store.IMAGES.floralCube)}" alt="Wedding Keepsakes" class="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700">
              <div class="absolute inset-0 bg-gradient-to-t from-[#0d0d12] via-[#0d0d12]/50 to-transparent flex flex-col justify-end p-5 text-white">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#ffd79b]">Made to Order</span>
                <h3 class="font-title-md text-lg font-bold text-white mt-0.5">Wedding Flower Keepsakes</h3>
                <p class="text-xs text-white/80 mt-0.5">50mm clear resin blocks &amp; clocks</p>
                <span class="inline-flex items-center gap-1 text-xs font-semibold text-[#ffd79b] mt-3 group-hover:translate-x-1 transition-transform">
                  <span>Book Your Slot</span>
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
                </span>
              </div>
            </div>

            <!-- Banner 4: Colours, Foils & Glitter -->
            <div class="atelier-spotlight-tile group relative h-64 rounded-2xl overflow-hidden cursor-pointer shadow-sm border border-[#e4e0d8]" onclick="window.navigateTo('catalog', 'pigments')">
              <img src="${esc(Store.IMAGES.foilFlakes)}" alt="Colours and Foil" class="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700">
              <div class="absolute inset-0 bg-gradient-to-t from-[#0d0d12] via-[#0d0d12]/50 to-transparent flex flex-col justify-end p-5 text-white">
                <span class="text-[10px] font-bold uppercase tracking-wider text-[#ffd79b]">From ₹149</span>
                <h3 class="font-title-md text-lg font-bold text-white mt-0.5">Colours &amp; Gold Foil</h3>
                <p class="text-xs text-white/80 mt-0.5">Shimmery powders, inks &amp; foil flakes</p>
                <span class="inline-flex items-center gap-1 text-xs font-semibold text-[#ffd79b] mt-3 group-hover:translate-x-1 transition-transform">
                  <span>Shop Colours</span>
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        <!-- 7. Section: Clear Epoxy Resin Kits (Maintains #home-epoxy-kits & #home-epoxy-kits-grid) -->
        <section class="px-4 sm:px-8 py-8 sm:py-10 bg-[#faf8f5] flex flex-col gap-6 border-b border-[#e4e0d8]" id="home-epoxy-kits">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span class="text-xs font-bold text-secondary uppercase tracking-widest block">Easy to Mix at Home</span>
              <h2 class="font-headline-sm text-2xl sm:text-3xl text-primary font-bold tracking-tight mt-0.5">Clear Epoxy Resin Kits</h2>
            </div>
            <button type="button" onclick="window.navigateTo('catalog', 'casting')" class="min-h-[44px] px-5 py-2 rounded-xl bg-primary text-on-primary font-label-sm text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs">
              <span>See All Resin Kits</span>
              <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
            </button>
          </div>

          <!-- Epoxy Kits Cards Grid (Only Epoxy Kits) -->
          <div id="home-epoxy-kits-grid" class="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-stretch">
            ${epoxyKits.map((p, idx) => renderProductCard(p, false, 4 + idx)).join('')}
          </div>
        </section>

        <!-- 8. Wedding Varmala & Flower Preservation (Simple 3-Step Guide) -->
        <section class="px-4 sm:px-8 py-8 sm:py-10 bg-white border-b border-[#e4e0d8] flex flex-col gap-6">
          <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span class="text-xs font-bold text-secondary uppercase tracking-widest block">Made to Order</span>
              <h2 class="font-headline-sm text-2xl sm:text-3xl text-primary font-bold tracking-tight mt-0.5">How Wedding Flower Preservation Works</h2>
            </div>
            <button type="button" onclick="window.navigateTo('custom-studio')" class="self-start sm:self-auto min-h-[44px] px-5 py-2 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs">
              <span class="material-symbols-outlined text-sm text-[#ffd79b]" aria-hidden="true">event_available</span>
              <span>Book Your Flower Slot</span>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="p-5 rounded-2xl bg-[#faf8f5] border border-[#e4e0d8] flex items-start gap-4">
              <div class="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-base shrink-0">
                01
              </div>
              <div>
                <h3 class="font-title-md text-sm font-bold text-primary">24h Home Pickup</h3>
                <p class="text-xs text-on-surface-variant leading-relaxed mt-1">Book online. Our courier picks up your fresh wedding varmala or flowers directly from your home.</p>
              </div>
            </div>

            <div class="p-5 rounded-2xl bg-[#faf8f5] border border-[#e4e0d8] flex items-start gap-4">
              <div class="w-12 h-12 rounded-xl bg-secondary text-white flex items-center justify-center font-bold text-base shrink-0">
                02
              </div>
              <div>
                <h3 class="font-title-md text-sm font-bold text-primary">Safe Flower Drying (14 Days)</h3>
                <p class="text-xs text-on-surface-variant leading-relaxed mt-1">We dry your petals gently in drying gel to keep their real colour. You check a photo layout before we pour resin.</p>
              </div>
            </div>

            <div class="p-5 rounded-2xl bg-[#faf8f5] border border-[#e4e0d8] flex items-start gap-4">
              <div class="w-12 h-12 rounded-xl bg-[#9e3322] text-white flex items-center justify-center font-bold text-base shrink-0">
                03
              </div>
              <div>
                <h3 class="font-title-md text-sm font-bold text-primary">Clear Resin Pour &amp; Shine</h3>
                <p class="text-xs text-on-surface-variant leading-relaxed mt-1">We pour bubble-free resin in layers, polish the edges to a mirror shine, and deliver safely to your door.</p>
              </div>
            </div>
          </div>

          ${showFloralTransformation ? `
          <!-- Interactive Before & After: 21-Day Flower Preservation Slider -->
          <div class="p-5 sm:p-6 bg-[#faf8f5] rounded-2xl border border-[#e4e0d8] mt-2 flex flex-col gap-4" id="home-floral-transformation-section">
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#e4e0d8] pb-3">
              <div>
                <h3 class="font-headline-sm text-lg font-bold text-primary">21-Day Flower Transformation</h3>
                <p class="text-xs text-on-surface-variant mt-0.5">Slide left or right to compare fresh wedding flowers with the finished clear resin block:</p>
              </div>
              <span class="px-2.5 py-1 rounded-full bg-secondary-container/50 text-on-secondary-container font-spec-numeral text-xs font-bold shrink-0">
                Split: <span class="sotd-slider-pct">50%</span>
              </span>
            </div>

            <div class="sotd-dehydration-slider relative w-full aspect-[4/3] sm:aspect-[16/7] rounded-2xl overflow-hidden border border-[#b08d57]/40 shadow-md select-none" data-split="50">
              <div class="absolute inset-0 w-full h-full bg-primary">
                <img src="${esc(Store.IMAGES.floralCube)}" alt="After: Preserved 50mm Clear Resin Block" class="w-full h-full object-cover">
                <div class="absolute top-3 right-3 px-3 py-1 rounded-full bg-primary/90 backdrop-blur-md text-[#ffd79b] text-[11px] font-bold uppercase tracking-wider shadow-sm border border-white/15">
                  Day 21: Clear 50mm Resin Block
                </div>
              </div>
              <div class="sotd-before-layer absolute inset-0 w-1/2 h-full bg-surface-container overflow-hidden border-r-2 border-white shadow-2xl">
                <img src="${esc(Store.IMAGES.bridalVarmalaFresh)}" alt="Before: Fresh Wedding Varmala and Roses" class="w-full h-full object-cover">
                <div class="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md text-white text-[11px] font-bold uppercase tracking-wider shadow-sm border border-white/15">
                  Day 01: Fresh Wedding Garland
                </div>
              </div>
              <input type="range" min="0" max="100" value="50" aria-label="Slide to compare fresh garland with finished resin keepsake" oninput="window.updateSotdSlider(this)" class="sotd-slider-range absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20">
              <div class="sotd-slider-divider absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-1 bg-white shadow-lg pointer-events-none z-10 flex items-center justify-center">
                <div class="w-8 h-8 rounded-full bg-white text-primary shadow-xl border-2 border-[#b08d57] flex items-center justify-center font-bold text-xs pointer-events-none">
                  ↔
                </div>
              </div>
            </div>
          </div>
          ` : ''}
        </section>

        <!-- 9. Craft Helpers: Resin Calculator & PIN Delivery Checker -->
        <section class="px-4 sm:px-8 py-8 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-[#faf8f5] border-b border-[#e4e0d8]">
          <!-- Resin Quantity Calculator Card (6 cols) -->
          <div class="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-white border border-[#e4e0d8] flex flex-col justify-between gap-4 shadow-2xs">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 class="font-headline-sm text-lg text-primary font-bold">Resin Quantity Calculator</h3>
                <p class="text-xs text-on-surface-variant mt-0.5">Find out how many grams of Resin (Part A) + Hardener (Part B) you need for your mould:</p>
              </div>
              <span class="material-symbols-outlined text-secondary text-2xl" aria-hidden="true">calculate</span>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#faf8f5] p-3 rounded-xl border border-[#e4e0d8]">
              <div>
                <label class="font-label-sm text-[11px] text-on-surface-variant block mb-1" for="home-calc-len">Length (cm)</label>
                <input id="home-calc-len" type="number" min="1" max="500" value="${AppState.calcLength}" class="w-full min-w-0 h-10 px-2.5 bg-white rounded-lg border border-[#e4e0d8] font-spec-numeral text-xs text-primary">
              </div>
              <div>
                <label class="font-label-sm text-[11px] text-on-surface-variant block mb-1" for="home-calc-wid">Width (cm)</label>
                <input id="home-calc-wid" type="number" min="1" max="500" value="${AppState.calcWidth}" class="w-full min-w-0 h-10 px-2.5 bg-white rounded-lg border border-[#e4e0d8] font-spec-numeral text-xs text-primary">
              </div>
              <div>
                <label class="font-label-sm text-[11px] text-on-surface-variant block mb-1" for="home-calc-dep">Depth (cm)</label>
                <input id="home-calc-dep" type="number" min="0.1" max="10" step="0.5" value="${AppState.calcDepth}" class="w-full min-w-0 h-10 px-2.5 bg-white rounded-lg border border-[#e4e0d8] font-spec-numeral text-xs text-primary">
              </div>
              <div>
                <label class="font-label-sm text-[11px] text-on-surface-variant block mb-1" for="home-calc-sys">Resin Type</label>
                <select id="home-calc-sys" class="w-full min-w-0 h-10 px-2 bg-white rounded-lg border border-[#e4e0d8] font-label-sm text-xs text-primary">
                  <option value="3:1" ${AppState.calcSystem === '3:1' ? 'selected' : ''}>3:1 Thick Pour</option>
                  <option value="2:1" ${AppState.calcSystem === '2:1' ? 'selected' : ''}>2:1 Gloss Coat</option>
                  <option value="1:1" ${AppState.calcSystem === '1:1' ? 'selected' : ''}>1:1 Doming</option>
                </select>
              </div>
            </div>

            <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-xl bg-[#faf8f5] border border-[#e4e0d8]">
              <div class="min-w-0 flex-1">
                <span class="text-[11px] text-on-surface-variant block">Total Mix Needed:</span>
                <span id="home-calc-output" class="font-spec-numeral text-xs sm:text-sm font-bold text-primary block truncate">
                  ~660g total (Part A: 495g + Part B: 165g)
                </span>
              </div>
              <button type="button" onclick="window.runHomeCalculator()" class="w-full sm:w-auto min-h-[40px] px-4 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-semibold shrink-0 cursor-pointer shadow-2xs">
                Calculate Grams
              </button>
            </div>
          </div>

          <!-- Pincode Delivery & Transit Checker Card (6 cols) -->
          <div class="lg:col-span-6 p-5 sm:p-6 rounded-2xl bg-white border border-[#e4e0d8] flex flex-col justify-between gap-4 shadow-2xs">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h3 class="font-headline-sm text-lg text-primary font-bold">Check Delivery &amp; Pickup Time</h3>
                <p id="home-delivery-explainer" class="text-xs text-on-surface-variant mt-0.5">See ${esc(Store.getSettings()?.defaultCourier || 'DTDC Express')} delivery days and 24h flower pickup in your area:</p>
              </div>
              <span class="material-symbols-outlined text-[#266b4e] text-2xl" aria-hidden="true">local_shipping</span>
            </div>

            <form novalidate class="flex gap-2" onsubmit="event.preventDefault(); window.submitHomePincode();">
              <label for="home-pincode-input" class="sr-only">Enter 6-digit PIN code</label>
              <input id="home-pincode-input" type="text" maxlength="6" aria-label="Enter 6-digit PIN code" value="${esc(pinInfo.pin)}" placeholder="Enter 6-digit PIN (e.g. 781001)" style="height: 40px; min-height: 40px;" class="min-w-0 flex-1 h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 font-spec-numeral text-[13.5px] text-primary focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none transition box-border leading-normal">
              <button type="submit" style="height: 40px; min-height: 40px;" class="h-10 min-h-[40px] px-4 rounded-[10px] bg-primary hover:bg-primary-container text-on-primary font-label-md text-xs font-semibold shrink-0 active:scale-95 transition-transform cursor-pointer shadow-2xs">
                Check PIN
              </button>
            </form>

            <div id="home-pincode-result" class="p-3 rounded-xl bg-[#faf8f5] border border-[#e4e0d8] flex items-center gap-2 text-xs">
              <span class="material-symbols-outlined text-base text-[#266b4e] shrink-0" aria-hidden="true">check_circle</span>
              <span id="home-pincode-msg" class="text-primary truncate">
                <strong>PIN ${esc(pinInfo.pin)} (${esc(pinInfo.city)})</strong> — Delivery in <strong>${esc(pinInfo.days)}</strong> via ${esc(pinInfo.courier)}
              </span>
            </div>
          </div>
        </section>

        <!-- 11. Frequently Asked Questions (Maintains #home-faqs ID) -->
        <section id="home-faqs" class="px-4 sm:px-8 py-8 sm:py-10 bg-white flex flex-col gap-5">
          <div>
            <span class="text-xs font-bold text-secondary uppercase tracking-widest block">Need Help?</span>
            <h2 class="font-headline-sm text-2xl sm:text-3xl text-primary font-bold tracking-tight mt-0.5">Common Questions</h2>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            ${[
              {
                q: 'Do I need to dry my wedding varmala before sending it to you?',
                a: 'No. Send your wedding flowers fresh within 1 to 3 days of your ceremony. Wrap cut stems in lightly damp tissue, place them in an airy box, and book our 24h home pickup.'
              },
              {
                q: 'How long does it take to preserve wedding flowers in resin?',
                a: 'A 50mm flower block takes 14 to 21 days. Drying the petals takes 10 to 14 days. Then we send you a photo of the layout to approve, pour clear resin in 4 slow layers, and polish it smooth.'
              },
              {
                q: 'Will my flowers change colour inside resin?',
                a: 'Special flower drying crystals keep up to 95% of your natural flower colour. Dark red roses become deep wine red, and white petals turn a soft cream colour. You see and approve the dried flower layout first.'
              },
              {
                q: 'Does Vistāra Krafts resin turn yellow in Indian heat?',
                a: 'No. Vistāra Krafts resin has strong UV blockers built in for Indian sunlight and summer heat, so your keepsakes and art stay glass-clear for years.'
              }
            ].map(faq => `
              <details class="p-4 rounded-xl bg-[#faf8f5] group border border-[#e4e0d8] shadow-2xs">
                <summary class="min-h-[40px] flex items-center justify-between gap-3 cursor-pointer list-none font-title-md text-xs sm:text-sm font-bold text-primary">
                  <span>${faq.q}</span>
                  <span class="material-symbols-outlined text-secondary shrink-0 transition-transform group-open:rotate-180" aria-hidden="true">expand_more</span>
                </summary>
                <p class="text-xs text-on-surface-variant leading-relaxed pt-2 mt-2 border-t border-[#e4e0d8]">${faq.a}</p>
              </details>
            `).join('')}
          </div>
        </section>
      </div>
    `;
  }

  function renderPersonaRecommendation() {
    const goal = AppState.quizAnswers.goal;
    if (goal === 'preserve') {
      const recProd = Store.getProductById('vk-cat-acc-sili');
      const recPriceLabel = recProd ? formatINR(recProd.price) : '₹400';
      return `
        <div class="flex items-center gap-3">
          <img src="${esc(Store.IMAGES.magicSilicaGel || Store.IMAGES.floralCube)}" alt="Silica Gel Crystals" class="w-12 h-12 rounded-lg object-cover shrink-0">
          <div>
            <span class="text-[10px] uppercase tracking-wider text-[#ffd79b] font-bold">98% Match for Bridal Keepsake Preparation</span>
            <p class="text-xs sm:text-sm font-bold text-white">Magic Flower Drying Silica Gel Crystals (1000g) (${recPriceLabel})</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button type="button" onclick="window.navigateTo('product', 'vk-cat-acc-sili')" class="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-lg bg-[#9e3322] text-white text-xs font-bold cursor-pointer">View Details</button>
        </div>
      `;
    }
    if (goal === 'decor') {
      return `
        <div class="flex items-center gap-3">
          <img src="${esc(Store.IMAGES.agateMold || Store.IMAGES.oceanWave)}" alt="Agate Mold" class="w-12 h-12 rounded-lg object-cover shrink-0">
          <div>
            <span class="text-[10px] uppercase tracking-wider text-[#ffd79b] font-bold">Top Handcrafted Mold for Coasters</span>
            <p class="text-xs sm:text-sm font-bold text-white">Fluted Edge Agate Geode Coaster Silicone Mold (₹249)</p>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button type="button" onclick="window.navigateTo('product', 'vk-cat-mld-agat')" class="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-lg bg-secondary text-white text-xs font-bold cursor-pointer">View Mold</button>
        </div>
      `;
    }
    return `
      <div class="flex items-center gap-3">
        <img src="${esc(Store.IMAGES.resin301 || Store.IMAGES.ultraclearMain)}" alt="Deep Pour 3:1" class="w-12 h-12 rounded-lg object-cover shrink-0">
        <div>
          <span class="text-[10px] uppercase tracking-wider text-[#ffd79b] font-bold">#1 Bestseller Formulation</span>
          <p class="text-xs sm:text-sm font-bold text-white">3:1 Deep Pour &amp; Casting Epoxy Resin System (₹649)</p>
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0 w-full sm:w-auto">
        <button type="button" onclick="window.navigateTo('product', 'vk-cat-res-301')" class="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-lg bg-secondary text-white text-xs font-bold cursor-pointer">View Specs</button>
      </div>
    `;
  }

  // =========================================================================
  // 2. CATALOG & TECHNICAL FILTERS VIEW
  // =========================================================================
  const CATALOG_CATEGORY_META = [
    { id: 'all', label: 'All' },
    { id: 'casting', label: 'Casting (2:1 / UV)' },
    { id: 'deep_pour', label: 'Deep Pour 3:1' },
    { id: 'molds', label: 'Silicone Moulds' },
    { id: 'pigments', label: 'Pigments & Foil' },
    { id: 'accessories', label: 'Accessories' },
    { id: 'keepsakes', label: 'Flower Keepsakes' }
  ];

  function normalizeCatalogCategory(cat) {
    const raw = String(cat || 'all').toLowerCase().trim();
    if (!raw || raw === 'all') return 'all';
    if (raw === 'moulds' || raw === 'mold' || raw === 'mould') return 'molds';
    if (raw === 'colors' || raw === 'colours' || raw === 'pigment' || raw === 'inks') return 'pigments';
    if (raw === 'epoxy' || raw === 'resin_201') return 'casting';
    if (raw === 'decor' || raw === 'materials' || raw === 'supplies' || raw === 'raw_materials') return 'accessories';
    if (raw === 'preservation' || raw === 'floral') return 'keepsakes';
    if (raw === 'uv' || raw === 'jewelry') return 'uv_resin';
    return raw;
  }

  function matchesCatalogCategory(p, category) {
    if (!p) return false;
    const activeCat = normalizeCatalogCategory(category);
    if (!activeCat || activeCat === 'all') return true;

    const prodId = String(p.id || '').toLowerCase();
    const prodCat = String(p.category || '').toLowerCase().trim();
    const prodSub = String(p.subCategory || p.subcategory || '').toLowerCase().trim();
    const prodRatio = String(p.ratio || '').toLowerCase().trim();
    const related = Array.isArray(p.relatedCategories) ? p.relatedCategories.map(c => String(c).toLowerCase().trim()) : [];

    if (activeCat === 'casting') {
      // Handle 2:1 / UV casting resins (including products whose ratio is 2:1 or UV)
      if (prodId === 'vk-cat-res-201' || prodId === 'vk-cat-res-uvcs' || prodRatio === '2:1' || prodSub.includes('uv') || prodSub.includes('coating')) return true;
      if (prodId === 'vk-cat-res-301' || prodRatio === '3:1' || prodSub.includes('deep pour')) return false;
      return prodCat === 'casting' || prodSub === 'casting' || related.includes('casting');
    }

    if (activeCat === 'deep_pour') {
      if (prodId === 'vk-cat-res-301' || prodRatio === '3:1' || prodSub.includes('deep pour')) return true;
      if (prodId === 'vk-cat-res-201' || prodRatio === '2:1') return false;
      return prodCat === 'deep_pour' || prodSub === 'deep_pour' || related.includes('deep_pour');
    }

    if (activeCat === 'resin') {
      return prodCat === 'casting' || prodCat === 'deep_pour' || prodCat === 'resin' || prodId.startsWith('vk-cat-res-');
    }

    if (activeCat === 'keepsakes') {
      return prodId === 'vk-cat-acc-sili' || prodId === 'vk-cat-res-301' || prodId === 'vk-cat-acc-smfl' || prodId === 'vk-cat-mld-flw4' || prodId === 'vk-cat-acc-bubb' || prodCat === 'keepsakes' || related.includes('keepsakes');
    }

    if (activeCat === 'uv_resin') {
      return prodId === 'vk-cat-res-uvcs' || prodSub.includes('uv') || prodId === 'vk-cat-mld-bkm6';
    }

    return prodCat === activeCat || prodSub === activeCat || related.includes(activeCat);
  }

  function getFilteredCatalogProducts() {
    const baseProducts = Store.getProducts().filter(isCustomerVisibleProduct);
    const customOrders = typeof Store.getCustomOrderProducts === 'function' ? Store.getCustomOrderProducts() : [];
    const seenIds = new Set(baseProducts.map((p) => p.id));
    let list = [...baseProducts, ...customOrders.filter((p) => !seenIds.has(p.id))];

    if (AppState.catalogCategory && AppState.catalogCategory !== 'all') {
      list = list.filter(p => matchesCatalogCategory(p, AppState.catalogCategory));
    }

    if (AppState.catalogRatioFilter && AppState.catalogRatioFilter !== 'all') {
      list = list.filter(p => p.ratio === AppState.catalogRatioFilter);
    }

    if (AppState.catalogMaxPrice) {
      list = list.filter(p => p.price <= AppState.catalogMaxPrice);
    }

    if (AppState.catalogSearch.trim()) {
      const q = AppState.catalogSearch.trim().toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.badge.toLowerCase().includes(q) ||
        p.ratio.toLowerCase().includes(q)
      );
    }

    const persona = AppState.feedPersona || 'all';
    const sort = AppState.catalogSort;

    if (sort === 'price_asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sort === 'price_desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (sort === 'rating') {
      list.sort((a, b) => b.rating - a.rating || b.reviewsCount - a.reviewsCount);
    } else if (sort === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'newest') {
      list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || b.reviewsCount - a.reviewsCount);
    } else if (sort === 'viscosity') {
      const order = { low: 1, medium: 2, high: 3 };
      list.sort((a, b) => (order[a.viscosity] || 2) - (order[b.viscosity] || 2));
    } else if (sort === 'gifts_him' || (sort === 'popular' && persona === 'masculine')) {
      const getHimScore = (p) => (p.genderAffinity === 'masculine' ? 20 : (p.genderAffinity === 'unisex' ? 10 : 0));
      list.sort((a, b) => getHimScore(b) - getHimScore(a) || b.reviewsCount - a.reviewsCount);
    } else if (sort === 'gifts_her' || (sort === 'popular' && persona === 'feminine')) {
      const getHerScore = (p) => (p.genderAffinity === 'feminine' ? 20 : (p.genderAffinity === 'unisex' ? 10 : 0));
      list.sort((a, b) => getHerScore(b) - getHerScore(a) || b.reviewsCount - a.reviewsCount);
    } else if (sort === 'gifting') {
      const getGiftScore = (p) => ((p.giftingTags && p.giftingTags.length) ? 20 : (p.isCustomizable ? 10 : 0));
      list.sort((a, b) => getGiftScore(b) - getGiftScore(a) || b.reviewsCount - a.reviewsCount);
    } else {
      list.sort((a, b) => b.reviewsCount - a.reviewsCount);
    }

    return list;
  }

  function renderCatalogActiveFilterTags() {
    const activeFilterCount = (AppState.catalogCategory !== 'all' ? 1 : 0) +
      (AppState.catalogRatioFilter !== 'all' ? 1 : 0) +
      (AppState.catalogMaxPrice < 12000 ? 1 : 0) +
      (Boolean(AppState.catalogSearch) ? 1 : 0);
    if (activeFilterCount === 0) return '';
    return `
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        ${AppState.catalogCategory !== 'all' ? `
          <button type="button" onclick="window.setCatalogCategory('all')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
            <span>Category: ${esc(AppState.catalogCategory)}</span>
            <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
          </button>
        ` : ''}
        ${AppState.catalogRatioFilter !== 'all' ? `
          <button type="button" onclick="window.setCatalogRatio('all')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
            <span>Ratio: ${esc(AppState.catalogRatioFilter)}</span>
            <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
          </button>
        ` : ''}
        ${AppState.catalogMaxPrice < 12000 ? `
          <button type="button" onclick="window.setCatalogMaxPrice(12000)" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
            <span>Max: ${formatINR(AppState.catalogMaxPrice)}</span>
            <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
          </button>
        ` : ''}
        ${AppState.catalogSearch ? `
          <button type="button" onclick="window.setCatalogSearch('')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
            <span>"${esc(AppState.catalogSearch)}"</span>
            <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
          </button>
        ` : ''}
        <button type="button" onclick="window.resetCatalogFilters()" class="text-[11px] text-[#9e3322] font-semibold underline shrink-0 px-1 cursor-pointer">Reset All</button>
      </div>
    `;
  }

  function renderCatalogProductsContent(filtered) {
    const visible = filtered;
    const allProducts = Store.getProducts();
    if (allProducts.length === 0) {
      const catalogSettled = typeof Store.hasCatalogSynced === 'function' ? Store.hasCatalogSynced() : true;
      if (!catalogSettled) {
        return `
          <div class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4" aria-label="Loading products">
            ${[1, 2, 3, 4].map(() => renderProductSkeletonCard(false)).join('')}
          </div>
        `;
      }
      return `
        <div class="ram-card p-8 sm:p-10 text-center flex flex-col items-center gap-3.5 my-4 bg-white border border-[#e4e0d8]">
          <h2 class="font-headline-sm text-lg sm:text-xl text-primary font-bold">Could not load products</h2>
          <p class="text-xs text-on-surface-variant max-w-sm">
            Please check your connection and try again.
          </p>
          <button type="button" onclick="if(window.Store && window.Store.syncFromSupabase){ window.Store.syncFromSupabase({ force: true }); }" class="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-2">
            <span class="material-symbols-outlined text-sm" aria-hidden="true">refresh</span>
            <span>Retry</span>
          </button>
        </div>
      `;
    }
    if (filtered.length === 0) {
      return `
        <div id="catalog-filter-empty-state" class="ram-card px-6 py-10 sm:py-12 text-center flex flex-col items-center gap-4 my-4 bg-white border border-[#e4e0d8]">
          <div class="w-40 sm:w-48 flex items-center justify-center">
            <img src="/catalog-empty-vk.png" alt="Vistara Krafts explorer looking for matching products" class="w-full h-auto object-contain select-none" style="mix-blend-mode: multiply;" width="192" height="192" loading="eager">
          </div>
          <div class="space-y-2 max-w-md">
            <h2 class="font-headline-sm font-serif text-xl sm:text-2xl text-primary font-bold tracking-tight">
              Hmm… Nothing Matches!
            </h2>
            <p class="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
              We couldn't find any products matching your current filters. Try adjusting your selections to discover more.
            </p>
          </div>
          <div class="flex flex-col items-center gap-2 pt-1">
            <button id="empty-clear-filters-btn" type="button" onclick="window.resetCatalogFilters()" class="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all active:scale-95">
              Clear All Filters
            </button>
            <button id="empty-adjust-filters-btn" type="button" onclick="window.toggleCatalogFilterDrawer(true)" class="text-xs font-semibold text-secondary hover:underline cursor-pointer">
              Adjust Filters
            </button>
          </div>
        </div>
      `;
    }
    return `
      <div class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4" id="catalog-product-grid">
        ${visible.map((p, idx) => renderProductCard(p, false, idx)).join('')}
      </div>
    `;
  }

  function renderCatalogView() {
    const filtered = getFilteredCatalogProducts();
    const visible = filtered; // Render all products smoothly without lazy loading delay!

    const activeFilterCount = (AppState.catalogCategory !== 'all' ? 1 : 0) +
      (AppState.catalogRatioFilter !== 'all' ? 1 : 0) +
      (AppState.catalogMaxPrice < 12000 ? 1 : 0) +
      (Boolean(AppState.catalogSearch) ? 1 : 0);
    const hasActiveFilters = activeFilterCount > 0;

    const sortLabels = {
      popular: 'Popular',
      newest: 'Newest First',
      price_asc: 'Price: Low to High',
      price_desc: 'Price: High to Low',
      rating: 'Highest Rated',
      name_asc: 'A – Z',
      gifts_him: '👔 For Him',
      gifts_her: '🌸 For Her',
      gifting: '🎁 Gift Sets',
      viscosity: 'Viscosity: Low–High'
    };
    const currentSortLabel = sortLabels[AppState.catalogSort] || 'Popular';
    let isBridalBannerDismissed = false;
    try {
      isBridalBannerDismissed = Boolean(localStorage.getItem('vk_dismissed_bridal_banner'));
    } catch (e) {}

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-3.5 sm:px-8 pt-2.5 sm:pt-4 pb-44 sm:pb-28 gap-3">
        <!-- 1. Clean, Uncluttered Catalogue Header (Apple-Restrained) -->
        <div class="max-w-2xl min-w-0 scroll-mt-24">
          <h1 class="font-headline-lg text-2xl sm:text-3xl lg:text-4xl text-primary font-bold tracking-tight leading-snug break-words">
            Keepsake Art &amp; Epoxy Resin Supplies
          </h1>
        </div>

        <!-- Bespoke Keepsake Callout Banner in Catalog -->
        ${!isBridalBannerDismissed ? `
        <div id="catalog-bridal-banner" class="relative p-3.5 sm:p-4 pr-11 sm:pr-14 rounded-2xl bg-gradient-to-r from-[#fcf7ee] via-[#f7eedf] to-[#f4e6d0] border border-[#e8d8b8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <button type="button" aria-label="Dismiss banner" title="Dismiss" onclick="window.dismissBridalBanner(event)" class="catalog-bridal-banner-close">
            <span class="material-symbols-outlined text-base sm:text-lg" aria-hidden="true">close</span>
          </button>
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white border border-[#e8d8b8] flex items-center justify-center text-[#9e3322] shrink-0 shadow-2xs">
              <span class="material-symbols-outlined text-xl" aria-hidden="true">local_florist</span>
            </div>
            <div>
              <p class="text-xs sm:text-sm font-bold text-primary">Preserve Your Own Bridal Flowers in Crystal Epoxy</p>
              <p class="text-[11px] text-on-surface-variant">Free insured doorstep pickup across India • Handcrafted 21-day cryo-cure atelier block.</p>
            </div>
          </div>
          <button type="button" onclick="window.navigateTo('custom-studio')" class="min-h-[40px] px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold shrink-0 hover:bg-[#101d33] transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer self-start sm:self-auto">
            <span>Customize Keepsake</span>
            <span class="material-symbols-outlined text-sm text-[#ffd79b]" aria-hidden="true">arrow_forward</span>
          </button>
        </div>
        ` : ''}

        <!-- 3. Search & Sort/Filter Controls (Single Row, 8px Gap) -->
        <div class="md:sticky md:top-[93px] z-30 bg-surface/95 backdrop-blur-md flex flex-col w-full min-w-0">
          <!-- Hidden fallback select for programmatic testing -->
          <label for="catalog-sort-select" class="sr-only">Sort products</label>
          <select id="catalog-sort-select" aria-label="Sort products" onchange="window.setCatalogSort(this.value)" class="sr-only">
            <option value="popular" ${AppState.catalogSort === 'popular' ? 'selected' : ''}>Popular</option>
            <option value="newest" ${AppState.catalogSort === 'newest' ? 'selected' : ''}>Newest First</option>
            <option value="gifts_him" ${AppState.catalogSort === 'gifts_him' ? 'selected' : ''}>👔 For Him</option>
            <option value="gifts_her" ${AppState.catalogSort === 'gifts_her' ? 'selected' : ''}>🌸 For Her</option>
            <option value="gifting" ${AppState.catalogSort === 'gifting' ? 'selected' : ''}>🎁 Gift Sets</option>
            <option value="price_asc" ${AppState.catalogSort === 'price_asc' ? 'selected' : ''}>Price: Low to High</option>
            <option value="price_desc" ${AppState.catalogSort === 'price_desc' ? 'selected' : ''}>Price: High to Low</option>
            <option value="rating" ${AppState.catalogSort === 'rating' ? 'selected' : ''}>Highest Rated</option>
            <option value="name_asc" ${AppState.catalogSort === 'name_asc' ? 'selected' : ''}>A – Z</option>
            <option value="viscosity" ${AppState.catalogSort === 'viscosity' ? 'selected' : ''}>Viscosity: Low–High</option>
          </select>

          <div class="flex items-center gap-2 w-full min-w-0">
            <div class="relative flex-1 min-w-0">
              <label for="catalog-search-input" class="sr-only">Search products</label>
              <span class="material-symbols-outlined text-on-surface-variant text-[18px] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true">search</span>
              <input id="catalog-search-input" type="text" aria-label="Search products" value="${esc(AppState.catalogSearch)}" oninput="window.setCatalogSearch(this.value)" placeholder="Search products" style="height: 44px; min-height: 44px;" class="w-full h-[44px] min-h-[44px] pl-10 pr-9 rounded-xl bg-white border border-[#d1d1d6] hover:border-gray-400 shadow-2xs text-[13.5px] text-primary placeholder:text-outline/70 focus:outline-none focus:ring-1 focus:ring-secondary/20 focus:border-secondary transition-all box-border leading-normal">
              <button id="catalog-search-clear-btn" type="button" aria-label="Clear search" onclick="window.setCatalogSearch('')" class="${AppState.catalogSearch ? '' : 'hidden '}w-8 h-8 absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-outline hover:text-primary cursor-pointer">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">close</span>
              </button>
            </div>

            <button id="catalog-sort-filter-btn" type="button" onclick="window.toggleCatalogFilterDrawer(true)" style="height: 44px; min-height: 44px;" class="h-[44px] min-h-[44px] px-3 sm:px-3.5 rounded-xl bg-white hover:bg-[#faf7f2] active:scale-[0.97] border border-[#e4e0d8] hover:border-secondary/50 text-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer shrink-0 whitespace-nowrap box-border">
              <span class="material-symbols-outlined text-[17px] text-secondary shrink-0" aria-hidden="true">tune</span>
              <span class="font-medium text-primary whitespace-nowrap">Sort &amp; Filter</span>
              <span id="catalog-sort-filter-badge" class="inline-flex items-center">
              ${hasActiveFilters ? `
                <span class="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#8a611c] text-white text-[10px] font-bold leading-none shadow-2xs">
                  ${activeFilterCount}
                </span>
              ` : `
                <span class="text-[11px] text-on-surface-variant font-normal font-spec-numeral hidden sm:inline whitespace-nowrap">• ${currentSortLabel}</span>
              `}
              </span>
            </button>
          </div>

          <!-- Active Filter Tags Container -->
          <div id="catalog-active-filter-tags-container" class="${hasActiveFilters ? 'mt-2' : 'hidden'}">
          ${hasActiveFilters ? `
            <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              ${AppState.catalogCategory !== 'all' ? `
                <button type="button" onclick="window.setCatalogCategory('all')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
                  <span>Category: ${esc(AppState.catalogCategory)}</span>
                  <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
                </button>
              ` : ''}
              ${AppState.catalogRatioFilter !== 'all' ? `
                <button type="button" onclick="window.setCatalogRatio('all')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
                  <span>Ratio: ${esc(AppState.catalogRatioFilter)}</span>
                  <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
                </button>
              ` : ''}
              ${AppState.catalogMaxPrice < 12000 ? `
                <button type="button" onclick="window.setCatalogMaxPrice(12000)" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
                  <span>Max: ${formatINR(AppState.catalogMaxPrice)}</span>
                  <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
                </button>
              ` : ''}
              ${AppState.catalogSearch ? `
                <button type="button" onclick="window.setCatalogSearch('')" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-[11px] font-medium shrink-0 cursor-pointer shadow-2xs">
                  <span>"${esc(AppState.catalogSearch)}"</span>
                  <span class="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
                </button>
              ` : ''}
              <button type="button" onclick="window.resetCatalogFilters()" class="text-[11px] text-[#9e3322] font-semibold underline shrink-0 px-1 cursor-pointer">Reset All</button>
            </div>
          ` : ''}
          </div>
        </div>

        <!-- 5. Product Grid or Empty State Container (Zero-Refresh Fine-Grained DOM Mount) -->
        <div id="catalog-products-container" data-catalog-filter-key="${esc([AppState.catalogCategory, AppState.catalogSort, AppState.catalogRatioFilter, AppState.catalogMaxPrice, AppState.catalogSearch, AppState.catalogViewMode].join('|'))}" data-catalog-fingerprint="${esc([AppState.catalogCategory, AppState.catalogSort, AppState.catalogRatioFilter, AppState.catalogMaxPrice, AppState.catalogSearch, AppState.catalogViewMode, ...filtered.map(p => `${p.id}:${p.price}:${p.regularPrice}:${p.stock}:${p.inStock}:${p.name}:${p.image}`)].join('|'))}" class="w-full min-h-[300px] transition-opacity duration-150">
        ${renderCatalogProductsContent(filtered)}

        <!-- Progressive Infinite Scroll & Apple-Grade Shimmer Skeleton Sentinel -->
        ${filtered.length > visible.length ? `
          <div id="catalog-scroll-sentinel" class="w-full flex flex-col gap-3 pt-2 pb-6">
            <!-- Shimmer Skeleton Placeholders (Streams smoothly as user approaches bottom) -->
            <div id="catalog-skeleton-loader" class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 ${AppState.isLoadingMoreCatalog ? '' : 'hidden'}" aria-hidden="true">
              ${[1, 2, 3, 4].map(() => renderProductSkeletonCard(false)).join('')}
            </div>
            <!-- Invisible Intersection Trigger Sentinel -->
            <div id="catalog-sentinel-trigger" class="w-full h-12 pointer-events-none opacity-0"></div>
          </div>
        ` : `
          <!-- Quiet Apple-Style Whitespace at End of Catalogue -->
          <div class="pt-6 pb-2"></div>
        `}
        </div>

        <!-- 6. Quality & Trust Section (Moved from Header to below Product Grid) -->
        <section class="mt-8 pt-8 border-t border-[#e4e0d8] flex flex-col gap-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="flex items-center gap-2">
              <div class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] text-xs text-primary font-bold shadow-2xs">
                <span class="material-symbols-outlined text-secondary text-base" aria-hidden="true">verified</span>
                <span>Tested &amp; Certified • Batch 2026-C</span>
              </div>
              <span class="text-xs text-on-surface-variant font-medium hidden sm:inline">• ISO 9001:2015 Chemical Atelier Quality Assurance</span>
            </div>
            <button type="button" onclick="window.openTdsModal('tds')" class="self-start sm:self-auto text-xs text-secondary hover:underline font-semibold flex items-center gap-1">
              <span>View Full Lab COA Certificate</span>
              <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_forward</span>
            </button>
          </div>

          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] shadow-2xs flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-[#9e3322] text-xl" aria-hidden="true">eco</span>
              <h4 class="text-xs font-bold text-primary">Zero VOC &amp; Low Odor</h4>
              <p class="text-[11px] text-on-surface-variant leading-relaxed">ASTM D6866 tested formula, safe for residential artist workshops and boutiques.</p>
            </div>
            <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] shadow-2xs flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-secondary text-xl" aria-hidden="true">shield</span>
              <h4 class="text-xs font-bold text-primary">HALS UV-400 Protection</h4>
              <p class="text-[11px] text-on-surface-variant leading-relaxed">Dual UV inhibitors prevent yellowing and keep deep castings clear for 10+ years.</p>
            </div>
            <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] shadow-2xs flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-primary text-xl" aria-hidden="true">visibility</span>
              <h4 class="text-xs font-bold text-primary">99.4% Optical Transmission</h4>
              <p class="text-[11px] text-on-surface-variant leading-relaxed">Crystal refractive index matching museum display glass with zero bubble entrapment.</p>
            </div>
            <div class="p-4 rounded-xl bg-white border border-[#e4e0d8] shadow-2xs flex flex-col gap-1.5">
              <span class="material-symbols-outlined text-[#266b4e] text-xl" aria-hidden="true">local_shipping</span>
              <h4 class="text-xs font-bold text-primary">Pan-India Express Transit</h4>
              <p class="text-[11px] text-on-surface-variant leading-relaxed">Doorstep 24h floral pickup and insured express shipping across 19,000+ PIN codes.</p>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // =========================================================================
  // 3. PRODUCT DETAIL PAGE (PDP) VIEW
  // =========================================================================
  function renderPdpView() {
    const product = Store.getProductById(AppState.currentProductId);
    if (!product) {
      const catalogSettled = typeof Store.hasCatalogSynced === 'function' ? Store.hasCatalogSynced() : true;
      if (!AppState.studioLoadedOnce && typeof window.loadCustomStudioPieces === 'function') {
        window.loadCustomStudioPieces().then(() => {
          if (AppState.currentRoute === 'product') renderActiveView({ preserveScroll: true });
        }).catch(() => {});
      }
      if (!catalogSettled || !AppState.studioLoadedOnce) {
        return `
          <div class="route-view-enter w-full max-w-6xl mx-auto px-4 sm:px-8 pt-2.5 pb-5 sm:pt-4 sm:pb-8">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 animate-pulse">
              <div class="lg:col-span-6 aspect-square w-full rounded-2xl bg-[#efeae1]"></div>
              <div class="lg:col-span-6 flex flex-col gap-4 py-2">
                <div class="h-4 w-28 rounded bg-[#efeae1]"></div>
                <div class="h-8 w-3/4 rounded bg-[#efeae1]"></div>
                <div class="h-7 w-32 rounded bg-[#efeae1]"></div>
                <div class="h-24 w-full rounded-xl bg-[#efeae1]"></div>
                <div class="h-12 w-full rounded-xl bg-[#efeae1]"></div>
              </div>
            </div>
          </div>
        `;
      }
      return render404View();
    }
    const variants = product.variants || [];
    const activeVarIdx = AppState.selectedVariantIdx || 0;
    const activeVariant = variants[activeVarIdx] || variants[0] || {
      id: 'default',
      label: 'Standard Edition',
      desc: product.subtitle,
      price: product.price,
      regularPrice: product.regularPrice,
      unitPrice: product.unitPriceLabel
    };

    const rawColors = Array.isArray(product.colors) ? product.colors : [];
    const rawShapes = Array.isArray(product.shapes) ? product.shapes : [];
    const rawSizes = Array.isArray(product.sizes) ? product.sizes : [];

    const colors = rawColors.map((c, i) => (typeof c === 'string' ? { id: 'c' + i, label: c, hex: '#cda851' } : c));
    const shapes = rawShapes.map((s, i) => (typeof s === 'string' ? { id: 's' + i, label: s } : s));
    const sizes = rawSizes.map((sz, i) => (typeof sz === 'string' ? { id: 'sz' + i, label: sz, priceDelta: 0 } : sz));

    const hasVarieties = colors.length > 0 || shapes.length > 0 || sizes.length > 0;

    const activeColorIdx = colors.length ? Math.min(AppState.pdpSelectedColorIdx || 0, colors.length - 1) : -1;
    const activeShapeIdx = shapes.length ? Math.min(AppState.pdpSelectedShapeIdx || 0, shapes.length - 1) : -1;
    const activeSizeIdx = sizes.length ? Math.min(AppState.pdpSelectedSizeIdx || 0, sizes.length - 1) : -1;
    const activeColor = activeColorIdx >= 0 ? colors[activeColorIdx] : null;
    const activeShape = activeShapeIdx >= 0 ? shapes[activeShapeIdx] : null;
    const activeSize = activeSizeIdx >= 0 ? sizes[activeSizeIdx] : null;
    const sizeDelta = activeSize ? (activeSize.priceDelta || 0) : 0;

    // Authoritative pricing: base edition is strictly anchored to product.price
    const baseVariantPrice = (activeVarIdx === 0 || !activeVariant.price)
      ? Number(product.price || 0)
      : Number(activeVariant.price || product.price || 0);
    const baseVariantRegPrice = (activeVarIdx === 0 || !activeVariant.regularPrice)
      ? Number(product.regularPrice || Math.round((product.price || 0) * 1.25))
      : Number(activeVariant.regularPrice || product.regularPrice || Math.round((product.price || 0) * 1.25));

    const currentPrice = baseVariantPrice + sizeDelta;
    const regularPrice = Math.max(currentPrice, baseVariantRegPrice + sizeDelta);
    const discountPct = regularPrice > currentPrice ? Math.round(((regularPrice - currentPrice) / regularPrice) * 100) : 0;

    // Tiered volume pricing calculation synced with Store.getEffectiveUnitPrice
    const tier1Price = Store.getEffectiveUnitPrice(currentPrice, 1);
    const tier2Price = Store.getEffectiveUnitPrice(currentPrice, 3);
    const tier3Price = Store.getEffectiveUnitPrice(currentPrice, 6);
    const effectiveUnit = Store.getEffectiveUnitPrice(currentPrice, AppState.pdpQty);
    const totalCtaPrice = effectiveUnit * AppState.pdpQty;

    const gallery = (Array.isArray(product.gallery) && product.gallery.length)
      ? product.gallery
      : (Array.isArray(product.images) && product.images.length)
      ? product.images
      : [product.image];
    const activeImg = gallery[AppState.pdpGalleryIdx] || gallery[0];
    const isFav = Store.isWishlisted(product.id);
    const pinInfo = Store.getPincodeInfo();
    const prodReviews = (AppState.reviews && AppState.reviews[product.id]) || [];
    const reviewsCount = prodReviews.length;
    const avgRating = reviewsCount > 0
      ? (prodReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / reviewsCount).toFixed(1)
      : null;

    if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackViewItem === 'function') {
      window.VistaraAnalytics.trackViewItem(product, { ...activeVariant, price: currentPrice });
    }

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto pb-[calc(10.75rem+env(safe-area-inset-bottom,0px))] lg:pb-24">
        <!-- Unified Luxury Breadcrumb & Status Navigation -->
        <nav aria-label="Breadcrumb" class="px-4 sm:px-8 py-2.5 bg-white border-b border-[#e4e0d8] flex items-center justify-between gap-3 text-xs text-on-surface-variant flex-wrap">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" onclick="window.handleBackButton('catalog')" aria-label="Go back to previous page" class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-secondary min-h-[44px] px-3 rounded-lg bg-surface-container-low border border-[#e4e0d8] hover:bg-surface-container transition-colors cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_back</span>
              <span>Back</span>
            </button>
            <ol class="flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-xs">
              <li><button type="button" onclick="window.navigateTo('home')" class="min-h-[44px] px-1 inline-flex items-center justify-center hover:text-primary transition-colors cursor-pointer">Home</button></li>
              <li class="text-[#c4c6ce]">/</li>
              <li><button type="button" onclick="window.navigateTo('catalog', '${esc(product.category || 'casting')}')" class="min-h-[44px] px-1 inline-flex items-center justify-center hover:text-primary capitalize transition-colors cursor-pointer">${esc(String(product.category || 'casting').replace(/_/g, ' '))}</button></li>
              <li class="text-[#c4c6ce]">/</li>
              <li class="text-primary font-bold truncate pl-0.5">${esc(product.shortName || product.name)}</li>
            </ol>
          </div>
          <div class="hidden sm:flex items-center gap-3 shrink-0">
            <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/60 text-emerald-800 text-[11px] font-medium font-spec-numeral">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Batch VK-26-C38 Lab Certified
            </span>
          </div>
        </nav>

        <!-- Main 2-Column Desktop / Stacked Mobile PDP Layout -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 px-4 sm:px-8 pt-6 items-start">
          <!-- Left Column: Gallery (6 cols) -->
          <div class="lg:col-span-6 lg:col-start-1 flex flex-col gap-3">
            <div id="pdp-specimen-stage" class="relative w-full aspect-square rounded-2xl overflow-hidden bg-white border border-[#e4e0d8] shadow-sm group cursor-crosshair">
              <!-- Horizontally Scrollable & Swipeable Main Product Image Gallery (Vertical scroll passes through to PDP) -->
              <div
                id="pdp-gallery-track"
                onscroll="window.handlePdpGalleryScroll(this)"
                role="region"
                aria-label="Product Photo Gallery"
                class="flex w-full h-full ${gallery.length > 1 ? 'overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar' : 'overflow-hidden'}"
                style="touch-action: ${gallery.length > 1 ? 'pan-x pan-y' : 'pan-y'}; overflow-y: hidden; overscroll-behavior-y: auto; overscroll-behavior-x: contain; scrollbar-width: none; -ms-overflow-style: none;"
              >
                ${gallery.map((imgUrl, idx) => {
                  const isActiveSlide = idx === AppState.pdpGalleryIdx;
                  return `
                  <div class="w-full h-full shrink-0 snap-center snap-always relative">
                    <img
                      ${isActiveSlide ? 'id="pdp-main-img"' : ''}
                      data-gallery-slide="${idx}"
                      ${isActiveSlide ? `src="${esc(optimizeProductImgUrl(imgUrl, 960))}" fetchpriority="high"` : `data-src="${esc(optimizeProductImgUrl(imgUrl, 960))}"`}
                      alt="${esc(product.name)} — View ${idx + 1}"
                      width="640"
                      height="640"
                      class="w-full h-full object-cover select-none"
                      loading="${isActiveSlide ? 'eager' : 'lazy'}"
                      decoding="async"
                      draggable="false"
                    />
                  </div>
                `;
                }).join('')}
              </div>
              
              <!-- Liquid Glass Specimen Inspection Loupe -->
              <div id="pdp-specimen-loupe" class="sotd-specimen-loupe hidden">
                <div id="pdp-loupe-inner" class="absolute w-[250%] h-[250%] max-w-none">
                  <img id="pdp-loupe-img" src="${esc(activeImg)}" alt="Specimen Micro-Zoom" class="w-full h-full object-cover">
                </div>
                <div class="absolute inset-0 border border-white/20 rounded-full flex items-center justify-center pointer-events-none">
                  <div class="w-full h-px bg-white/30"></div>
                  <div class="h-full w-px bg-white/30 absolute"></div>
                  <span class="absolute bottom-2 text-[9px] font-spec-numeral text-white bg-black/60 px-1.5 py-0.5 rounded uppercase font-bold tracking-widest">2.5× Macro</span>
                </div>
              </div>

              <div class="absolute top-3.5 left-3.5 flex flex-col gap-1.5 items-start">
                ${product.badge ? `<span class="bg-secondary text-on-secondary px-3 py-1 rounded-full font-label-sm text-[11px] tracking-wider uppercase font-bold shadow-xs">${esc(product.badge)}</span>` : ''}
              </div>
              ${gallery.length > 1 ? `
                <div id="pdp-gallery-counter" class="absolute bottom-3 right-3 z-10 px-2.5 py-1 rounded-full bg-black/65 text-white font-spec-numeral text-[11px] font-semibold tracking-wide backdrop-blur-sm pointer-events-none">
                  ${Math.min(AppState.pdpGalleryIdx + 1, gallery.length)} / ${gallery.length}
                </div>
              ` : ''}
              <!-- Floating Wishlist Heart Button (Minimal Floating Heart SVG, Zero Circular Background) -->
              <button type="button" aria-label="Save to Wishlist" data-wishlist-btn="${esc(product.id)}" onclick="window.handleWishlistToggle(event, '${esc(product.id)}')" class="absolute top-3.5 right-3.5 z-10 min-w-[44px] min-h-[44px] p-2 bg-transparent border-0 flex items-center justify-center ${isFav ? 'text-[#9e3322]' : 'text-white'} hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Save to Wishlist">
                <svg class="w-6 h-6 ${isFav ? 'fill-[#9e3322]' : 'fill-none'} filter drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] transition-colors" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                </svg>
              </button>
            </div>

            <!-- Horizontally Scrollable & Tappable Multi-Image Thumbnail Selector -->
            <div id="pdp-thumbnails-list" class="flex flex-nowrap items-center gap-2.5 overflow-x-auto no-scrollbar snap-x scroll-smooth py-1 px-0.5" style="scrollbar-width: none; -ms-overflow-style: none;">
              ${gallery.map((imgUrl, idx) => `
                <button type="button" data-gallery-idx="${idx}" aria-label="View Gallery Angle ${idx + 1}" onclick="window.selectPdpGallery(${idx})" class="pdp-thumb-btn shrink-0 snap-start w-16 h-16 sm:w-20 sm:h-20 min-w-[64px] min-h-[64px] aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${idx === AppState.pdpGalleryIdx ? 'border-primary ring-2 ring-primary/30 scale-[1.02]' : 'border-[#e4e0d8] opacity-75 hover:opacity-100'}">
                  <img src="${esc(imgUrl)}" alt="Angle ${idx + 1}" class="w-full h-full object-cover select-none" draggable="false" loading="lazy" decoding="async">
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Right Column: Specs, Variants & Conversion Controls (6 cols) -->
          <div class="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 flex flex-col gap-5">
            <!-- Product Identity & Social Proof Header (Amazon / Flipkart Style) -->
            <div class="flex flex-col gap-1.5">
              <span class="font-label-sm text-secondary uppercase tracking-widest text-[11px] font-bold">Vistāra Krafts</span>
              <h1 class="font-headline-lg text-2xl sm:text-3xl lg:text-4xl text-primary font-bold tracking-tight">${esc(product.name)}</h1>
              ${product.subtitle ? `<p class="text-xs sm:text-sm text-on-surface-variant">${esc(product.subtitle)}</p>` : ''}

              <!-- Compact Rating & Stock Line -->
              <div class="flex items-center gap-2 pt-1 flex-wrap">
                ${avgRating ? `
                  <span class="inline-flex items-center gap-1 bg-[#266b4e] text-white text-xs font-bold px-2 py-0.5 rounded shadow-2xs">
                    ${avgRating} ★
                  </span>
                  <button type="button" onclick="window.scrollToSection('pdp-reviews')" class="text-xs text-[#1a56db] hover:underline cursor-pointer font-medium">
                    ${reviewsCount} ${reviewsCount === 1 ? 'rating' : 'ratings'}
                  </button>
                  <span class="text-outline/30">•</span>
                ` : ''}
                <span class="text-xs text-[#266b4e] font-semibold inline-flex items-center gap-1">
                  <span class="w-1.5 h-1.5 rounded-full bg-[#266b4e] inline-block animate-pulse"></span> In Stock
                </span>
                ${product.category === 'keepsakes' ? `
                  <span class="text-outline/30">•</span>
                  <span class="text-xs text-secondary font-medium">Handcrafted Keepsake</span>
                ` : ''}
              </div>
            </div>

            <!-- Main Dynamic Price Section (Clean Amazon/Flipkart Hierarchy) -->
            <div class="py-2.5 border-y border-[#e4e0d8] flex flex-col gap-1">
              <div class="flex items-baseline gap-2.5 flex-wrap">
                ${discountPct > 0 ? `<span id="pdp-display-discount" class="font-spec-numeral text-sm sm:text-base font-bold text-[#9e3322]">${discountPct}% off</span>` : ''}
                <span id="pdp-display-price" class="font-spec-numeral text-3xl sm:text-4xl text-primary font-bold tracking-tight">${formatINR(currentPrice)}</span>
                <span id="pdp-display-regular" class="font-spec-numeral text-sm line-through text-outline">M.R.P.: ${formatINR(regularPrice)}</span>
              </div>
              <p class="text-xs text-on-surface-variant">Inclusive of all taxes <span id="pdp-display-unit" class="text-outline font-medium">(${esc(activeVariant.unitPrice || product.unitPriceLabel || 'Standard Edition')})</span></p>
            </div>

            ${hasVarieties ? `
            <!-- Product Varieties: Dedicated Select Variety Section (PDP Only, only when varieties exist) -->
            <div id="pdp-variety-selection-block" class="p-3.5 sm:p-4 rounded-2xl bg-surface-container-low/70 border border-[#e4e0d8] flex flex-col gap-3 shadow-2xs">
              <div class="flex items-center justify-between pb-2 border-b border-[#e4e0d8]">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-secondary text-base" aria-hidden="true">tune</span>
                  <span class="font-title-md text-xs sm:text-sm font-bold text-primary">Select Variety</span>
                </div>
                <span class="font-label-sm text-[11px] font-semibold text-secondary truncate max-w-[200px]">${[activeColor?.label, activeShape?.label, activeSize?.label].filter(Boolean).join(' • ')}</span>
              </div>
              <div class="flex flex-col gap-3 py-0.5">
                ${colors.length > 0 ? `
                <!-- Colors -->
                <div class="flex flex-col gap-1.5">
                  <div class="text-xs">
                    <span class="font-bold text-primary">Color:</span>
                    <span class="font-semibold text-secondary ml-1">${esc(activeColor ? activeColor.label : '')}</span>
                  </div>
                  <div class="flex items-center gap-2 flex-wrap">
                    ${colors.map((c, cIdx) => `
                      <button type="button" aria-label="${esc(c.label)}" title="${esc(c.label)}" onclick="window.selectPdpVariety('color', ${cIdx})" class="variety-swatch w-8 h-8 rounded-full transition-transform cursor-pointer relative ${cIdx === activeColorIdx ? 'active ring-2 ring-primary ring-offset-2 scale-110 shadow-sm' : 'opacity-80 hover:opacity-100 hover:scale-105'}" style="background-color: ${esc(c.hex || '#cda851')}; border: 2px solid ${(c.hex || '').toLowerCase() === '#ffffff' ? '#ccc' : '#d4af37'};">
                        ${cIdx === activeColorIdx ? '<span class="absolute inset-0 flex items-center justify-center text-xs text-white font-bold drop-shadow">✓</span>' : ''}
                      </button>
                    `).join('')}
                  </div>
                </div>
                ` : ''}

                ${shapes.length > 0 ? `
                <!-- Shapes -->
                <div class="flex flex-col gap-1.5">
                  <div class="text-xs">
                    <span class="font-bold text-primary">Shape:</span>
                    <span class="font-semibold text-secondary ml-1">${esc(activeShape ? activeShape.label : '')}</span>
                  </div>
                  <div class="flex items-center gap-2 flex-wrap">
                    ${shapes.map((s, sIdx) => `
                      <button type="button" onclick="window.selectPdpVariety('shape', ${sIdx})" class="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${sIdx === activeShapeIdx ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8] hover:bg-surface-container'}">
                        <span>${esc(s.label)}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
                ` : ''}

                ${sizes.length > 0 ? `
                <!-- Sizes -->
                <div class="flex flex-col gap-1.5">
                  <div class="text-xs">
                    <span class="font-bold text-primary">Size / Edition:</span>
                    <span class="font-semibold text-secondary ml-1">${esc(activeSize ? activeSize.label : '')}</span>
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    ${sizes.map((sz, szIdx) => {
                      const isSelected = szIdx === activeSizeIdx;
                      const v = variants[szIdx];
                      const priceLabel = (sz.priceDelta || 0) > 0
                        ? '+' + formatINR(sz.priceDelta)
                        : (szIdx === 0 ? formatINR(product.price) : (v && v.price ? formatINR(v.price) : formatINR(product.price)));
                      const isPopular = sz.popular || (v && v.popular);
                      return `
                        <button type="button" onclick="window.selectPdpVariety('size', ${szIdx})" class="min-h-[46px] p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${isSelected ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8] hover:bg-surface-container'}">
                          <div class="flex items-center justify-between gap-1">
                            <span class="font-bold text-xs truncate">${esc(sz.label)}</span>
                            ${isPopular ? `<span class="px-1.5 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed text-[8.5px] font-bold uppercase shrink-0">Popular</span>` : ''}
                          </div>
                          <span class="text-[11px] font-semibold mt-0.5 ${isSelected ? 'text-[#ffd79b]' : 'text-on-surface-variant'}">${priceLabel}</span>
                        </button>
                      `;
                    }).join('')}
                  </div>
                </div>
                ` : ''}
              </div>
            </div>
            ` : ''}

            <!-- Compact Quantity Selector (Express Buy Now (Instant UPI / Cards) & Add to Cart served via Sticky Footer) -->
            <div class="flex items-center justify-between py-2 border-y border-[#e4e0d8]/80 my-1">
              <span class="text-xs font-bold text-primary tracking-tight">Quantity</span>
              <div class="flex items-center gap-3">
                <div class="h-9 bg-surface-container-low rounded-xl flex items-center px-1 border border-[#e4e0d8]">
                  <button type="button" aria-label="Decrease quantity" onclick="window.changePdpQty(-1)" class="w-8 h-8 flex items-center justify-center text-primary font-bold cursor-pointer hover:bg-surface-container active:scale-95 rounded-lg transition-all">
                    <span class="material-symbols-outlined text-sm" aria-hidden="true">remove</span>
                  </button>
                  <span id="pdp-qty-value" class="w-8 text-center font-spec-numeral text-xs font-bold text-primary">${AppState.pdpQty}</span>
                  <button type="button" aria-label="Increase quantity" onclick="window.changePdpQty(1)" class="w-8 h-8 flex items-center justify-center text-primary font-bold cursor-pointer hover:bg-surface-container active:scale-95 rounded-lg transition-all">
                    <span class="material-symbols-outlined text-sm" aria-hidden="true">add</span>
                  </button>
                </div>
                <span id="pdp-qty-total" class="text-xs font-spec-numeral font-bold text-secondary ${AppState.pdpQty > 1 ? '' : 'hidden'}">Total: ${formatINR(totalCtaPrice)}</span>
              </div>
            </div>

            <!-- Custom Memory / Engraving Note (Included Free) -->
            <div class="p-3.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-1.5">
              <div class="flex items-center justify-between gap-2">
                <label for="pdp-custom-note" class="text-xs font-bold text-primary flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-[#9e3322]" aria-hidden="true">edit_note</span>
                  <span>${product.isCustomizable ? 'Personalization / Couple Name & Date Engraving (Free)' : 'Order Note / Batch Request (Optional)'}</span>
                </label>
                <span class="text-[10px] font-bold text-[#9e3322] uppercase tracking-wider bg-[#ffe4de] px-2 py-0.5 rounded-full shrink-0">Included</span>
              </div>
              <input id="pdp-custom-note" type="text" value="${esc(AppState.pdpCustomNote)}" oninput="window.setPdpCustomNote(this.value)" placeholder="${product.isCustomizable ? 'e.g. Aarav & Meera • 12 Oct 2026 • Gold Foil Calligraphy' : 'e.g. Include printed ASTM Certificate of Analysis with shipment'}" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary placeholder:text-gray-400 placeholder:text-[13px] focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary transition-all box-border leading-normal">
            </div>

            <!-- Compact Tiered Volume Strip -->
            <div class="p-3.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <h2 class="text-[11px] font-bold text-primary flex items-center gap-1.5 uppercase tracking-wider">
                  <span class="material-symbols-outlined text-secondary text-sm" aria-hidden="true">local_offer</span>
                  <span>Tiered Volume Pricing</span>
                </h2>
                <span class="text-[11px] text-secondary font-semibold">Auto-applied in bag</span>
              </div>
              <div id="pdp-tier-strip" class="grid grid-cols-3 gap-2 text-center">
                <div data-tier="1" class="p-2 rounded-lg border transition-all ${AppState.pdpQty < 3 ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8]'}">
                  <span class="text-[10px] block ${AppState.pdpQty < 3 ? 'text-white/85' : 'text-on-surface-variant'}">1 – 2 Units</span>
                  <span class="font-spec-numeral text-xs sm:text-sm font-bold block mt-0.5">${formatINR(tier1Price)}</span>
                  <span class="text-[9px] block ${AppState.pdpQty < 3 ? 'text-white/70' : 'text-outline'}">Standard Rate</span>
                </div>
                <div data-tier="2" class="p-2 rounded-lg border transition-all ${AppState.pdpQty >= 3 && AppState.pdpQty < 6 ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8]'}">
                  <span class="text-[10px] block ${AppState.pdpQty >= 3 && AppState.pdpQty < 6 ? 'text-white/85' : 'text-on-surface-variant'}">3 – 5 Units</span>
                  <span class="font-spec-numeral text-xs sm:text-sm font-bold block mt-0.5">${formatINR(tier2Price)}</span>
                  <span class="text-[9px] font-bold ${AppState.pdpQty >= 3 && AppState.pdpQty < 6 ? 'text-secondary-fixed' : 'text-secondary'} block">Save 8%</span>
                </div>
                <div data-tier="3" class="p-2 rounded-lg border transition-all ${AppState.pdpQty >= 6 ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8]'}">
                  <span class="text-[10px] block ${AppState.pdpQty >= 6 ? 'text-white/85' : 'text-on-surface-variant'}">6+ Units</span>
                  <span class="font-spec-numeral text-xs sm:text-sm font-bold block mt-0.5">${formatINR(tier3Price)}</span>
                  <span class="text-[9px] font-bold ${AppState.pdpQty >= 6 ? 'text-secondary-fixed' : 'text-secondary'} block">Save 16%</span>
                </div>
              </div>
            </div>

            <!-- Live Indian PIN Code Serviceability Check -->
            <div class="p-3.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <label for="pdp-pincode-input" class="text-xs font-bold text-primary flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-primary" aria-hidden="true">local_shipping</span>
                  <span>Express Delivery &amp; Pickup Estimation</span>
                </label>
                <span class="text-[11px] text-secondary font-semibold shrink-0">Solvent Safe Sealed</span>
              </div>
              <form novalidate class="flex gap-2" onsubmit="event.preventDefault(); window.verifyPdpPincode();">
                <input id="pdp-pincode-input" type="text" maxlength="6" aria-label="Enter 6-digit PIN code" value="${esc(pinInfo.pin)}" placeholder="Enter 6-digit PIN code" style="height: 40px; min-height: 40px;" class="min-w-0 flex-1 h-10 min-h-[40px] px-3 py-2 bg-white rounded-[10px] border border-[#d1d1d6] hover:border-gray-400 font-spec-numeral text-[13.5px] text-primary focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary transition-all box-border leading-normal">
                <button type="submit" style="height: 40px; min-height: 40px;" class="px-4 h-10 min-h-[40px] rounded-[10px] bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container active:scale-95 transition-all cursor-pointer shrink-0 shadow-2xs">Verify</button>
              </form>
              <div id="pdp-pincode-result" class="p-2.5 rounded-lg bg-white border border-[#e4e0d8]/60 text-xs text-primary flex items-start gap-2">
                <span class="material-symbols-outlined text-[#266b4e] text-base shrink-0 mt-0.5" aria-hidden="true">verified_user</span>
                <span><strong>PIN ${esc(pinInfo.pin)} (${esc(pinInfo.city)})</strong> — Serviceable via ${esc(pinInfo.courier)}. Delivery charge &amp; dispatch details confirmed at checkout.</span>
              </div>
            </div>

            <!-- Key Details Near Purchase Action (Dimensions, Package Contents, Availability) -->
            <div id="pdp-key-details-card" class="p-3.5 rounded-xl bg-white border border-[#e4e0d8] grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div class="flex flex-col gap-0.5">
                <span class="text-[10.5px] font-semibold text-on-surface-variant uppercase tracking-wider">Dimensions / Size</span>
                <span class="font-bold text-primary">${esc(activeSize?.label || product.specs?.dimensions || product.unitPriceLabel || 'Standard')}</span>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10.5px] font-semibold text-on-surface-variant uppercase tracking-wider">Package Contents</span>
                <span class="font-bold text-primary">${esc(product.specs?.packageContents || product.unitPriceLabel || '1 Unit')}</span>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10.5px] font-semibold text-on-surface-variant uppercase tracking-wider">Availability</span>
                <span class="font-bold ${product.inStock === false ? 'text-[#9e3322]' : 'text-[#266b4e]'}">${product.inStock === false ? 'Out of Stock' : 'In Stock'}</span>
              </div>
            </div>
          </div>

          <!-- Frequently Paired Bundle (Desktop Left Col Row 2, Mobile after Purchase) -->
          <div class="lg:col-span-6 lg:col-start-1 rounded-2xl p-4 bg-surface-container-low/80 border border-[#e4e0d8] flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-headline-sm text-base text-primary font-bold">Frequently Paired Bundle</h2>
              <span class="bg-secondary text-on-secondary font-spec-numeral text-[11px] px-2.5 py-0.5 rounded-full font-bold shrink-0">Save ₹349</span>
            </div>
            <div class="flex items-center justify-between gap-2 py-1 overflow-x-auto no-scrollbar">
              <div class="flex flex-col items-center text-center w-24 shrink-0">
                <img src="${esc(Store.IMAGES.ultraclearMain)}" alt="UltraClear 3:1" class="w-16 h-16 rounded-lg object-cover border border-[#e4e0d8] bg-white p-0.5">
                <span class="text-[11px] font-semibold text-primary mt-1 truncate w-full">UltraClear 3:1</span>
                <span class="font-spec-numeral text-xs text-secondary font-bold">₹1,299</span>
              </div>
              <span class="material-symbols-outlined text-secondary" aria-hidden="true">add</span>
              <div class="flex flex-col items-center text-center w-24 shrink-0">
                <img src="${esc(Store.IMAGES.agateMold)}" alt="Agate Mold" class="w-16 h-16 rounded-lg object-cover border border-[#e4e0d8] bg-white p-0.5">
                <span class="text-[11px] font-semibold text-primary mt-1 truncate w-full">Agate Mold</span>
                <span class="font-spec-numeral text-xs text-secondary font-bold">₹449</span>
              </div>
              <span class="material-symbols-outlined text-secondary" aria-hidden="true">add</span>
              <div class="flex flex-col items-center text-center w-24 shrink-0">
                <img src="${esc(Store.IMAGES.foilFlakes)}" alt="Foil Flakes" class="w-16 h-16 rounded-lg object-cover border border-[#e4e0d8] bg-white p-0.5">
                <span class="text-[11px] font-semibold text-primary mt-1 truncate w-full">Foil Flakes</span>
                <span class="font-spec-numeral text-xs text-secondary font-bold">₹899</span>
              </div>
            </div>
            <div class="p-3 rounded-xl bg-white border border-[#e4e0d8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="flex items-baseline gap-1.5">
                  <span class="font-spec-numeral text-lg font-bold text-primary">₹2,298</span>
                  <span class="font-spec-numeral text-xs line-through text-outline">₹2,647</span>
                </div>
                <p class="text-[11px] text-secondary font-medium">Complete 3:1 resin + agate mold + foil flakes combo</p>
              </div>
              <button type="button" onclick="window.addStudioBundle(this)" class="min-h-[44px] px-4 py-2.5 rounded-lg bg-secondary hover:opacity-95 text-on-secondary text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 transition-opacity">
                <span class="material-symbols-outlined text-base" aria-hidden="true">shopping_bag</span>
                <span>Add 3 Items</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Product Description, Care & Category-Specific Specifications (Below Purchase Fold) -->
        <section class="px-4 sm:px-8 pt-10 flex flex-col gap-4">
          ${product.description ? `
            <div class="p-4 sm:p-5 rounded-2xl bg-white border border-[#e4e0d8] flex flex-col gap-2">
              <h2 class="font-headline-sm text-lg text-primary font-bold">About This Product</h2>
              <p class="text-xs sm:text-sm text-on-surface-variant leading-relaxed">${esc(product.description)}</p>
            </div>
          ` : ''}
          <div class="border-t border-[#e4e0d8] pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span class="font-label-sm text-xs uppercase tracking-wider text-secondary font-bold">Product Specifications</span>
              <h2 class="font-headline-sm text-xl text-primary font-bold">Specifications &amp; Care</h2>
            </div>
          </div>

          <div class="rounded-2xl overflow-hidden border border-[#e4e0d8] bg-white text-xs shadow-xs">
            <div class="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#e4e0d8]">
              ${(() => {
                const isResinCat = String(product.id || '').startsWith('vk-cat-res-') || ['casting', 'deep_pour', 'uv_resin'].includes(String(product.category || '').toLowerCase());
                const leftRows = isResinCat ? [
                  ['SKU', product.sku || product.id],
                  ['Mix Ratio', (product.specs && product.specs.mixRatioWeight) || `${product.ratio || '3:1'} by Weight`],
                  ['Working Pot Life', (product.specs && product.specs.workingPotLife) || product.potLife || '45 Minutes'],
                  ['Demold Time', (product.specs && product.specs.demoldDuration) || '24 Hours']
                ] : [
                  ['SKU', product.sku || product.id],
                  ['Category', String(product.category || 'craft').replace(/_/g, ' ')],
                  ['Dimensions / Size', activeSize?.label || product.specs?.dimensions || product.unitPriceLabel || 'Standard'],
                  ['Package Contents', product.specs?.packageContents || product.unitPriceLabel || '1 Unit']
                ];
                const rightRows = isResinCat ? [
                  ['Full Cure', (product.specs && product.specs.fullGlassCure) || product.cureTime || '48 – 72 Hours'],
                  ['Max Pour Depth', (product.specs && product.specs.maxDepth) || product.pourDepth || '20mm'],
                  ['Hardness', (product.specs && product.specs.hardness) || '83D'],
                  ['Care & Storage', 'Store tightly sealed in a cool, dry place away from direct sunlight.']
                ] : [
                  ['Material', product.specs?.material || (product.category === 'molds' ? 'Flexible Silicone' : 'Studio Grade')],
                  ['Brand', product.brand || 'Vistāra Krafts'],
                  ['Usage', product.specs?.usage || 'Clean after use and store flat away from dust and heat.'],
                  ['Availability', product.inStock === false ? 'Out of Stock' : 'In Stock']
                ];
                return `
                  <div class="divide-y divide-[#e4e0d8]">
                    ${leftRows.map(([k, v], i) => `
                      <div class="flex items-center justify-between gap-3 p-3.5 ${i % 2 === 0 ? 'bg-surface-container-low/50' : 'bg-white'} min-w-0">
                        <span class="font-medium text-on-surface-variant">${esc(k)}</span>
                        <span class="font-spec-numeral font-bold text-primary text-right ${k === 'SKU' ? 'sku-badge' : ''}">${esc(v)}</span>
                      </div>
                    `).join('')}
                  </div>
                  <div class="divide-y divide-[#e4e0d8]">
                    ${rightRows.map(([k, v], i) => `
                      <div class="flex items-center justify-between gap-3 p-3.5 ${i % 2 === 0 ? 'bg-surface-container-low/50' : 'bg-white'} min-w-0">
                        <span class="font-medium text-on-surface-variant">${esc(k)}</span>
                        <span class="font-spec-numeral font-bold text-primary text-right">${esc(v)}</span>
                      </div>
                    `).join('')}
                  </div>
                `;
              })()}
            </div>
          </div>

          <!-- Downloadable TDS & SDS Triggers -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button type="button" onclick="window.openTdsModal('tds')" class="min-h-[52px] p-3.5 rounded-xl bg-white border border-[#e4e0d8] hover:border-secondary hover:shadow-xs transition-all text-primary flex items-center gap-3 text-left cursor-pointer group">
              <div class="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-secondary group-hover:bg-primary group-hover:text-white transition-colors shrink-0">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">picture_as_pdf</span>
              </div>
              <div>
                <p class="text-xs font-bold text-primary">TDS (Spec Sheet)</p>
                <p class="text-[11px] text-on-surface-variant">Interactive Lab Data • PDF Format</p>
              </div>
            </button>
            <button type="button" onclick="window.openTdsModal('sds')" class="min-h-[52px] p-3.5 rounded-xl bg-white border border-[#e4e0d8] hover:border-secondary hover:shadow-xs transition-all text-primary flex items-center gap-3 text-left cursor-pointer group">
              <div class="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-secondary group-hover:bg-primary group-hover:text-white transition-colors shrink-0">
                <span class="material-symbols-outlined text-xl" aria-hidden="true">security</span>
              </div>
              <div>
                <p class="text-xs font-bold text-primary">SDS (Safety Sheet)</p>
                <p class="text-[11px] text-on-surface-variant">ISO 11014 Zero-VOC Certification</p>
              </div>
            </button>
          </div>
        </section>

        <!-- Reviews Section -->
        <section id="pdp-reviews" class="px-4 sm:px-8 pt-10 flex flex-col gap-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#e4e0d8] pt-8">
            <div>
              <span class="font-label-sm text-xs uppercase tracking-wider text-secondary font-bold">Customer Feedback</span>
              <h2 class="font-headline-sm text-xl text-primary font-bold">Customer Reviews${prodReviews.length > 0 ? ` (${prodReviews.length})` : ''}</h2>
              <p class="text-[11px] text-on-surface-variant mt-0.5">Reviews &amp; feedback are limited to verified customers.</p>
            </div>
            <button id="pdp-write-review-btn" type="button" onclick="window.openReviewSheet('${esc(product.id)}')" class="self-start min-h-[44px] px-4 py-2 rounded-lg border border-primary text-primary text-xs font-bold hover:bg-surface-container-high cursor-pointer transition-colors">
              + Write a Review
            </button>
          </div>
          <div id="pdp-verified-buyer-notice" role="status" class="hidden p-3 rounded-xl bg-[#F5EFE2] border border-[#AB8B4F]/50 text-xs font-medium text-[#081D32]"></div>

          ${prodReviews.length > 0 ? `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              ${prodReviews.map(r => {
                const numericRating = Math.max(0.5, Math.min(5, Number(r.rating) || 5));
                const fullStars = Math.floor(numericRating);
                const hasHalf = (numericRating - fullStars) >= 0.5;
                const emptyStars = Math.max(0, 5 - fullStars - (hasHalf ? 1 : 0));
                return `
                <div class="ram-card p-4 flex flex-col gap-2 bg-white min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold text-primary truncate">${esc(r.author)}</span>
                    ${r.verified
                      ? `<span class="text-[11px] text-[#266b4e] font-semibold shrink-0">✓ Verified Purchase • ${esc(r.date)}</span>`
                      : `<span class="text-[11px] text-on-surface-variant font-medium shrink-0">Customer Review • ${esc(r.date)}</span>`
                    }
                  </div>
                  <div class="flex items-center gap-1.5 text-[#B18B45] text-xs" aria-label="${numericRating} out of 5 stars">
                    <span>${'★'.repeat(fullStars)}${hasHalf ? '⯨' : ''}${'☆'.repeat(emptyStars)}</span>
                    <span class="text-[11px] font-semibold text-primary font-spec-numeral">${numericRating.toFixed(1)}</span>
                  </div>
                  ${Array.isArray(r.tags) && r.tags.length > 0 ? `
                    <div class="flex flex-wrap gap-1.5">
                      ${r.tags.map(tag => `<span class="px-2 py-0.5 rounded-full bg-[#F5EFE2] border border-[#AB8B4F]/60 text-[10.5px] font-medium text-[#081D32]">${esc(tag)}</span>`).join('')}
                    </div>
                  ` : ''}
                  <p class="text-xs text-on-surface-variant leading-relaxed break-anywhere">${esc(r.text)}</p>
                  ${Array.isArray(r.photos) && r.photos.length > 0 ? `
                    <div class="flex items-center gap-2 pt-1 overflow-x-auto no-scrollbar">
                      ${r.photos.map((src, pIdx) => `<img src="${esc(src)}" alt="Customer review photo ${pIdx + 1}" class="w-14 h-14 rounded-lg object-cover border border-[#e4e0d8] shrink-0" loading="lazy">`).join('')}
                    </div>
                  ` : ''}
                </div>
              `;}).join('')}
            </div>
          ` : `
            <div class="p-6 rounded-2xl bg-surface-container-low border border-[#e4e0d8] text-center flex flex-col items-center gap-2">
              <p class="text-sm font-semibold text-primary">No customer reviews yet</p>
              <p class="text-xs text-on-surface-variant">Be the first customer to share your thoughts on this product.</p>
            </div>
          `}
        </section>

        <!-- Recently Viewed & Curated Recommendations -->
        <section class="px-4 sm:px-8 pt-8 flex flex-col gap-4">
          <div class="flex items-center justify-between border-t border-[#e4e0d8] pt-6">
            <div>
              <span class="font-label-sm text-xs uppercase tracking-wider text-[#9e3322] font-bold">Continue Exploring</span>
              <h2 class="font-headline-sm text-xl text-primary font-bold">Recently Viewed &amp; Curated For You</h2>
            </div>
            <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[44px] px-3 text-xs font-bold text-secondary hover:underline cursor-pointer">Full Catalogue →</button>
          </div>
          <div class="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-4">
            ${Store.getRecentlyViewedProducts(product.id, 4).map((p, idx) => renderProductCard(p, false, 4 + idx)).join('')}
          </div>
        </section>
      </div>

      <!-- Coordinated Floating Frosted Glass Purchase Dock (Mobile <1024px) & Preserved Desktop Action Bar (>=1024px) -->
      <aside id="pdp-purchase-dock" aria-label="Product Purchase Actions" class="vk-pdp-dock-wrapper fixed inset-x-0 z-40 px-3 lg:bottom-0 lg:px-8 lg:py-2.5 lg:block lg:bg-white/95 lg:backdrop-blur-md lg:border-t lg:border-[#e4e0d8] lg:shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pointer-events-none lg:pointer-events-auto flex justify-center">
        <div class="vk-frosted-purchase-dock pointer-events-auto w-full max-w-[450px] rounded-[24px] p-1.5 lg:p-0 lg:max-w-7xl lg:mx-auto lg:rounded-none lg:flex lg:items-center lg:justify-between lg:gap-6">
          
          <!-- Left: Product Context (Desktop >=1024px only, preserved identically) -->
          <div class="vk-pdp-desktop-context items-center gap-3 min-w-0 flex-1">
            ${activeImg ? `
              <img src="${esc(activeImg)}" alt="${esc(product.name)}" class="w-11 h-11 rounded-xl object-cover border border-[#e4e0d8] bg-surface-container shrink-0" loading="lazy">
            ` : ''}
            <div class="flex flex-col min-w-0">
              <span class="text-xs text-primary font-bold truncate max-w-xs md:max-w-sm">
                ${esc(product.name)}
              </span>
              <div class="flex items-baseline gap-1.5 flex-wrap">
                <span id="pdp-dock-desktop-price" class="font-spec-numeral text-sm font-bold text-primary">${formatINR(totalCtaPrice)}</span>
                ${discountPct > 0 ? `
                  <span id="pdp-dock-desktop-discount" class="text-[9.5px] text-emerald-700 font-bold bg-emerald-50 px-1 rounded border border-emerald-200">${discountPct}% off</span>
                ` : ''}
              </div>
            </div>
          </div>

          <!-- Right: Coordinated Dual Action Buttons (50/50 inside floating frosted pill on mobile, preserved on desktop) -->
          <div class="grid ${product.isCustomOrderPiece ? 'grid-cols-1' : 'grid-cols-2'} gap-1.5 sm:gap-2 lg:gap-3 w-full lg:w-auto lg:flex lg:items-center lg:justify-end">
            <!-- Add to Cart (Hidden for Custom Order pieces so Buy Now stays isolated from Bag) -->
            ${!product.isCustomOrderPiece ? `
            <button
              type="button"
              id="pdp-add-to-cart-btn"
              onclick="window.addPdpToCart({button: this})"
              ${product.inStock === false ? 'disabled' : ''}
              class="vk-bag-add w-full lg:min-w-[155px] lg:w-auto min-h-[48px] h-12 lg:h-[52px] px-3 lg:px-6 rounded-[18px] lg:rounded-2xl border border-[#031a38]/15 lg:border-[1.5px] lg:border-[#d8d4cb] bg-white/60 hover:bg-white/85 lg:bg-white lg:hover:bg-surface-container active:scale-[0.97] text-[#031a38] lg:text-[#1a1a1a] font-bold text-sm lg:text-base flex items-center justify-center transition-all cursor-pointer shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#031a38] focus-visible:ring-offset-1 ${product.inStock === false ? 'opacity-50 cursor-not-allowed' : ''}"
            >
              <span id="pdp-cta-label" class="whitespace-nowrap">${product.inStock === false ? 'Out of Stock' : 'Add to Bag'}</span>
            </button>
            ` : ''}

            <!-- Buy Now with Dynamic Price (Solid, high-contrast primary brand action) -->
            <button
              type="button"
              id="pdp-buy-now-btn"
              onclick="window.buyNowPdp()"
              ${product.inStock === false ? 'disabled' : ''}
              class="w-full lg:min-w-[165px] lg:w-auto min-h-[48px] h-12 lg:h-[52px] px-3 lg:px-6 rounded-[18px] lg:rounded-2xl bg-[#9e3322] hover:bg-[#852a1b] active:scale-[0.97] text-white font-bold flex flex-col items-center justify-center transition-all cursor-pointer shadow-sm leading-tight py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#031a38] focus-visible:ring-offset-2 ${product.inStock === false ? 'opacity-50 cursor-not-allowed' : ''}"
            >
              <span class="text-sm lg:text-base font-bold leading-none">${product.inStock === false ? 'Unavailable' : 'Buy Now'}</span>
              ${product.inStock !== false ? `
                <span id="pdp-buy-now-price" class="text-[11.5px] lg:text-[13px] font-semibold text-[#ffe4de] leading-none mt-1 font-spec-numeral">at ${formatINR(totalCtaPrice)}</span>
              ` : ''}
            </button>
          </div>

        </div>
      </aside>
    `;
  }

  // =========================================================================
  // 4. SOCIAL COMMERCE HUB (@resin.art.memories)
  // =========================================================================
  function renderSocialView() {
    const posts = Store.getSocialPosts();
    const filtered = AppState.socialTagFilter === 'all'
      ? posts
      : posts.filter(p => p.tag === AppState.socialTagFilter);

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-6 sm:pt-4 gap-5">
        <!-- Back Navigation Button -->
        <div class="flex items-center">
          <button type="button" onclick="window.handleBackButton('home')" aria-label="Go back to previous page" class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/80 hover:text-primary min-h-[44px] py-1 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer w-fit">
            <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_back</span>
            <span>Back to Discover</span>
          </button>
        </div>

        <!-- Official Instagram Profile Header Card -->
        <div class="ram-card p-5 sm:p-6 !bg-[#031a38] bg-gradient-to-r from-[#031a38] via-[#1b2f4e] to-[#2c1e21] text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div class="story-ring w-20 h-20 sm:w-24 sm:h-24 shrink-0">
              <img src="${esc(Store.IMAGES.logoVistara)}" alt="@resin.art.memories" class="w-full h-full rounded-full object-cover border-2 border-[#031a38]">
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h1 class="font-headline-sm text-xl sm:text-2xl font-bold tracking-tight">@resin.art.memories</h1>
                <span class="px-2.5 py-0.5 rounded-full bg-[#9e3322] text-white text-[10px] font-bold uppercase whitespace-nowrap">Verified Official Storefront</span>
              </div>
              <p class="text-xs sm:text-sm text-white/90 mt-1.5 max-w-xl leading-relaxed">
                🌹 Preserving Wedding Varmalas, Anniversary Roses &amp; Intimate Memories in Museum-Grade Crystal Resin • Powered by Vistāra Krafts Optical Formulations
              </p>
              <div class="flex flex-wrap items-center gap-4 sm:gap-5 mt-3 font-spec-numeral text-xs">
                <span><strong>642</strong> Creations</span>
                <span><strong>48.9K</strong> Patrons</span>
                <span><strong>100%</strong> Custom Hand-Poured</span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            <a href="https://www.instagram.com/resin.art.memories?utm_source=qr" target="_blank" rel="noopener noreferrer" class="flex-1 md:flex-initial min-h-[48px] px-4 py-2.5 rounded-xl bg-[#9e3322] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm whitespace-nowrap">
              <span class="material-symbols-outlined text-base" aria-hidden="true">open_in_new</span>
              <span>Follow on Instagram</span>
            </a>
            <button type="button" onclick="window.openShareMemoryModal()" class="flex-1 md:flex-initial min-h-[48px] px-4 py-2.5 rounded-xl bg-white text-primary text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
              <span class="material-symbols-outlined text-base text-[#9e3322]" aria-hidden="true">add_a_photo</span>
              <span>Post Your Memory</span>
            </button>
          </div>
        </div>

        <!-- Filter Pills -->
        <div class="flex items-center justify-between flex-wrap gap-2">
          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 max-w-full">
            ${[
              { id: 'all', label: 'All Feed Posts' },
              { id: 'BridalVarmala', label: '#BridalVarmala' },
              { id: 'OceanArt', label: '#OceanArt' },
              { id: 'ResinFormulas', label: '#ResinFormulas' },
              { id: 'ClientLove', label: '#ClientLove' }
            ].map(t => `
              <button type="button" onclick="window.setSocialTagFilter('${t.id}')" class="min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${AppState.socialTagFilter === t.id ? 'bg-primary text-white shadow-xs' : 'bg-surface-container-high text-primary hover:bg-secondary-container/50'}">
                ${esc(t.label)}
              </button>
            `).join('')}
          </div>
          <span class="text-xs text-on-surface-variant font-spec-numeral shrink-0">${filtered.length} Shoppable Posts</span>
        </div>

        <!-- Social Feed Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          ${filtered.map(post => {
            const tagged = Store.getProductById(post.productId);
            return `
              <article class="ram-card overflow-hidden flex flex-col justify-between bg-white min-w-0">
                <div>
                  <div class="p-3.5 flex items-center justify-between border-b border-surface-container">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <img src="${esc(post.avatar)}" alt="${esc(post.authorName)}" class="w-9 h-9 rounded-full object-cover ring-2 ring-[#9e3322] shrink-0">
                      <div class="min-w-0">
                        <p class="text-xs font-bold text-primary truncate">${esc(post.authorName)}</p>
                        <p class="text-[11px] text-on-surface-variant truncate">${esc(post.handle)} • ${esc(post.timeAgo)}</p>
                      </div>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary text-[10px] font-bold shrink-0">#${esc(post.tag)}</span>
                  </div>

                  <div class="relative aspect-square bg-surface-container overflow-hidden group" ondblclick="window.handleSocialLike('${esc(post.id)}')">
                    <img src="${esc(post.image)}" alt="${esc(post.caption)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
                    <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white text-[10px] font-semibold">${esc(post.badge)}</span>
                  </div>

                  <div class="p-4 flex flex-col gap-2.5 min-w-0">
                    <div class="flex items-center justify-between">
                      <div class="flex items-center gap-3">
                        <button type="button" onclick="window.handleSocialLike('${esc(post.id)}')" class="min-h-[44px] px-2 flex items-center gap-1 text-xs font-bold ${post.liked ? 'text-[#9e3322]' : 'text-primary'} cursor-pointer">
                          <span class="material-symbols-outlined text-xl ${post.liked ? 'animate-heart-pop' : ''}" style="font-variation-settings: 'FILL' ${post.liked ? 1 : 0};" aria-hidden="true">favorite</span>
                          <span class="font-spec-numeral">${post.likes.toLocaleString('en-IN')}</span>
                        </button>
                        <span class="flex items-center gap-1 text-xs text-on-surface-variant font-spec-numeral">
                          <span class="material-symbols-outlined text-lg" aria-hidden="true">chat_bubble</span>
                          ${(post.comments || []).length}
                        </span>
                      </div>
                      <button type="button" onclick="window.handleSocialSave('${esc(post.id)}')" class="min-h-[44px] px-2 text-xs font-semibold flex items-center gap-1 ${post.saved ? 'text-secondary' : 'text-on-surface-variant'} cursor-pointer">
                        <span class="material-symbols-outlined text-lg" style="font-variation-settings: 'FILL' ${post.saved ? 1 : 0};" aria-hidden="true">bookmark</span>
                        <span>${post.saved ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>

                    <p class="text-xs text-on-surface leading-relaxed break-anywhere">${esc(post.caption)}</p>

                    <!-- Comments List -->
                    <div class="pt-2 border-t border-surface-container flex flex-col gap-1.5 max-h-28 overflow-y-auto">
                      ${(post.comments || []).map(c => `
                        <p class="text-[11px] text-on-surface-variant break-anywhere"><strong class="text-primary">${esc(c.user)}</strong> ${esc(c.text)}</p>
                      `).join('')}
                    </div>

                    <!-- Add Comment Input -->
                    <form novalidate class="flex gap-1.5 pt-1" onsubmit="event.preventDefault(); window.handleSocialComment('${esc(post.id)}', this);">
                      <input type="text" name="commentText" required aria-label="Add a comment for @resin.art.memories" placeholder="Add a comment for @resin.art.memories..." class="min-w-0 flex-1 h-12 px-3 rounded-lg bg-surface-container-low border border-[#e4e0d8] text-xs text-primary">
                      <button type="submit" class="px-4 h-12 rounded-lg bg-primary text-white text-xs font-semibold shrink-0 cursor-pointer">Post</button>
                    </form>
                  </div>
                </div>

                <!-- Tagged Shoppable Product Strip -->
                ${tagged ? `
                  <div class="p-3 bg-[#fdf6f3] border-t border-[#e4e0d8] flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5 min-w-0 cursor-pointer" onclick="window.navigateTo('product', '${esc(tagged.id)}')">
                      <img src="${esc(tagged.image)}" alt="${esc(tagged.shortName)}" class="w-10 h-10 rounded-lg object-cover shrink-0 border border-[#e4e0d8]">
                      <div class="min-w-0">
                        <span class="text-[10px] uppercase tracking-wider text-[#9e3322] font-bold block">Tagged in Reel</span>
                        <p class="text-xs font-bold text-primary truncate">${esc(tagged.shortName)}</p>
                        <p class="font-spec-numeral text-xs font-bold text-secondary">${formatINR(tagged.price)}</p>
                      </div>
                    </div>
                    <button type="button" onclick="window.handleQuickAdd(this, '${esc(tagged.id)}')" class="vk-bag-add min-h-[44px] px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold shrink-0 cursor-pointer">
                      Add to Bag
                    </button>
                  </div>
                ` : ''}
              </article>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderCustomStickyActionBar(b, totalCustomPrice) {
    return `
      ${b.step > 1 ? `
        <button type="button" onclick="window.customBuilderPrevStep()" class="min-h-[44px] px-4 py-2 rounded-xl border border-[#e4e0d8] hover:bg-surface-container text-xs font-bold text-primary flex items-center gap-1.5 transition-colors cursor-pointer shrink-0">
          <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
          <span>Back</span>
        </button>
      ` : '<div></div>'}

      <div class="flex items-center gap-3 ml-auto">
        ${b.step >= 4 ? `
          <div class="text-right">
            <span class="text-[10px] text-on-surface-variant block uppercase tracking-wider font-semibold">Running Total</span>
            <span class="font-spec-numeral text-base sm:text-lg font-bold text-primary">${formatINR(totalCustomPrice)}</span>
          </div>
        ` : ''}

        ${b.step < 6 ? `
          <button type="button" onclick="window.customBuilderNextStep()" class="btn-shimmer min-h-[44px] px-6 py-2 rounded-xl bg-primary hover:opacity-95 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-sm">
            <span>Next</span>
            <span class="material-symbols-outlined text-base" aria-hidden="true">arrow_forward</span>
          </button>
        ` : `
          <button type="button" onclick="window.addCustomCommissionToCart()" class="btn-shimmer min-h-[44px] px-7 py-2.5 rounded-xl bg-[#9e3322] hover:opacity-95 text-white text-xs font-bold flex items-center gap-2 cursor-pointer shadow-md">
            <span class="material-symbols-outlined text-base" aria-hidden="true">shopping_bag</span>
            <span>Add to bag</span>
          </button>
        `}
      </div>
    `;
  }

  // =========================================================================
  // 5. CUSTOM MEMORY PRESERVATION GUIDED FLOW (1-QUESTION-AT-A-TIME JOURNEY)
  // =========================================================================
  window.loadCustomStudioPieces = async function (force = false) {
    if (AppState.studioLoading && !force) return;
    AppState.studioLoading = true;
    AppState.studioError = null;
    if (AppState.currentRoute === 'custom-studio') {
      renderActiveView({ preserveScroll: true });
    }
    try {
      if (Store && typeof Store.fetchStudioPieces === 'function') {
        const list = await Store.fetchStudioPieces();
        AppState.studioPieces = Array.isArray(list) ? list : [];
        if (AppState.selectedStudioPieceId && !AppState.studioPieces.some(p => p.id === AppState.selectedStudioPieceId)) {
          AppState.selectedStudioPieceId = '';
        }
        if (!AppState.selectedStudioPieceId && AppState.studioPieces.length > 0) {
          AppState.selectedStudioPieceId = AppState.studioPieces[0].id;
        }
      }
      if (Store && typeof Store.fetchMyStudioRequests === 'function') {
        Store.fetchMyStudioRequests().then((reqs) => {
          if (Array.isArray(reqs)) {
            AppState.myStudioRequests = reqs;
            if (AppState.currentRoute === 'custom-studio') {
              renderActiveView({ preserveScroll: true });
            }
          }
        }).catch(() => {});
      }
    } catch (err) {
      AppState.studioError = (err && err.message) ? String(err.message) : 'Unable to load Custom Studio pieces.';
    } finally {
      AppState.studioLoading = false;
      AppState.studioLoadedOnce = true;
      if (AppState.currentRoute === 'custom-studio') {
        renderActiveView({ preserveScroll: true });
      }
    }
  };

  window.setStudioCategory = function (cat) {
    AppState.studioCategory = cat || 'all';
    if (AppState.currentRoute === 'custom-studio') {
      renderActiveView({ preserveScroll: true });
    }
  };

  window.selectStudioPiece = function (pieceId, openRequestModal = false) {
    if (AppState.selectedStudioPieceId !== pieceId) {
      AppState.selectedStudioPieceId = pieceId || '';
      AppState.studioRequestIdemKey = '';
      AppState.studioRequestSubmitted = null;
      AppState.studioRequestError = '';
    }
    if (openRequestModal) {
      window.openStudioRequestModal('piece', pieceId);
      return;
    }
    if (AppState.currentRoute === 'custom-studio') {
      renderActiveView({ preserveScroll: true });
    }
  };

  window.openStudioRequestModal = function (mode = 'piece', pieceId = null) {
    const resolvedPieceId = pieceId || AppState.selectedStudioPieceId || (AppState.studioPieces[0] && AppState.studioPieces[0].id) || '';
    if (mode === 'piece' && resolvedPieceId) {
      AppState.selectedStudioPieceId = resolvedPieceId;
    }
    AppState.studioRequestMode = mode === 'general' ? 'general' : 'piece';
    AppState.studioRequestModalOpen = true;
    AppState.studioRequestError = '';
    AppState.studioRequestSubmitted = null;
    AppState.studioRequestPhotos = [];
    AppState.studioPhotoUploading = false;
    AppState.studioRequestIdemKey = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
      ? `sreq_${crypto.randomUUID()}`
      : `sreq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    if (AppState.currentRoute === 'custom-studio') {
      renderActiveView({ preserveScroll: true });
    }
  };

  function getStudioPrefillUser() {
    const auth = (Store && typeof Store.getAuthSession === 'function' && Store.getAuthSession()) || {};
    const profile = (Store && typeof Store.getPatronProfile === 'function' && Store.getPatronProfile()) || {};
    const draft = (Store && typeof Store.getCheckoutDraft === 'function' && Store.getCheckoutDraft()) || {};
    const addr = (auth.address || profile.defaultAddress || profile.address || draft.address || '').trim();
    const pinMatch = addr.match(/\b([1-9][0-9]{5})\b/);
    const pin = (auth.pincode || profile.pincode || draft.pincode || (pinMatch ? pinMatch[1] : '') || '').trim();
    const rawName = (auth.name && auth.name !== 'Vistāra Studio Guest' ? auth.name : '') ||
                    (profile.name && profile.name !== 'Vistāra Studio Guest' ? profile.name : '') ||
                    draft.name || '';
    const phone = (auth.phone || profile.phone || draft.phone || '').replace(/\D/g, '').slice(-10);
    const email = (auth.email || profile.email || '').trim();
    const isSignedIn = Boolean(Store && typeof Store.isAuthenticated === 'function' && Store.isAuthenticated());
    return { name: rawName, phone, email, address: addr, pincode: pin, isSignedIn };
  }

  function compressStudioFileToWebp(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read selected file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Unsupported image format.'));
        img.onload = () => {
          const maxDim = 1080;
          let w = img.width || 800;
          let h = img.height || 800;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/webp', 0.82);
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  window.handleStudioPhotoFiles = async function (ev) {
    const files = Array.from(ev?.target?.files || []).slice(0, 4 - (AppState.studioRequestPhotos?.length || 0));
    if (!files.length) return;
    AppState.studioPhotoUploading = true;
    const statusEl = document.getElementById('studio-upload-status');
    if (statusEl) statusEl.textContent = 'Uploading photo(s)...';
    try {
      for (const f of files) {
        const webpData = await compressStudioFileToWebp(f);
        if (Store && typeof Store.uploadStudioReferencePhoto === 'function') {
          const url = await Store.uploadStudioReferencePhoto(webpData);
          AppState.studioRequestPhotos = [...(AppState.studioRequestPhotos || []), url].slice(0, 4);
        }
      }
    } catch (err) {
      showStudioFormError((err && err.message) ? String(err.message) : 'Photo upload failed.');
    } finally {
      AppState.studioPhotoUploading = false;
      const strip = document.getElementById('studio-photo-preview-strip');
      if (strip) {
        strip.innerHTML = (AppState.studioRequestPhotos || []).map((u, idx) => `
          <div class="relative w-12 h-12 rounded-lg overflow-hidden border border-[#e4e0d8] shrink-0">
            <img src="${esc(u)}" alt="Ref ${idx + 1}" class="w-full h-full object-cover">
            <button type="button" onclick="window.removeStudioRequestPhoto(${idx})" aria-label="Remove photo" class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black/75 text-white text-[10px] flex items-center justify-center cursor-pointer">×</button>
          </div>
        `).join('');
      }
      if (statusEl) statusEl.textContent = (AppState.studioRequestPhotos?.length || 0) >= 4 ? 'Max 4 photos attached' : 'Add reference photos (optional)';
      if (ev?.target) ev.target.value = '';
    }
  };

  window.removeStudioRequestPhoto = function (idx) {
    AppState.studioRequestPhotos = (AppState.studioRequestPhotos || []).filter((_, i) => i !== idx);
    const strip = document.getElementById('studio-photo-preview-strip');
    if (strip) {
      strip.innerHTML = AppState.studioRequestPhotos.map((u, i) => `
        <div class="relative w-12 h-12 rounded-lg overflow-hidden border border-[#e4e0d8] shrink-0">
          <img src="${esc(u)}" alt="Ref ${i + 1}" class="w-full h-full object-cover">
          <button type="button" onclick="window.removeStudioRequestPhoto(${i})" aria-label="Remove photo" class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black/75 text-white text-[10px] flex items-center justify-center cursor-pointer">×</button>
        </div>
      `).join('');
    }
  };

  window.openStudioCheckout = function (requestIdOrObj) {
    const req = (requestIdOrObj && typeof requestIdOrObj === 'object')
      ? requestIdOrObj
      : (AppState.studioRequestSubmitted && AppState.studioRequestSubmitted.id === requestIdOrObj
          ? AppState.studioRequestSubmitted
          : (AppState.myStudioRequests || []).find(r => r.id === requestIdOrObj || r.requestNumber === requestIdOrObj));
    if (!req) {
      window.showToast('Enquiry Not Found', 'Please refresh Custom Studio and try again.');
      return;
    }
    AppState.studioRequestModalOpen = false;
    AppState.checkoutMode = 'custom_studio';
    AppState.checkoutStudioRequest = req;
    window.openCheckoutModal({ mode: 'custom_studio', studioRequest: req });
  };

  window.closeStudioRequestModal = function () {
    AppState.studioRequestModalOpen = false;
    AppState.studioRequestError = '';
    if (AppState.currentRoute === 'custom-studio') {
      renderActiveView({ preserveScroll: true });
    }
  };

  function showStudioFormError(msg) {
    AppState.studioRequestError = msg;
    const errEl = document.getElementById('studio-req-error');
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
      errEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      renderActiveView({ preserveScroll: true });
    }
  }

  window.submitStudioEnquiryForm = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (AppState.studioRequestSubmitting) return;
    if (AppState.studioPhotoUploading) {
      showStudioFormError('Uploading reference photo(s)... please wait a second and submit.');
      return;
    }

    const form = document.getElementById('studio-request-form');
    if (!form) return;
    const customerName = String(form.querySelector('#studio-req-name')?.value || '').trim();
    const phone = String(form.querySelector('#studio-req-phone')?.value || '').replace(/\D/g, '').slice(-10);
    const customerEmail = String(form.querySelector('#studio-req-email')?.value || '').trim();
    const shippingAddress = String(form.querySelector('#studio-req-address')?.value || '').trim();
    const pincode = String(form.querySelector('#studio-req-pincode')?.value || '').replace(/\D/g, '').slice(0, 6);
    const notes = String(form.querySelector('#studio-req-notes')?.value || '').trim();
    const mode = AppState.studioRequestMode === 'general' ? 'general' : 'piece';

    if (!customerName || customerName.length < 2) {
      showStudioFormError('Please enter your name (minimum 2 characters).');
      return;
    }
    if (!phone || phone.length !== 10) {
      showStudioFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (pincode && !/^[1-9][0-9]{5}$/.test(pincode)) {
      showStudioFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    const piece = AppState.studioPieces.find(p => p.id === AppState.selectedStudioPieceId) || null;
    const configuredValues = {};
    if (mode === 'piece' && piece && Array.isArray(piece.specFields)) {
      for (const f of piece.specFields) {
        const el = form.querySelector(`[data-studio-spec-id="${f.id}"]`);
        const val = String(el ? el.value : '').trim();
        if (f.required && !val) {
          showStudioFormError(`Please provide "${f.label}".`);
          return;
        }
        if (val) configuredValues[f.id] = val;
      }
    } else if (mode === 'general' && (!notes || notes.length < 5)) {
      showStudioFormError('Please describe the custom piece or keepsake you want.');
      return;
    }

    if (!AppState.studioRequestIdemKey) {
      AppState.studioRequestIdemKey = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        ? `sreq_${crypto.randomUUID()}`
        : `sreq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    }

    AppState.studioRequestSubmitting = true;
    AppState.studioRequestError = '';
    const errEl = document.getElementById('studio-req-error');
    if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
    const btn = document.getElementById('studio-req-submit-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }

    try {
      const payload = {
        requestType: mode,
        pieceId: mode === 'piece' && piece ? piece.id : null,
        customerName,
        phone,
        customerEmail,
        shippingAddress,
        pincode,
        configuredValues,
        notes,
        referencePhotos: Array.isArray(AppState.studioRequestPhotos) ? AppState.studioRequestPhotos : [],
        category: mode === 'general' ? (form.querySelector('#studio-req-category')?.value || 'General Enquiry') : (piece?.category || ''),
        idempotencyKey: AppState.studioRequestIdemKey
      };
      const res = await Store.submitStudioRequest(payload);
      const savedReq = res.request || { requestNumber: 'REQ-SUBMITTED', pieceSnapshot: piece || {} };
      AppState.studioRequestSubmitted = savedReq;
      AppState.myStudioRequests = [savedReq, ...(AppState.myStudioRequests || []).filter(r => r.id !== savedReq.id)];
      if (Store && typeof Store.saveCheckoutDraft === 'function') {
        Store.saveCheckoutDraft({ name: customerName, phone, address: shippingAddress, pincode });
      }
      AppState.studioRequestIdemKey = '';
    } catch (err) {
      AppState.studioRequestError = (err && err.message) ? String(err.message) : 'Failed to submit enquiry. Please retry.';
    } finally {
      AppState.studioRequestSubmitting = false;
      if (AppState.currentRoute === 'custom-studio') {
        renderActiveView({ preserveScroll: true });
      }
    }
  };

  function renderStudioRequestModalHtml(selectedPiece) {
    if (!AppState.studioRequestModalOpen) return '';
    const mode = AppState.studioRequestMode === 'general' ? 'general' : 'piece';
    const submitted = AppState.studioRequestSubmitted;
    const piece = selectedPiece || null;
    const prefill = getStudioPrefillUser();
    const submittedPrice = submitted
      ? (Number(submitted.quotedPrice || 0) > 0 ? Number(submitted.quotedPrice) : Number(submitted.pieceSnapshot?.basePrice || 0))
      : 0;
    const modalTitle = submitted
      ? 'Enquiry Saved'
      : mode === 'general'
      ? 'Send a General Enquiry'
      : (piece ? `Request: ${piece.title}` : 'Request Custom Piece');

    return `
      <div id="custom-studio-request-modal" class="fixed inset-0 z-[99999] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4" onclick="if(event.target===this)window.closeStudioRequestModal()">
        <div class="bg-[#faf8f5] border border-[#e4e0d8] rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-4 py-3 bg-white border-b border-[#e4e0d8] flex items-center justify-between gap-2 shrink-0">
            <div class="min-w-0">
              <span class="text-[10px] font-bold uppercase tracking-wider text-[#9e3322] block">Custom Studio Enquiry</span>
              <h2 class="font-serif text-base sm:text-lg font-bold text-primary leading-tight truncate">${esc(modalTitle)}</h2>
            </div>
            <button type="button" onclick="window.closeStudioRequestModal()" aria-label="Close request form" class="w-8 h-8 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary flex items-center justify-center cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-lg" aria-hidden="true">close</span>
            </button>
          </div>

          ${submitted ? `
            <div class="p-4 space-y-3 overflow-y-auto flex-1">
              <div class="flex items-center gap-3 p-3 rounded-2xl bg-[#f0f7f3] border border-[#266b4e]/25">
                <span class="material-symbols-outlined text-2xl text-[#266b4e] shrink-0" aria-hidden="true">check_circle</span>
                <div class="min-w-0">
                  <p class="font-mono text-xs font-bold text-[#9e3322]">#${esc(submitted.requestNumber || '')}</p>
                  <h3 class="font-serif text-base font-bold text-primary leading-snug">Thank you! Your details are saved.</h3>
                </div>
              </div>

              <!-- Uploaded Customer & Specification Summary -->
              <div class="p-3 rounded-2xl bg-white border border-[#e4e0d8] space-y-2 text-xs">
                <div class="flex items-center justify-between border-b border-[#f0ece3] pb-1.5">
                  <span class="font-bold text-primary">${esc(submitted.customerName || '')}</span>
                  <span class="font-mono text-on-surface-variant">${esc(submitted.phone || '')}</span>
                </div>
                ${submitted.customerEmail ? `<p class="text-[11px] text-on-surface-variant">${esc(submitted.customerEmail)}</p>` : ''}
                ${submitted.shippingAddress ? `<p class="text-[11px] text-primary/90">${esc(submitted.shippingAddress)}${submitted.pincode ? ` - ${esc(submitted.pincode)}` : ''}</p>` : ''}
                ${Object.keys(submitted.configuredValues || {}).length > 0 ? `
                  <div class="flex flex-wrap gap-1.5 pt-1">
                    ${Object.entries(submitted.configuredValues).map(([k, v]) => `
                      <span class="px-2 py-0.5 rounded-lg bg-[#faf8f5] border border-[#e4e0d8] text-[11px]">
                        <strong class="text-on-surface-variant font-medium">${esc(k)}:</strong> ${esc(v)}
                      </span>
                    `).join('')}
                  </div>
                ` : ''}
                ${submitted.notes ? `<p class="text-[11px] text-on-surface-variant bg-[#faf8f5] p-2 rounded-xl">${esc(submitted.notes)}</p>` : ''}
                ${Array.isArray(submitted.referencePhotos) && submitted.referencePhotos.length > 0 ? `
                  <div class="flex items-center gap-1.5 pt-1 overflow-x-auto">
                    ${submitted.referencePhotos.map((u, idx) => `<img src="${esc(u)}" alt="Uploaded ${idx + 1}" class="w-12 h-12 rounded-lg object-cover border border-[#e4e0d8] shrink-0">`).join('')}
                  </div>
                ` : ''}
              </div>

              ${submittedPrice > 0 ? `
                <div class="p-3 rounded-2xl bg-white border border-[#cda851]/45 flex items-center justify-between gap-3">
                  <div>
                    <span class="text-[10px] font-bold uppercase tracking-wider text-[#9e3322] block">Studio Price</span>
                    <span class="font-spec-numeral text-lg font-bold text-primary">${formatINR(submittedPrice)}</span>
                    <span class="text-[10px] text-on-surface-variant block">${submittedPrice >= 999 ? 'Free delivery included' : '+ ₹99 shipping at checkout'}</span>
                  </div>
                  <button type="button" id="studio-proceed-checkout-btn" onclick="window.openStudioCheckout('${esc(submitted.id)}')" class="min-h-[42px] px-4 rounded-xl bg-[#9e3322] hover:opacity-95 text-white text-xs font-bold shadow-sm cursor-pointer shrink-0">
                    Proceed to Checkout • ${formatINR(submittedPrice)}
                  </button>
                </div>
              ` : `
                <div class="p-3 rounded-xl bg-white border border-[#e4e0d8] text-[11px] text-on-surface-variant">
                  Our Guwahati studio team will review your request and set your custom quote price — once quoted, Checkout appears here &amp; under <strong>Custom Studio</strong>.
                </div>
              `}
            </div>
            <div class="px-4 py-3 bg-white border-t border-[#e4e0d8] shrink-0">
              <button type="button" onclick="window.closeStudioRequestModal()" class="w-full min-h-[42px] rounded-xl bg-primary text-white text-xs font-bold cursor-pointer">
                Back to Custom Studio
              </button>
            </div>
          ` : `
            <form id="studio-request-form" novalidate onsubmit="window.submitStudioEnquiryForm(event)" class="flex-1 flex flex-col min-h-0">
              <div class="p-3.5 space-y-2.5 overflow-y-auto flex-1">
                ${mode === 'piece' && piece ? `
                  <div class="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white border border-[#e4e0d8]">
                    <div class="flex items-center gap-2.5 min-w-0">
                      ${piece.photos && piece.photos[0]
                        ? `<img src="${esc(piece.photos[0])}" alt="${esc(piece.title)}" class="w-11 h-11 rounded-lg object-cover shrink-0 border border-[#e4e0d8]">`
                        : `<div class="w-11 h-11 rounded-lg bg-[#f3efe7] shrink-0"></div>`}
                      <div class="min-w-0">
                        <p class="font-serif font-bold text-sm text-primary truncate">${esc(piece.title)}</p>
                        <p class="text-[10.5px] text-on-surface-variant truncate">${esc(piece.category)}</p>
                      </div>
                    </div>
                    ${Number(piece.basePrice || 0) > 0
                      ? `<span class="font-spec-numeral text-xs font-bold text-[#9e3322] shrink-0">${formatINR(piece.basePrice)}</span>`
                      : `<span class="text-[10px] font-semibold text-on-surface-variant shrink-0">Quote</span>`}
                  </div>
                ` : ''}

                <div id="studio-req-error" class="${AppState.studioRequestError ? '' : 'hidden '}p-2.5 rounded-xl bg-[#fff1f2] border border-[#fecdd3] text-xs font-semibold text-[#9e3322]">
                  ${esc(AppState.studioRequestError || '')}
                </div>

                ${mode === 'piece' && piece && Array.isArray(piece.specFields) && piece.specFields.length > 0 ? `
                  <div class="space-y-2 p-2.5 rounded-xl bg-white border border-[#e4e0d8]">
                    ${piece.specFields.map(f => `
                      <div>
                        <label for="studio-spec-${esc(f.id)}" class="block text-[11px] font-semibold text-primary mb-0.5">
                          ${esc(f.label)}${f.required ? ' <span class="text-[#9e3322]">*</span>' : ''}
                        </label>
                        ${f.type === 'select' && Array.isArray(f.options) && f.options.length > 0 ? `
                          <select id="studio-spec-${esc(f.id)}" data-studio-spec-id="${esc(f.id)}" class="w-full h-9 px-2.5 rounded-lg bg-[#faf8f5] border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                            <option value="">Select ${esc(f.label)}</option>
                            ${f.options.map(opt => `<option value="${esc(opt)}">${esc(opt)}</option>`).join('')}
                          </select>
                        ` : f.type === 'textarea' ? `
                          <textarea id="studio-spec-${esc(f.id)}" data-studio-spec-id="${esc(f.id)}" rows="2" placeholder="${esc((f.placeholder || f.label).slice(0, 38))}" class="w-full p-2 rounded-lg bg-[#faf8f5] border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary"></textarea>
                        ` : `
                          <input id="studio-spec-${esc(f.id)}" data-studio-spec-id="${esc(f.id)}" type="text" placeholder="${esc((f.placeholder || f.label).slice(0, 38))}" class="w-full h-9 px-2.5 rounded-lg bg-[#faf8f5] border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                        `}
                      </div>
                    `).join('')}
                  </div>
                ` : ''}

                ${mode === 'general' ? `
                  <div>
                    <label for="studio-req-category" class="block text-[11px] font-semibold text-primary mb-0.5">Category</label>
                    <select id="studio-req-category" class="w-full h-9 px-2.5 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                      <option value="Varmala Frames">Wedding Garland / Varmala Preservation</option>
                      <option value="Baby Keepsakes">Baby Keepsakes</option>
                      <option value="Custom Commissions">Bespoke Resin Gift / Decor</option>
                      <option value="General Enquiry">General Consultation</option>
                    </select>
                  </div>
                ` : ''}

                <!-- Prefilled Customer Contact & Address (matches Checkout) -->
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label for="studio-req-name" class="block text-[11px] font-semibold text-primary mb-0.5">Name <span class="text-[#9e3322]">*</span></label>
                    <input id="studio-req-name" type="text" value="${esc(prefill.name)}" placeholder="Full name" class="w-full h-9 px-2.5 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                  </div>
                  <div>
                    <label for="studio-req-phone" class="block text-[11px] font-semibold text-primary mb-0.5">WhatsApp / Phone <span class="text-[#9e3322]">*</span></label>
                    <input id="studio-req-phone" type="tel" inputmode="numeric" value="${esc(prefill.phone)}" placeholder="10-digit mobile" class="w-full h-9 px-2.5 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                  </div>
                </div>

                <div class="grid grid-cols-3 gap-2">
                  <div class="col-span-2">
                    <label for="studio-req-address" class="block text-[11px] font-semibold text-primary mb-0.5">Delivery Address</label>
                    <input id="studio-req-address" type="text" value="${esc(prefill.address)}" placeholder="House, street, city" class="w-full h-9 px-2.5 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                  </div>
                  <div>
                    <label for="studio-req-pincode" class="block text-[11px] font-semibold text-primary mb-0.5">PIN Code</label>
                    <input id="studio-req-pincode" type="text" inputmode="numeric" maxlength="6" value="${esc(prefill.pincode)}" placeholder="6-digit PIN" class="w-full h-9 px-2.5 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label for="studio-req-email" class="block text-[11px] font-semibold text-primary mb-0.5">Email</label>
                    <input id="studio-req-email" type="email" value="${esc(prefill.email)}" placeholder="you@email.com" class="w-full h-9 px-2.5 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary">
                  </div>
                  <div>
                    <label class="block text-[11px] font-semibold text-primary mb-0.5">Reference Photos</label>
                    <label class="w-full h-9 px-2.5 rounded-lg bg-white border border-dashed border-[#cda851] text-[11px] font-semibold text-primary flex items-center justify-center gap-1 cursor-pointer hover:bg-[#faf8f5]">
                      <span class="material-symbols-outlined text-sm text-[#9e3322]" aria-hidden="true">add_photo_alternate</span>
                      <span id="studio-upload-status" class="truncate">Upload images</span>
                      <input id="studio-req-photos-input" type="file" accept="image/*" multiple class="hidden" onchange="window.handleStudioPhotoFiles(event)">
                    </label>
                  </div>
                </div>

                <div id="studio-photo-preview-strip" class="flex items-center gap-2 overflow-x-auto empty:hidden">
                  ${(AppState.studioRequestPhotos || []).map((u, idx) => `
                    <div class="relative w-12 h-12 rounded-lg overflow-hidden border border-[#e4e0d8] shrink-0">
                      <img src="${esc(u)}" alt="Ref ${idx + 1}" class="w-full h-full object-cover">
                      <button type="button" onclick="window.removeStudioRequestPhoto(${idx})" aria-label="Remove photo" class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black/75 text-white text-[10px] flex items-center justify-center cursor-pointer">×</button>
                    </div>
                  `).join('')}
                </div>

                <div>
                  <label for="studio-req-notes" class="block text-[11px] font-semibold text-primary mb-0.5">
                    ${mode === 'general' ? 'Describe your custom keepsake <span class="text-[#9e3322]">*</span>' : 'Notes (optional)'}
                  </label>
                  <textarea id="studio-req-notes" rows="2" placeholder="Event date, colours or special notes..." class="w-full p-2 rounded-lg bg-white border border-[#e4e0d8] text-xs text-primary focus:outline-none focus:border-primary"></textarea>
                </div>
              </div>

              <!-- Sticky Always-Visible Submit Footer -->
              <div class="px-4 py-3 bg-white border-t border-[#e4e0d8] shrink-0">
                <button id="studio-req-submit-btn" type="submit" ${AppState.studioRequestSubmitting ? 'disabled' : ''} class="w-full min-h-[44px] rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all active:scale-95 disabled:opacity-60">
                  ${AppState.studioRequestSubmitting ? 'Submitting Enquiry...' : 'Submit Studio Enquiry'}
                </button>
              </div>
            </form>
          `}
        </div>
      </div>
    `;
  }

  function renderCustomStudioView() {
    const allPieces = Array.isArray(AppState.studioPieces) ? AppState.studioPieces : [];
    const pieces = allPieces.filter(p => p && p.status === 'published' && Number(p.basePrice || 0) > 0);
    const categories = ['all', ...Array.from(new Set(pieces.map(p => p.category).filter(Boolean)))];
    const activeCat = categories.includes(AppState.studioCategory) ? AppState.studioCategory : 'all';
    const visiblePieces = activeCat === 'all' ? pieces : pieces.filter(p => p.category === activeCat);
    const selectedPiece = visiblePieces.find(p => p.id === AppState.selectedStudioPieceId)
      || pieces.find(p => p.id === AppState.selectedStudioPieceId)
      || visiblePieces[0]
      || null;

    return `
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-3.5 sm:px-8 pt-2.5 sm:pt-4 pb-32 sm:pb-24 gap-3.5" id="custom-studio-view">
        <span class="sr-only">Vistāra Krafts Custom Orders</span>

        <!-- Custom Orders Title Block (Catalog-matched restraint) -->
        <div class="max-w-2xl min-w-0 space-y-1">
          <h1 class="font-headline-lg text-2xl sm:text-3xl lg:text-4xl text-primary font-bold tracking-tight leading-snug break-words">
            Custom Orders
          </h1>
          <p class="text-xs sm:text-sm text-on-surface-variant leading-snug">
            Made-to-order resin pieces handcrafted in our Guwahati studio.
          </p>
        </div>

        <!-- Category Pills -->
        <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5" role="tablist" aria-label="Studio categories">
          ${categories.map(cat => {
            const label = cat === 'all' ? 'All Pieces' : cat;
            const isActive = activeCat === cat;
            return `
              <button type="button" onclick="window.setStudioCategory('${esc(cat)}')" class="min-h-[36px] px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isActive
                  ? 'bg-primary text-white shadow-2xs'
                  : 'bg-white text-primary border border-[#e4e0d8] hover:border-primary/40'
              }">
                ${esc(label)}
              </button>
            `;
          }).join('')}
        </div>

        <!-- Catalog-Matched Product Grid of Published Studio Pieces -->
        <section aria-label="Studio pieces gallery">
          ${AppState.studioLoading && pieces.length === 0 ? `
            <div class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4" aria-hidden="true">
              ${[1, 2, 3, 4].map(() => `
                <div class="ram-card p-2 sm:p-2.5 space-y-2">
                  <div class="w-full aspect-square rounded-xl bg-[#f0ece3] animate-pulse"></div>
                  <div class="h-3.5 w-3/4 rounded bg-[#ebe6dc] animate-pulse"></div>
                  <div class="h-3 w-1/2 rounded bg-[#f0ece3] animate-pulse"></div>
                </div>
              `).join('')}
            </div>
          ` : AppState.studioError && pieces.length === 0 ? `
            <div class="rounded-2xl bg-white border border-[#e4e0d8] p-5 text-center space-y-3">
              <p class="text-xs sm:text-sm text-on-surface-variant">${esc(AppState.studioError)}</p>
              <button type="button" onclick="window.loadCustomStudioPieces(true)" class="min-h-[40px] px-5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer">
                Retry
              </button>
            </div>
          ` : visiblePieces.length === 0 ? `
            <div class="rounded-2xl bg-white border border-[#e4e0d8] p-6 text-center space-y-3">
              <p class="font-serif font-bold text-base text-primary">No purchasable custom products available yet</p>
              <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[40px] px-5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer">
                Browse Catalogue
              </button>
            </div>
          ` : `
            <div id="custom-studio-grid" class="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              ${visiblePieces.map((piece, idx) => {
                const photo = (piece.photos && piece.photos[0]) || '';
                const badgeText = piece.category || 'Custom Order';
                const isFav = Store.isWishlisted(piece.id);
                return `
                  <article data-studio-piece-id="${esc(piece.id)}" class="ram-card product-card-contain p-2 sm:p-2.5 flex flex-col justify-between relative group h-full">
                    <div class="flex flex-col flex-1">
                      <div class="catalog-card-media relative w-full aspect-square rounded-xl bg-surface-container-low overflow-hidden mb-1.5 cursor-pointer" onclick="window.navigateTo('product', '${esc(piece.id)}')">
                        ${photo
                          ? `<img src="${esc(optimizeProductImgUrl(photo, 480))}" alt="${esc(piece.title)}" width="400" height="400" loading="${idx < 4 ? 'eager' : 'lazy'}" decoding="async" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105">`
                          : `<div class="w-full h-full flex items-center justify-center text-[11px] font-medium text-on-surface-variant">Vistāra Studio</div>`}
                        <div class="absolute top-1.5 left-1.5 max-w-[calc(100%-2.25rem)] flex flex-col gap-0.5 pointer-events-none">
                          <span class="px-1.5 py-0.5 rounded-md bg-primary/90 text-on-primary font-label-sm text-[8.5px] sm:text-[9px] font-semibold tracking-normal shadow-2xs leading-tight truncate block">${esc(badgeText)}</span>
                        </div>
                        <button type="button" aria-label="Save to Wishlist" data-wishlist-btn="${esc(piece.id)}" onclick="event.stopPropagation(); window.handleWishlistToggle(event, '${esc(piece.id)}')" class="absolute top-1.5 right-1.5 z-10 w-10 h-10 min-w-[40px] min-h-[40px] p-2 bg-transparent border-0 flex items-center justify-center ${isFav ? 'text-[#9e3322]' : 'text-white'} hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Save to Wishlist">
                          <svg class="w-4 h-4 ${isFav ? 'fill-[#9e3322]' : 'fill-none'} filter drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] transition-colors" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                          </svg>
                        </button>
                      </div>

                      <h2 class="font-title-md text-[13.5px] sm:text-[14px] leading-snug text-primary font-semibold tracking-[-0.015em] line-clamp-2 cursor-pointer hover:text-secondary transition-colors break-words mt-0.5" onclick="window.navigateTo('product', '${esc(piece.id)}')">
                        ${esc(piece.title)}
                      </h2>
                      ${piece.shortDescription ? `<p class="text-[11px] text-on-surface-variant line-clamp-1 mt-0.5 leading-snug">${esc(piece.shortDescription)}</p>` : ''}
                    </div>

                    <div class="pt-1.5 mt-1.5 border-t border-surface-container flex flex-col gap-1.5">
                      <div class="flex items-center justify-between gap-1 flex-wrap">
                        <div class="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                          <span class="font-spec-numeral text-sm min-[360px]:text-base sm:text-lg text-primary font-bold">${formatINR(piece.basePrice)}</span>
                        </div>
                        <button type="button" onclick="window.navigateTo('product', '${esc(piece.id)}')" class="px-1.5 py-0.5 inline-flex items-center text-[11px] font-semibold text-secondary hover:underline cursor-pointer shrink-0">Details</button>
                      </div>
                      <button type="button" onclick="event.stopPropagation(); window.buyNowCustomOrderPiece('${esc(piece.id)}')" class="w-full h-10 min-h-[40px] py-2 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary cursor-pointer font-label-md text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-2xs">
                        <span class="material-symbols-outlined text-[16px] shrink-0 leading-none" aria-hidden="true">bolt</span>
                        <span class="truncate leading-none">Buy Now</span>
                      </button>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          `}
        </section>

      </div>
    `;
  }

  function _legacyRenderCustomStudioViewDisabled() {
    const b = AppState.customBuilder;
    if (!b.step) b.step = 1;
    if (!b.productType) b.productType = 'block';
    if (!b.shapePrice) b.shapePrice = 4499;

    const ledCost = b.ledBase ? 499 : 0;
    const secondaryCost = Number(b.secondaryAddon) || 0;
    const sourceCost = Number(b.sourceAddon) || 0;
    const accentCost = Number(b.metallicAddon) || 0;
    const totalCustomPrice = (b.shapePrice || 4499) + sourceCost + accentCost + secondaryCost + ledCost;

    const calcRes = Store.calculateResinNeeded({
      shape: AppState.calcShape,
      lengthCm: AppState.calcLength,
      widthCm: AppState.calcWidth,
      diameterCm: AppState.calcDiameter,
      depthCm: AppState.calcDepth,
      ratioSystem: AppState.calcSystem
    });
    const recommendedProdId = AppState.calcSystem === '2:1' ? 'vk-cat-res-201' : (AppState.calcSystem === '1:1' ? 'vk-cat-res-201' : 'vk-cat-res-301');
    const recommendedProd = Store.getProductById(recommendedProdId);

    const stepTitles = {
      1: 'Product Type',
      2: 'Item to Preserve',
      3: 'Show Us Your Item',
      4: 'Choose Size',
      5: 'Make It Yours',
      6: 'Review Keepsake'
    };

    return `
      <div class="route-view-enter flex flex-col w-full max-w-3xl mx-auto px-4 sm:px-6 pt-2.5 pb-5 sm:pt-4 sm:pb-7 gap-4 sm:gap-5" id="custom-keepsake-builder">
        <span class="sr-only">Custom Memory Keepsake Flow</span>
        <!-- Back Navigation Button -->
        <div class="flex items-center">
          <button type="button" onclick="window.handleBackButton('home')" aria-label="Go back to previous page" class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/80 hover:text-primary min-h-[44px] py-1 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer w-fit">
            <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_back</span>
            <span>Back to Discover</span>
          </button>
        </div>

        <!-- Step Indicator & Header (Short, Focused Mobile Layout) -->
        <div class="flex flex-col gap-2" id="custom-step-header-container">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-[#855d14] uppercase tracking-wider font-mono" id="custom-step-counter">Step ${b.step} of 6</span>
            <span class="text-on-surface-variant font-medium" id="custom-step-title">${stepTitles[b.step]}</span>
          </div>
          <!-- Clean Step Progress Bar -->
          <div class="w-full h-1.5 bg-[#e4e0d8] rounded-full overflow-hidden">
            <div id="custom-step-progress-bar" class="h-full bg-primary transition-all duration-300" style="width: ${(b.step / 6) * 100}%;"></div>
          </div>
        </div>

        <!-- Active Question Card (Only ONE Question Shown at a Time) -->
        <div id="custom-step-card-container" class="bg-white rounded-2xl border border-[#e4e0d8] p-5 sm:p-7 shadow-xs flex flex-col gap-5 sm:gap-6 min-h-[380px]">
          ${renderGuidedStepContent(b)}
        </div>

        <!-- Consistent Action Bar Above Mobile Navigation -->
        <div id="custom-sticky-actions-bar" class="sticky bottom-20 sm:bottom-6 z-20 bg-white/95 backdrop-blur-md rounded-2xl border border-[#e4e0d8] p-3.5 sm:p-4 shadow-lg flex items-center justify-between gap-3">
          ${renderCustomStickyActionBar(b, totalCustomPrice)}
        </div>

        <!-- Secondary Information & Tools (Care Protocol, Transformation Slider, DIY Pour Calculator) -->
        <div class="mt-8 pt-6 border-t border-[#e4e0d8] flex flex-col gap-6">
          <details class="group rounded-2xl border border-[#e4e0d8] bg-white p-4 sm:p-5 transition-all">
            <summary class="flex items-center justify-between cursor-pointer select-none font-bold text-xs uppercase tracking-wider text-primary">
              <span class="flex items-center gap-2">
                <span class="material-symbols-outlined text-base text-[#9e3322]" aria-hidden="true">science</span>
                <span>Atelier Preservation Science &amp; Floral Transformation</span>
              </span>
              <span class="material-symbols-outlined text-sm text-gray-400 group-open:rotate-180 transition-transform" aria-hidden="true">expand_more</span>
            </summary>
            
            <div class="mt-4 pt-4 border-t border-surface-container flex flex-col gap-5">
              <!-- Essential Post-Wedding Flower Care Protocol -->
              <div class="p-4 rounded-xl bg-[#fdf6f3] border border-[#9e3322]/25 flex flex-col gap-2">
                <div class="flex items-center gap-2">
                  <span class="material-symbols-outlined text-[#9e3322] text-base" aria-hidden="true">verified_user</span>
                  <h3 class="text-xs font-bold text-primary uppercase tracking-wider">Essential Post-Wedding Flower Care Protocol</h3>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-on-surface-variant leading-relaxed">
                  <p><strong>1. Never Freeze:</strong> Store garlands in the normal refrigerator crisper (4°C–8°C), never in the deep freezer.</p>
                  <p><strong>2. No Water Spray:</strong> Keep petals dry; wrap only the cut stems in a slightly damp paper towel.</p>
                  <p><strong>3. Breathable Box:</strong> Pack loosely in newspaper inside a carton—avoid airtight plastic zip bags.</p>
                  <p><strong>4. Pre-Pour Approval:</strong> We WhatsApp you a 3D digital arrangement layout before casting resin.</p>
                </div>
              </div>

              <!-- Interactive Before & After: 21-Day Cryo-Silica Floral Transformation Slider -->
              <div class="flex flex-col gap-3">
                <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
                  <div>
                    <h4 class="text-xs font-bold text-primary uppercase tracking-wider">Interactive Flower Transformation</h4>
                    <p class="text-[11px] text-on-surface-variant">Drag the slider horizontally to view how fresh bridal varmalas transform through 21-day cryo-silica dehydration.</p>
                  </div>
                  <span class="px-2 py-0.5 rounded-full bg-secondary-container/50 text-on-secondary-container font-spec-numeral text-[11px] font-bold shrink-0">
                    Split: <span class="sotd-slider-pct">50%</span>
                  </span>
                </div>

                <div class="sotd-dehydration-slider relative w-full aspect-[4/3] sm:aspect-[16/7] rounded-xl overflow-hidden border border-[#b08d57]/40 shadow-xs select-none" data-split="50">
                  <div class="absolute inset-0 w-full h-full bg-primary">
                    <img src="${esc(Store.IMAGES.floralCube)}" alt="After: Preserved 50mm Crystal Optical Block" class="w-full h-full object-cover">
                    <div class="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-primary/90 backdrop-blur-md text-[#ffd79b] text-[10px] font-bold uppercase tracking-wider border border-white/15">
                      ✨ Day 21: Preserved 50mm Optical Block
                    </div>
                  </div>
                  <div class="sotd-before-layer absolute inset-0 h-full overflow-hidden" style="width: 50%;">
                    <img src="${esc(Store.IMAGES.jewelryBezel)}" alt="Before: Fresh Bridal Wedding Garland" class="w-full h-full object-cover max-w-none" style="width: 100%; min-width: 100%;">
                    <div class="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-white text-[10px] font-bold uppercase tracking-wider border border-white/15">
                      🌸 Day 0: Fresh Wedding Garland
                    </div>
                  </div>
                  <div class="sotd-slider-divider absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none" style="left: 50%;">
                    <div class="sotd-slider-handle absolute top-1/2 -translate-y-1/2 -translate-x-1/2">
                      <span class="material-symbols-outlined text-base" aria-hidden="true">drag_indicator</span>
                    </div>
                  </div>
                  <input type="range" min="0" max="100" value="50" aria-label="Floral preservation before and after comparison slider" class="sotd-slider-range" oninput="window.updateSotdSlider(this)">
                </div>
              </div>
            </div>
          </details>

          <!-- Part B: Interactive Epoxy Pour & Ratio Calculator (Rectangular & Circular Moulds) -->
          <div id="studio-pour-calculator" class="ram-card p-5 sm:p-6 bg-white flex flex-col gap-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-container pb-3">
              <div>
                <span class="font-label-sm text-[11px] uppercase tracking-widest text-secondary font-bold">Vistāra Krafts Chemical Lab</span>
                <h3 class="font-headline-sm text-lg sm:text-xl text-primary font-bold">Interactive Epoxy Pour &amp; Mix Ratio Calculator</h3>
                <p class="text-xs text-on-surface-variant">Calculate exact Resin (Part A) and Hardener (Part B) weights in grams for Rectangular or Circular moulds.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="studio-calc-shape-rect" onclick="window.setStudioCalcShape('rect')" class="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${AppState.calcShape === 'rect' ? 'bg-primary text-white border-primary' : 'bg-surface-container-low text-primary border-[#e4e0d8]'}">
                  Rectangular (L × W × D)
                </button>
                <button type="button" id="studio-calc-shape-circle" onclick="window.setStudioCalcShape('circle')" class="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${AppState.calcShape === 'circle' ? 'bg-primary text-white border-primary' : 'bg-surface-container-low text-primary border-[#e4e0d8]'}">
                  Circular / Round (Ø × D)
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div class="lg:col-span-7 flex flex-col gap-3.5">
                <div class="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                  ${AppState.calcShape === 'circle' ? `
                    <div class="col-span-1 min-[360px]:col-span-2">
                      <label class="text-xs font-bold text-primary block mb-1" for="studio-calc-diam">Mould Diameter Ø (cm)</label>
                      <input id="studio-calc-diam" type="number" min="0.5" step="0.5" value="${AppState.calcDiameter}" class="w-full min-w-0 h-11 px-3 rounded-lg bg-surface-container-low border border-[#e4e0d8] font-spec-numeral text-sm text-primary">
                    </div>
                  ` : `
                    <div>
                      <label class="text-xs font-bold text-primary block mb-1" for="studio-calc-len">Length (cm)</label>
                      <input id="studio-calc-len" type="number" min="0.5" step="0.5" value="${AppState.calcLength}" class="w-full min-w-0 h-11 px-3 rounded-lg bg-surface-container-low border border-[#e4e0d8] font-spec-numeral text-sm text-primary">
                    </div>
                    <div>
                      <label class="text-xs font-bold text-primary block mb-1" for="studio-calc-wid">Width (cm)</label>
                      <input id="studio-calc-wid" type="number" min="0.5" step="0.5" value="${AppState.calcWidth}" class="w-full min-w-0 h-11 px-3 rounded-lg bg-surface-container-low border border-[#e4e0d8] font-spec-numeral text-sm text-primary">
                    </div>
                  `}
                  <div>
                    <label class="text-xs font-bold text-primary block mb-1" for="studio-calc-dep">Pour Depth (cm)</label>
                    <input id="studio-calc-dep" type="number" min="0.1" step="0.1" value="${AppState.calcDepth}" class="w-full min-w-0 h-11 px-3 rounded-lg bg-surface-container-low border border-[#e4e0d8] font-spec-numeral text-sm text-primary">
                  </div>
                  <div>
                    <label class="text-xs font-bold text-primary block mb-1" for="studio-calc-sys">Ratio System</label>
                    <select id="studio-calc-sys" class="w-full min-w-0 h-11 px-2 rounded-lg bg-surface-container-low border border-[#e4e0d8] font-spec-numeral text-xs font-bold text-primary">
                      <option value="3:1" ${AppState.calcSystem === '3:1' ? 'selected' : ''}>3:1 Casting</option>
                      <option value="2:1" ${AppState.calcSystem === '2:1' ? 'selected' : ''}>2:1 Deep Pour</option>
                      <option value="1:1" ${AppState.calcSystem === '1:1' ? 'selected' : ''}>1:1 Doming</option>
                    </select>
                  </div>
                </div>

                <button type="button" id="studio-calc-run-btn" onclick="window.runStudioCalculator()" class="min-h-[44px] px-4 rounded-xl bg-primary text-white font-label-md text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer">
                  <span class="material-symbols-outlined text-base text-[#ffd79b]" aria-hidden="true">calculate</span>
                  <span>Calculate Exact Resin &amp; Hardener Mass</span>
                </button>
              </div>

              <div class="lg:col-span-5 p-4 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-2.5 min-w-0">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-xs font-bold uppercase tracking-wider text-secondary">Formulation Output</span>
                  <span class="font-spec-numeral text-xs font-bold text-primary">${esc(AppState.calcSystem)} by Weight</span>
                </div>
                <p id="studio-calc-result" class="font-spec-numeral text-xs sm:text-sm font-bold text-primary break-words">
                  ${calcRes.valid
                    ? `~${calcRes.totalGrams}g total (Part A: ${calcRes.partAGrams}g + Part B: ${calcRes.partBGrams}g)`
                    : 'Please enter positive dimensions (> 0 cm) to calculate resin mass.'}
                </p>
                <div class="flex flex-wrap sm:flex-nowrap items-center justify-between pt-2 border-t border-[#e4e0d8] gap-2">
                  <div class="min-w-0 flex-1">
                    <span class="text-[10px] text-on-surface-variant block">Recommended Kit:</span>
                    <span class="text-xs font-bold text-primary truncate block">${esc(recommendedProd ? recommendedProd.name : 'UltraClear 3:1 Casting Resin')}</span>
                  </div>
                  <button type="button" onclick="window.addRecommendedCalcKitToCart(this)" class="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-secondary text-white text-xs font-bold shrink-0 hover:opacity-95 cursor-pointer flex items-center gap-1">
                    <span class="material-symbols-outlined text-sm" aria-hidden="true">add_shopping_cart</span>
                    <span>Add Kit</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 5B. GUIDED STEP CONTENT RENDERER (Steps 1 to 6)
  // =========================================================================
  function renderGuidedStepContent(b) {
    const step = b.step || 1;

    // STEP 1: What would you like to make?
    if (step === 1) {
      const productTypes = [
        { id: 'block', name: 'Preservation Block', desc: 'Solid heirloom optical resin block for flowers', img: Store.IMAGES.floralCube, shape: '12" Royal Heirloom Block', price: 4499, dims: '30 × 30 × 5 cm (50mm depth)' },
        { id: 'hexagon', name: 'Hexagon Frame', desc: 'Geometric multifaceted free-standing frame', img: Store.IMAGES.preservedRose, shape: '10" Royal Hexagon Frame', price: 3899, dims: '25 × 22 × 4.5 cm' },
        { id: 'arch', name: 'Mughal Arch', desc: 'Heritage arched silhouette for varmala & invites', img: Store.IMAGES.jewelryBezel, shape: '14" Mughal Arch Block', price: 5299, dims: '35 × 25 × 5 cm' },
        { id: 'tray', name: 'Keepsake Tray & Platter', desc: 'Functional resin platter with embedded petals', img: Store.IMAGES.teaTray, shape: 'Matching Resin Ring Platter', price: 3899, dims: '28 × 20 × 2.5 cm' },
        { id: 'petite', name: 'Petite Keepsake Set', desc: 'Compact desk cube and companion pieces', img: Store.IMAGES.floralCube, shape: '8" Romantic Cube', price: 2999, dims: '20 × 20 × 5 cm' }
      ];

      return `
        <div>
          <h2 class="font-headline-md text-xl sm:text-2xl text-primary font-bold tracking-tight">What would you like to make?</h2>
          <p class="text-xs sm:text-sm text-on-surface-variant mt-1">Choose a product type.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          ${productTypes.map(p => `
            <button type="button" onclick="window.selectCustomProductType('${p.id}', '${esc(p.name)}', '${esc(p.shape)}', ${p.price}, '${esc(p.dims)}')" class="p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${b.productType === p.id ? 'border-primary ring-2 ring-primary/20 bg-[#faf8f5] shadow-xs' : 'border-[#e4e0d8] hover:border-secondary bg-white'}">
              <div class="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-surface-container-low border border-[#f0ece4]">
                <img src="${esc(p.img)}" alt="${esc(p.name)}" class="w-full h-full object-cover">
                ${b.productType === p.id ? `
                  <div class="absolute top-2 right-2 w-6 h-6 rounded-full bg-primary text-white flex items-center justify-center shadow-xs">
                    <span class="material-symbols-outlined text-sm font-bold" aria-hidden="true">check</span>
                  </div>
                ` : ''}
              </div>
              <div>
                <p class="text-xs sm:text-sm font-bold text-primary">${esc(p.name)}</p>
                <p class="text-[11px] text-on-surface-variant mt-0.5 leading-snug">${esc(p.desc)}</p>
              </div>
            </button>
          `).join('')}
        </div>
      `;
    }

    // STEP 2: What would you like to preserve?
    if (step === 2) {
      const items = [
        { label: 'Wedding Varmala & Jaimala', icon: 'local_florist', desc: 'Bridal garlands from your wedding day ceremony' },
        { label: 'Anniversary Milestone Flowers', icon: 'celebration', desc: 'Roses & bouquet from your special anniversary' },
        { label: 'Invitation Card & Varmala Petals', icon: 'mark_email_read', desc: 'Wedding invitation card cast with sacred flower petals' },
        { label: 'Memorial Tribute Flowers', icon: 'favorite', desc: 'Remembrance flowers preserved in eternal diamond resin' },
        { label: 'Sentimental Memento / Keepsake Item', icon: 'redeem', desc: 'Tokens, coins, jewelry pieces, or special keepsakes' },
        { label: 'Atelier Fresh Flowers', icon: 'yard', desc: 'Sourced by our atelier (exotic Ecuadorian roses & orchids)' }
      ];

      return `
        <div>
          <h2 class="font-headline-md text-xl sm:text-2xl text-primary font-bold tracking-tight">What would you like to preserve?</h2>
          <p class="text-xs sm:text-sm text-on-surface-variant mt-1">Choose the item.</p>
        </div>

        ${b.stepError ? `
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <span class="material-symbols-outlined text-base text-amber-700" aria-hidden="true">warning</span>
            <span>${esc(b.stepError)}</span>
          </div>
        ` : ''}

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${items.map(it => `
            <button type="button" onclick="window.selectCustomItemToPreserve('${esc(it.label)}')" class="p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${(b.itemToPreserve || 'Wedding Varmala & Jaimala') === it.label ? 'border-primary ring-2 ring-primary/20 bg-[#faf8f5] shadow-xs' : 'border-[#e4e0d8] hover:border-secondary bg-white'}">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-xl ${(b.itemToPreserve || 'Wedding Varmala & Jaimala') === it.label ? 'bg-primary text-white' : 'bg-surface-container-low text-secondary'} flex items-center justify-center shrink-0">
                  <span class="material-symbols-outlined text-xl" aria-hidden="true">${it.icon}</span>
                </div>
                <div>
                  <p class="text-xs sm:text-sm font-bold text-primary">${esc(it.label)}</p>
                  <p class="text-[11px] text-on-surface-variant mt-0.5 leading-snug">${esc(it.desc)}</p>
                </div>
              </div>
              <div class="w-5 h-5 rounded-full border ${(b.itemToPreserve || 'Wedding Varmala & Jaimala') === it.label ? 'border-primary bg-primary text-white flex items-center justify-center' : 'border-[#d0ccc4] bg-white'} shrink-0">
                ${(b.itemToPreserve || 'Wedding Varmala & Jaimala') === it.label ? '<span class="material-symbols-outlined text-xs font-bold" aria-hidden="true">check</span>' : ''}
              </div>
            </button>
          `).join('')}
        </div>
      `;
    }

    // STEP 3: Show us your item
    if (step === 3) {
      const isAtelierFlowers = b.itemToPreserve === 'Atelier Fresh Flowers';

      return `
        <div>
          <h2 class="font-headline-md text-xl sm:text-2xl text-primary font-bold tracking-tight">Show us your item</h2>
          <p class="text-xs sm:text-sm text-on-surface-variant mt-1">Upload a photo and, optionally, a reference for the design.</p>
        </div>

        ${b.stepError ? `
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <span class="material-symbols-outlined text-base text-amber-700" aria-hidden="true">warning</span>
            <span>${esc(b.stepError)}</span>
          </div>
        ` : ''}

        ${b.uploadError ? `
          <div class="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 text-xs font-semibold flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-base text-red-700" aria-hidden="true">error</span>
              <span>${esc(b.uploadError)}</span>
            </div>
            <button type="button" onclick="document.getElementById('custom-item-photo-input')?.click()" class="text-xs font-bold text-red-800 underline hover:no-underline">Try again</button>
          </div>
        ` : ''}

        <!-- Upload 1: Photo of your item -->
        <div class="p-4 sm:p-5 rounded-xl border border-[#e4e0d8] bg-white flex flex-col gap-3">
          <div>
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold text-primary uppercase tracking-wider">Photo of your item</label>
              <span class="text-[11px] ${isAtelierFlowers ? 'text-gray-400' : 'text-[#9e3322] font-semibold'}">
                ${isAtelierFlowers ? 'Optional' : 'Required'}
              </span>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Take a clear photo of what you’d like us to preserve.</p>
          </div>

          <input id="custom-item-photo-input" type="file" accept="image/*" class="sr-only" onchange="window.handleCustomKeepsakePhotoUpload(event, 'item')">

          ${b.itemPhotoUrl ? `
            <div class="p-3 rounded-xl border border-emerald-300 bg-emerald-50/40 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${esc(b.itemPhotoUrl)}" alt="Your Item Photo" class="w-14 h-14 rounded-lg object-cover border border-emerald-300 shrink-0">
                <div class="min-w-0">
                  <p class="text-xs font-bold text-primary truncate">${esc(b.itemPhotoName || 'item_photo.jpg')}</p>
                  <p class="text-[11px] text-gray-500 font-mono">${b.itemPhotoSizeKb ? b.itemPhotoSizeKb + ' KB' : ''}</p>
                  <span class="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 mt-0.5">
                    <span class="material-symbols-outlined text-xs" aria-hidden="true">check_circle</span>
                    <span>Item photo attached</span>
                  </span>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <label for="custom-item-photo-input" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] bg-white text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
                  Replace
                </label>
                <button type="button" onclick="window.removeCustomKeepsakePhoto('item')" class="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer transition-colors" title="Remove photo">
                  <span class="material-symbols-outlined text-base" aria-hidden="true">delete</span>
                </button>
              </div>
            </div>
          ` : `
            <label for="custom-item-photo-input" class="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border-2 border-dashed border-[#e4e0d8] hover:border-primary bg-[#faf8f5] hover:bg-[#fdf6f3] cursor-pointer transition-all">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-white border border-[#e4e0d8] flex items-center justify-center text-primary shrink-0 shadow-2xs">
                  <span class="material-symbols-outlined text-xl" aria-hidden="true">photo_camera</span>
                </div>
                <div>
                  <p class="text-xs font-bold text-primary">Take a photo or choose from phone</p>
                  <p class="text-[11px] text-on-surface-variant">JPG, PNG, WebP up to 20MB</p>
                </div>
              </div>
              <span class="min-h-[40px] px-4 py-2 rounded-lg bg-primary text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-2xs">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">add_a_photo</span>
                <span>Add item photo</span>
              </span>
            </label>
          `}
        </div>

        <!-- Upload 2: Design reference (optional) -->
        <div class="p-4 sm:p-5 rounded-xl border border-[#e4e0d8] bg-white flex flex-col gap-3">
          <div>
            <div class="flex items-center justify-between">
              <label class="text-xs font-bold text-primary uppercase tracking-wider">Design reference (optional)</label>
              <span class="text-[11px] text-gray-400">Optional</span>
            </div>
            <p class="text-xs text-on-surface-variant mt-0.5">Have a look in mind? Add a photo of a colour, layout, or style you like.</p>
          </div>

          <input id="custom-ref-photo-input" type="file" accept="image/*" class="sr-only" onchange="window.handleCustomKeepsakePhotoUpload(event, 'reference')">

          ${b.referencePhotoUrl ? `
            <div class="p-3 rounded-xl border border-indigo-300 bg-indigo-50/40 flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0">
                <img src="${esc(b.referencePhotoUrl)}" alt="Design Reference Photo" class="w-14 h-14 rounded-lg object-cover border border-indigo-300 shrink-0">
                <div class="min-w-0">
                  <p class="text-xs font-bold text-primary truncate">${esc(b.referencePhotoName || 'reference_photo.jpg')}</p>
                  <p class="text-[11px] text-gray-500 font-mono">${b.referencePhotoSizeKb ? b.referencePhotoSizeKb + ' KB' : ''}</p>
                  <span class="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-800 mt-0.5">
                    <span class="material-symbols-outlined text-xs" aria-hidden="true">check_circle</span>
                    <span>Reference photo attached</span>
                  </span>
                </div>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <label for="custom-ref-photo-input" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] bg-white text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
                  Replace
                </label>
                <button type="button" onclick="window.removeCustomKeepsakePhoto('reference')" class="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer transition-colors" title="Remove reference">
                  <span class="material-symbols-outlined text-base" aria-hidden="true">delete</span>
                </button>
              </div>
            </div>
          ` : `
            <label for="custom-ref-photo-input" class="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-xl border-2 border-dashed border-[#e4e0d8] hover:border-secondary bg-[#faf8f5] hover:bg-surface-container-low cursor-pointer transition-all">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-full bg-white border border-[#e4e0d8] flex items-center justify-center text-secondary shrink-0 shadow-2xs">
                  <span class="material-symbols-outlined text-xl" aria-hidden="true">style</span>
                </div>
                <div>
                  <p class="text-xs font-bold text-primary">Add a photo of a colour or style you like</p>
                  <p class="text-[11px] text-on-surface-variant">Helps our artisan align the layout with your taste</p>
                </div>
              </div>
              <span class="min-h-[40px] px-4 py-2 rounded-lg bg-surface-container-high hover:bg-surface-container text-primary text-xs font-bold flex items-center gap-1.5 shrink-0 border border-[#e4e0d8]">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">upload_file</span>
                <span>Add reference photo</span>
              </span>
            </label>
          `}
        </div>
      `;
    }

    // STEP 4: Choose a size
    if (step === 4) {
      const sizes = [
        { label: '8" Romantic Cube', price: 2999, dims: '20 × 20 × 5 cm (50mm depth)', desc: 'Ideal for 8–12 preserved roses or compact floral cluster' },
        { label: '10" Royal Hexagon Frame', price: 3899, dims: '25 × 22 × 4.5 cm', desc: 'Faceted geometric frame, holds half garland or bouquet' },
        { label: '12" Royal Heirloom Block', price: 4499, dims: '30 × 30 × 5 cm (50mm depth)', desc: 'Most popular bridal size; accommodates full wedding varmala' },
        { label: '14" Mughal Arch Block', price: 5299, dims: '35 × 25 × 5 cm', desc: 'Grand arched architectural block for varmala + wedding card' },
        { label: '16" Gallery Mantel Frame', price: 6999, dims: '40 × 30 × 5 cm', desc: 'Expansive heirloom statement piece for dual varmalas & petals' }
      ];

      return `
        <div>
          <h2 class="font-headline-md text-xl sm:text-2xl text-primary font-bold tracking-tight">Choose a size</h2>
          <p class="text-xs sm:text-sm text-on-surface-variant mt-1">Show available sizes and their prices for ${esc(b.productName || 'your keepsake')}.</p>
        </div>

        ${b.stepError ? `
          <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <span class="material-symbols-outlined text-base text-amber-700" aria-hidden="true">warning</span>
            <span>${esc(b.stepError)}</span>
          </div>
        ` : ''}

        <div class="flex flex-col gap-3">
          ${sizes.map(s => `
            <button type="button" onclick="window.selectCustomSize('${esc(s.label)}', '${esc(s.dims)}', ${s.price})" class="p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${b.shape === s.label ? 'border-primary ring-2 ring-primary/20 bg-[#faf8f5] shadow-xs' : 'border-[#e4e0d8] hover:border-secondary bg-white'}">
              <div class="flex items-start gap-3">
                <div class="w-5 h-5 rounded-full border ${b.shape === s.label ? 'border-primary bg-primary text-white flex items-center justify-center' : 'border-[#d0ccc4] bg-white'} shrink-0 mt-0.5">
                  ${b.shape === s.label ? '<span class="material-symbols-outlined text-xs font-bold" aria-hidden="true">check</span>' : ''}
                </div>
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-xs sm:text-sm font-bold text-primary">${esc(s.label)}</span>
                    <span class="px-2 py-0.5 rounded bg-surface-container text-secondary text-[11px] font-mono font-semibold">${esc(s.dims)}</span>
                  </div>
                  <p class="text-xs text-on-surface-variant mt-0.5">${esc(s.desc)}</p>
                </div>
              </div>
              <div class="text-left sm:text-right shrink-0 pl-8 sm:pl-0">
                <span class="font-spec-numeral text-sm sm:text-base font-bold text-primary block">${formatINR(s.price)}</span>
                <span class="text-[10px] text-gray-500 font-medium">All-inclusive</span>
              </div>
            </button>
          `).join('')}
        </div>
      `;
    }

    // STEP 5: Make it yours
    if (step === 5) {
      return `
        <div>
          <h2 class="font-headline-md text-xl sm:text-2xl text-primary font-bold tracking-tight">Make it yours</h2>
          <p class="text-xs sm:text-sm text-on-surface-variant mt-1">Choose extras and see any added cost.</p>
        </div>

        <!-- Option 1: Inclusions & Accents -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-primary uppercase tracking-wider block">Inclusions &amp; Accents</label>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            ${[
              { label: 'Pure Crystal Clear (Zero Flakes)', addon: 0, desc: 'Pure optical clarity' },
              { label: '24K Gold Leaf + Champagne Rim', addon: 350, desc: 'Gold leaf floating around petals' },
              { label: 'Rose-Gold Foil + Crushed Quartz', addon: 450, desc: 'Warm shimmer & crystals' }
            ].map(inc => `
              <button type="button" onclick="window.selectCustomAccent('${esc(inc.label)}', ${inc.addon})" class="p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[82px] ${(b.metallic || '24K Gold Leaf + Champagne Rim') === inc.label ? 'border-primary ring-2 ring-primary/20 bg-[#faf8f5]' : 'border-[#e4e0d8] bg-white hover:border-secondary'}">
                <div>
                  <p class="text-xs font-bold text-primary">${esc(inc.label)}</p>
                  <p class="text-[11px] text-on-surface-variant mt-0.5 leading-snug">${esc(inc.desc)}</p>
                </div>
                <p class="font-spec-numeral text-xs font-bold mt-2 ${(b.metallic || '24K Gold Leaf + Champagne Rim') === inc.label ? 'text-primary' : 'text-secondary'}">
                  ${inc.addon === 0 ? 'Included' : '+ ' + formatINR(inc.addon)}
                </p>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Option 2: Complementary Add-on Pieces -->
        <div class="space-y-2">
          <label class="text-xs font-bold text-primary uppercase tracking-wider block">Complementary Add-on Pieces (Using Spare Petals)</label>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            ${[
              { label: 'None (Main Keepsake Only)', addon: 0, desc: 'All petals cast in main block' },
              { label: 'Matching Resin Ring Platter', addon: 899, desc: 'Secondary tray for rings' },
              { label: '2x Preserved Petal Bookmarks', addon: 599, desc: 'Two heirloom bookmarks' }
            ].map(sec => `
              <button type="button" onclick="window.selectCustomSecondaryAddon('${esc(sec.label)}', ${sec.addon})" class="p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[82px] ${(b.secondaryKeepsake || 'None (Main Keepsake Only)') === sec.label ? 'border-primary ring-2 ring-primary/20 bg-[#faf8f5]' : 'border-[#e4e0d8] bg-white hover:border-secondary'}">
                <div>
                  <p class="text-xs font-bold text-primary">${esc(sec.label)}</p>
                  <p class="text-[11px] text-on-surface-variant mt-0.5 leading-snug">${esc(sec.desc)}</p>
                </div>
                <p class="font-spec-numeral text-xs font-bold mt-2 ${(b.secondaryKeepsake || 'None (Main Keepsake Only)') === sec.label ? 'text-primary' : 'text-secondary'}">
                  ${sec.addon === 0 ? 'Included' : '+ ' + formatINR(sec.addon)}
                </p>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Option 3: Teak LED Stand -->
        <div class="p-4 rounded-xl border border-[#e4e0d8] bg-white flex items-center justify-between gap-3">
          <div>
            <p class="text-xs font-bold text-primary">Warm Teak LED Stand</p>
            <p class="text-[11px] text-on-surface-variant mt-0.5">Custom solid wood base with warm ambient under-lighting</p>
            <p class="font-spec-numeral text-xs font-bold text-secondary mt-1">+₹499</p>
          </div>
          <label class="relative inline-flex items-center cursor-pointer">
            <input type="checkbox" ${b.ledBase ? 'checked' : ''} onchange="window.toggleCustomLed(this.checked)" class="sr-only peer">
            <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
          </label>
        </div>

        <!-- Option 4: Custom Engraving (Revealed only when selected) -->
        <div class="p-4 sm:p-5 rounded-xl border border-[#e4e0d8] bg-white flex flex-col gap-4">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-xs font-bold text-primary">Add custom engraving</p>
              <p class="text-[11px] text-on-surface-variant mt-0.5">Complimentary laser engraving of names &amp; wedding date</p>
              <p class="font-spec-numeral text-xs font-bold text-emerald-700 mt-1">Included</p>
            </div>
            <label class="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" ${b.hasEngraving ? 'checked' : ''} onchange="window.toggleCustomEngraving(this.checked)" class="sr-only peer">
              <div class="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          ${b.hasEngraving ? `
            <div class="pt-3 border-t border-[#e4e0d8] space-y-3">
              <!-- Calligraphy Font Style -->
              <div>
                <label class="text-[11px] font-bold text-primary uppercase tracking-wider block mb-1.5">Calligraphy Style</label>
                <div class="grid grid-cols-3 gap-2">
                  ${[
                    { id: 'Royal Italic Serif', label: 'Royal Italic', fontClass: 'font-serif italic' },
                    { id: 'Modern Minimalist Grotesk', label: 'Modern Sans', fontClass: 'font-sans font-bold uppercase' },
                    { id: 'Signature Flourish Script', label: 'Flourish Script', fontClass: 'font-serif italic' }
                  ].map(f => `
                    <button type="button" onclick="window.updateCustomFontStyle('${esc(f.id)}')" class="p-2 rounded-lg border text-center transition-all cursor-pointer ${(b.fontStyle || 'Royal Italic Serif') === f.id ? 'border-primary bg-primary text-white font-bold' : 'border-[#e4e0d8] bg-surface-container-low text-primary'}">
                      <span class="text-[11px] block ${f.fontClass}">${esc(f.label)}</span>
                    </button>
                  `).join('')}
                </div>
              </div>

              <!-- Text to engrave (Keep label visible) -->
              <div>
                <label for="custom-engraving-input" class="text-[11.5px] font-semibold text-primary block mb-1">Text to engrave</label>
                <input id="custom-engraving-input" type="text" value="${esc(b.engraving || '')}" oninput="window.updateCustomEngravingText(this.value)" placeholder="Aarav &amp; Diya" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary placeholder:text-gray-400 placeholder:text-[13px] font-normal focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 box-border leading-normal">
              </div>

              <!-- Wedding date (Keep label visible) -->
              <div>
                <div class="flex items-center justify-between mb-1">
                  <label for="custom-wedding-date-input" class="text-[11.5px] font-semibold text-primary block">Wedding date</label>
                  <span class="text-[11px] text-gray-500 font-medium">${(b.weddingDate || b.eventDate) ? esc(b.weddingDate || b.eventDate) : 'Select a date'}</span>
                </div>
                <input id="custom-wedding-date-input" type="date" value="${esc(b.weddingDate || b.eventDate || '')}" onchange="window.updateCustomWeddingDate(this.value)" placeholder="Select a date" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary font-normal focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 box-border leading-normal">
              </div>
            </div>
          ` : ''}
        </div>

        <!-- Option 5: Doorstep Pickup Details -->
        <div class="p-4 rounded-xl border border-[#e4e0d8] bg-white space-y-2">
          <label for="custom-pickup-slot" class="text-[11.5px] font-semibold text-primary block">Doorstep pickup window</label>
          <select id="custom-pickup-slot" onchange="window.updateCustomPickupSlot(this.value)" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] font-medium text-primary">
            <option value="Morning Slot (9:00 AM – 1:00 PM)" ${(b.pickupSlot || '').startsWith('Morning') ? 'selected' : ''}>Morning Slot (9:00 AM – 1:00 PM)</option>
            <option value="Afternoon Slot (2:00 PM – 6:00 PM)" ${(b.pickupSlot || '').startsWith('Afternoon') ? 'selected' : ''}>Afternoon Slot (2:00 PM – 6:00 PM)</option>
            <option value="Self-Ship via Express Courier (Reimbursed)" ${(b.pickupSlot || '').startsWith('Self') ? 'selected' : ''}>Self-Ship via Express Courier (Reimbursed)</option>
          </select>
          <p class="text-[11px] text-on-surface-variant">We send an insulated courier kit directly to your address across India.</p>
        </div>
      `;
    }

    // STEP 6: Review your keepsake
    if (step === 6) {
      const ledCost = b.ledBase ? 499 : 0;
      const secondaryCost = Number(b.secondaryAddon) || 0;
      const sourceCost = Number(b.sourceAddon) || 0;
      const accentCost = Number(b.metallicAddon) || 0;
      const totalCustomPrice = (b.shapePrice || 4499) + sourceCost + accentCost + secondaryCost + ledCost;

      return `
        <div>
          <h2 class="font-headline-md text-xl sm:text-2xl text-primary font-bold tracking-tight">Review your keepsake</h2>
          <p class="text-xs sm:text-sm text-on-surface-variant mt-1">Show the choices, photo previews, total, and Add to bag.</p>
        </div>

        <div class="flex flex-col gap-3">
          <!-- Section 1: Product Type -->
          <div class="p-3.5 sm:p-4 rounded-xl border border-[#e4e0d8] bg-white flex items-center justify-between gap-3">
            <div>
              <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Product Type</span>
              <p class="text-xs sm:text-sm font-bold text-primary mt-0.5">${esc(b.productName || 'Preservation Block')}</p>
            </div>
            <button type="button" onclick="window.customBuilderGoToStep(1)" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
              Edit
            </button>
          </div>

          <!-- Section 2: Item to Preserve -->
          <div class="p-3.5 sm:p-4 rounded-xl border border-[#e4e0d8] bg-white flex items-center justify-between gap-3">
            <div>
              <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">What to Preserve</span>
              <p class="text-xs sm:text-sm font-bold text-primary mt-0.5">${esc(b.itemToPreserve || b.occasion || 'Wedding Varmala & Jaimala')}</p>
            </div>
            <button type="button" onclick="window.customBuilderGoToStep(2)" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
              Edit
            </button>
          </div>

          <!-- Section 3: Photos Attached -->
          <div class="p-3.5 sm:p-4 rounded-xl border border-[#e4e0d8] bg-white flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              ${b.itemPhotoUrl ? `
                <img src="${esc(b.itemPhotoUrl)}" alt="Item Photo Preview" class="w-12 h-12 rounded-lg object-cover border border-emerald-300 shrink-0">
              ` : `
                <div class="w-12 h-12 rounded-lg bg-surface-container-low border border-dashed border-[#e4e0d8] flex items-center justify-center text-gray-400 shrink-0">
                  <span class="material-symbols-outlined text-lg" aria-hidden="true">image</span>
                </div>
              `}
              <div class="min-w-0">
                <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Photos Attached</span>
                <p class="text-xs font-semibold text-primary truncate mt-0.5">
                  ${b.itemPhotoUrl ? 'Item photo attached (' + (b.itemPhotoSizeKb || '0') + ' KB)' : 'No item photo'}
                </p>
                <p class="text-[11px] text-gray-500 truncate">
                  ${b.referencePhotoUrl ? 'Style reference attached' : 'No design reference (optional)'}
                </p>
              </div>
            </div>
            <button type="button" onclick="window.customBuilderGoToStep(3)" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
              Edit
            </button>
          </div>

          <!-- Section 4: Size & Dimensions -->
          <div class="p-3.5 sm:p-4 rounded-xl border border-[#e4e0d8] bg-white flex items-center justify-between gap-3">
            <div>
              <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Size &amp; Dimensions</span>
              <p class="text-xs sm:text-sm font-bold text-primary mt-0.5">${esc(b.shape)}</p>
              <p class="text-[11px] text-on-surface-variant font-mono">${esc(b.sizeDimensions || '30 × 30 × 5 cm')} • Base: ${formatINR(b.shapePrice || 4499)}</p>
            </div>
            <button type="button" onclick="window.customBuilderGoToStep(4)" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
              Edit
            </button>
          </div>

          <!-- Section 5: Extras & Personalization -->
          <div class="p-3.5 sm:p-4 rounded-xl border border-[#e4e0d8] bg-white flex items-center justify-between gap-3">
            <div class="space-y-0.5 text-xs">
              <span class="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Extras &amp; Personalization</span>
              <p class="text-primary font-semibold">Accent: ${esc(b.metallic || '24K Gold Leaf')} (${accentCost === 0 ? 'Included' : '+' + formatINR(accentCost)})</p>
              <p class="text-primary font-semibold">Add-on: ${esc(b.secondaryKeepsake || 'None')} (${secondaryCost === 0 ? 'Included' : '+' + formatINR(secondaryCost)})</p>
              <p class="text-primary font-semibold">Teak LED Stand: ${b.ledBase ? 'Yes (+₹499)' : 'No'}</p>
              ${b.hasEngraving && b.engraving ? `
                <p class="text-emerald-800 font-semibold font-serif italic">Engraving: “${esc(b.engraving)}” (${(b.weddingDate || b.eventDate) ? esc(b.weddingDate || b.eventDate) : 'Select a date'})</p>
              ` : ''}
              <p class="text-[11px] text-gray-500">Pickup: ${esc(b.pickupSlot || 'Morning Slot')}</p>
            </div>
            <button type="button" onclick="window.customBuilderGoToStep(5)" class="px-3 py-1.5 rounded-lg border border-[#e4e0d8] text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer transition-colors">
              Edit
            </button>
          </div>

          <!-- Total Summary Card -->
          <div class="p-4 sm:p-5 rounded-xl bg-[#faf8f5] border border-[#e4e0d8] flex flex-col gap-2">
            <div class="flex items-baseline justify-between">
              <span class="text-xs text-on-surface-variant font-semibold">Total Commission</span>
              <span class="font-spec-numeral text-xl sm:text-2xl font-bold text-primary">${formatINR(totalCustomPrice)}</span>
            </div>
            <p class="text-[11px] text-emerald-800 flex items-center gap-1">
              <span class="material-symbols-outlined text-sm" aria-hidden="true">verified</span>
              <span>Complimentary insured doorstep courier pickup across India</span>
            </p>
          </div>
        </div>
      `;
    }

    return '';
  }

  // =========================================================================
  // 6. SAVED / WISHLIST VIEW ("Apple, Elevated" Atelier Edition)
  // =========================================================================
function renderWishlistItemCard(p) {
    const isDiscounted = p.regularPrice > p.price;
    const discountPct = isDiscounted ? Math.round(((p.regularPrice - p.price) / p.regularPrice) * 100) : 0;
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
              src="${esc(p.image)}" 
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
    const savedPosts = Store.getSocialPosts().filter(p => p.saved);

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
          ${products.some(p => !p.isCustomOrderPiece) ? `
            <button type="button" onclick="window.moveAllWishlistToCart(this)" class="btn-shimmer h-9 px-3.5 sm:px-4 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer shrink-0">
              <span class="material-symbols-outlined text-sm" aria-hidden="true">shopping_bag</span>
              <span class="hidden min-[360px]:inline">Add All to Bag</span>
            </button>
          ` : ''}
        </div>

        ${products.length === 0 ? `
          <div id="vk-empty-wishlist-view" class="ram-card rounded-2xl border border-[#e4e0d8] bg-white px-6 py-8 sm:px-10 sm:py-12 text-center flex flex-col items-center gap-4 shadow-xs">
            <div class="relative w-44 h-36 sm:w-48 sm:h-40 flex items-center justify-center shrink-0 overflow-hidden">
              <img src="./empty-wishlist-vk.webp" alt="Vistāra Krafts character reading a keepsake journal" class="w-full h-full object-contain select-none" loading="eager" decoding="async" />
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

        ${savedPosts.length > 0 ? `
          <div class="pt-4 border-t border-[#e4e0d8] flex flex-col gap-3">
            <h2 class="font-headline-sm text-lg text-primary font-bold">Bookmarked @resin.art.memories Reels (${savedPosts.length})</h2>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              ${savedPosts.map(post => `
                <div class="ram-card p-3 flex items-center gap-3 bg-white">
                  <img src="${esc(post.image)}" alt="${esc(post.tag)}" class="w-16 h-16 rounded-lg object-cover shrink-0">
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-bold text-primary truncate">${esc(post.handle)} • #${esc(post.tag)}</p>
                    <p class="text-[11px] text-on-surface-variant line-clamp-2 mt-0.5">${esc(post.caption)}</p>
                    <button type="button" onclick="window.navigateTo('social')" class="min-h-[44px] inline-flex items-center text-[11px] font-bold text-[#9e3322] mt-0.5 hover:underline cursor-pointer">View in Feed →</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  // =========================================================================
  // 7. CART & CHECKOUT VIEW (Single Clean Invoice Summary + Working Controls)
  // =========================================================================
  function getCartTrendingPicksState() {
    const allProducts = (Store && typeof Store.getProducts === 'function' ? Store.getProducts() : []) || [];
    const products = allProducts.filter(Boolean).slice(0, 4);
    const hasSynced = typeof Store?.hasCatalogSynced === 'function' ? Store.hasCatalogSynced() : true;
    const syncError = typeof Store?.getCatalogSyncError === 'function' ? Store.getCatalogSyncError() : null;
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
    if (Store && typeof Store.syncProductsFromSupabase === 'function') {
      Store.syncProductsFromSupabase({ force: true }).catch(() => {});
    }
  };

  function renderCartView() {
    const summary = Store.getCartSummary();
    const pinInfo = Store.getPincodeInfo();
    const isFreeUnlocked = summary.subtotal >= summary.freeShippingThreshold && summary.subtotal > 0;
    const rawCartCount = typeof Store.getCart === 'function' ? Store.getCart().length : 0;
    const isCatalogVerifying = (rawCartCount > 0 && summary.cart.length === 0 && typeof Store.hasCatalogSynced === 'function' && !Store.hasCatalogSynced());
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
              <span>Free Pan-India <span id="cart-empty-courier-name">${esc(Store.getSettings()?.defaultCourier || 'DTDC Express')}</span> on orders over ₹<span id="cart-empty-threshold">${summary.freeShippingThreshold}</span></span>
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
                const effectiveUnit = Store.getEffectiveUnitPrice(item);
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
                const publicCoupons = Store.getPublicCoupons ? Store.getPublicCoupons() : {};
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

  // =========================================================================
  // 8. ORDERS VIEW (CLEAN, MINIMAL, ZERO UNNECESSARY SCROLL)
  // =========================================================================
  function resolveOrderItemImage(item) {
    if (!item) return './product-1.webp';
    const rawImg = item.productImage || item.image || item.img || '';
    const isLegacyAsset = !rawImg || (typeof rawImg === 'string' && (rawImg.startsWith('./assets/') || rawImg.includes('via.placeholder')));
    if (!isLegacyAsset) return rawImg;
    if (item.productId && typeof Store !== 'undefined' && typeof Store.getProductById === 'function') {
      const liveProd = Store.getProductById(item.productId);
      if (liveProd && liveProd.image) return liveProd.image;
      if (liveProd && Array.isArray(liveProd.images) && liveProd.images[0]) return liveProd.images[0];
    }
    if (typeof Store !== 'undefined' && typeof Store.getProducts === 'function' && item.productName) {
      const targetName = String(item.productName).toLowerCase().trim();
      const matched = Store.getProducts().find(p => p && p.name && p.name.toLowerCase().trim() === targetName);
      if (matched && matched.image) return matched.image;
    }
    return './product-1.webp';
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

  function renderOrdersSkeletonHtml() {
    return `
      <div id="orders-loading-skeleton" class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-5 sm:pt-4 sm:pb-6 gap-4">
        <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 w-full min-h-[48px] sm:min-h-[52px] border-b border-[#e4e0d8] pb-3.5">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-full bg-surface-container-low animate-pulse"></div>
            <div class="h-7 w-36 rounded-lg bg-surface-container-low animate-pulse"></div>
          </div>
          <div class="h-10 w-full sm:w-72 rounded-[10px] bg-surface-container-low animate-pulse"></div>
        </div>
        <div class="space-y-3.5">
          ${[1, 2, 3].map(() => `
            <div class="rounded-2xl bg-white border border-[#e6e1d8] p-4 animate-pulse">
              <div class="flex items-center justify-between mb-3.5">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-full bg-surface-container-low"></div>
                  <div class="space-y-1.5">
                    <div class="h-4 w-28 rounded bg-surface-container-low"></div>
                    <div class="h-3 w-20 rounded bg-surface-container-low"></div>
                  </div>
                </div>
                <div class="h-4 w-16 rounded bg-surface-container-low"></div>
              </div>
              <div class="flex items-center gap-2.5 mb-3">
                <div class="w-14 h-14 rounded-xl bg-surface-container-low"></div>
                <div class="w-14 h-14 rounded-xl bg-surface-container-low"></div>
              </div>
              <div class="flex gap-2">
                <div class="h-8 w-24 rounded-full bg-surface-container-low"></div>
                <div class="h-8 w-24 rounded-full bg-surface-container-low"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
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
      <div class="route-view-enter flex flex-col w-full max-w-7xl mx-auto px-4 sm:px-8 pt-2.5 pb-5 sm:pt-4 sm:pb-6 gap-4">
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
              <img src="./empty-orders-vk.webp" alt="Vistāra Krafts character in an open keepsake shipping box" class="w-full h-full object-contain select-none" loading="eager" decoding="async" />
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
                            <img src="${esc(resolveOrderItemImage(it))}" alt="${esc(it.productName || 'Order item')}" loading="lazy" class="w-full h-full object-cover">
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
    const preservationStages = Array.isArray(ord.stages) && isCustomOrder && ord.stages.length >= 6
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
                    <p class="text-xs text-on-surface-variant">${isCustomOrder ? 'Bespoke Studio Order' : 'Standard Storefront Order'}</p>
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
              ` : isCustomOrder ? `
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
                    { label: 'Packed', step: 2 },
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
                      <img src="${esc(resolveOrderItemImage(it))}" alt="${esc(it.productName || 'Product')}" onclick="${pid ? `navigateTo('product', '${esc(pid)}')` : ''}" class="w-14 h-14 rounded-xl border border-[#ece8e0] bg-[#faf8f4] object-cover shrink-0 ${pid ? 'cursor-pointer' : ''}">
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

  function renderAccountView() {
    return renderOrdersView();
  }

  // =========================================================================
  // DYNAMIC SEO, GEO & AEO (SCHEMA.ORG JSON-LD @GRAPH) CONTROLLER
  // =========================================================================
  let lastSeoSnapshot = null;

  function setMetaTagValue(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    const strVal = String(value ?? '');
    el.content = strVal;
    if (typeof el.setAttribute === 'function') {
      el.setAttribute('content', strVal);
    }
  }

  function setLinkTagHref(id, hrefValue) {
    const el = document.getElementById(id);
    if (!el) return;
    const strHref = String(hrefValue ?? '');
    el.href = strHref;
    if (typeof el.setAttribute === 'function') {
      el.setAttribute('href', strHref);
    }
  }

  function buildDynamicSchemaGraph(seoCfg, routeMeta, activeProduct, activeVariant) {
    const siteUrl = seoCfg.siteUrl;
    const allProducts = (Store && typeof Store.getProducts === 'function') ? Store.getProducts() : [];
    const currentShipThreshold = (Store && typeof Store.getSettings === 'function' && Store.getSettings()?.freeShippingThreshold != null)
      ? Number(Store.getSettings().freeShippingThreshold)
      : 999;

    const orgNode = {
      '@type': ['Organization', 'OnlineStore', 'LocalBusiness'],
      '@id': `${siteUrl}/#organization`,
      name: 'Vistāra Krafts × Resin Art Memories',
      alternateName: ['Vistara Krafts', 'Resin Art Memories', '@resin.art.memories'],
      legalName: 'Vistāra Krafts India',
      url: `${siteUrl}/`,
      logo: {
        '@type': 'ImageObject',
        '@id': `${siteUrl}/#logo`,
        url: `${siteUrl}/vistara-krafts-logo.jpg`,
        contentUrl: `${siteUrl}/vistara-krafts-logo.jpg`,
        width: 512,
        height: 512,
        caption: 'Vistāra Krafts × Resin Art Memories (@resin.art.memories) Official Emblem'
      },
      image: `${siteUrl}/vistara-krafts-logo.jpg`,
      description: seoCfg.defaultDescription,
      email: 'support@vistarakrafts.com',
      telephone: '+91-70022-70886',
      priceRange: '₹299 - ₹12,999',
      currenciesAccepted: 'INR',
      paymentAccepted: 'UPI, Google Pay, PhonePe, Paytm, Credit Card, Debit Card, NetBanking',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Guwahati Studio & Keepsake Atelier',
        addressLocality: 'Guwahati',
        addressRegion: 'Assam',
        postalCode: seoCfg.geo.postalCode || '781001',
        addressCountry: seoCfg.geo.country || 'IN'
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: seoCfg.geo.latitude || 26.1445,
        longitude: seoCfg.geo.longitude || 91.7362
      },
      areaServed: [
        'IN',
        { '@type': 'Country', name: 'India' },
        { '@type': 'City', name: 'Bengaluru' },
        { '@type': 'City', name: 'Mumbai' },
        { '@type': 'City', name: 'New Delhi' },
        { '@type': 'City', name: 'Hyderabad' },
        { '@type': 'City', name: 'Chennai' },
        { '@type': 'City', name: 'Pune' },
        { '@type': 'City', name: 'Kolkata' },
        { '@type': 'City', name: 'Ahmedabad' },
        { '@type': 'City', name: 'Jaipur' }
      ],
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        '@id': `${siteUrl}/#return-policy`,
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 7,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn'
      },
      sameAs: [
        'https://www.instagram.com/resin.art.memories?utm_source=qr',
        'https://www.instagram.com/resin.art.memories',
        seoCfg.futureCustomDomain || 'https://vistarakrafts.com'
      ]
    };

    const websiteNode = {
      '@type': 'WebSite',
      '@id': `${siteUrl}/#website`,
      url: `${siteUrl}/`,
      name: 'Vistāra Krafts (@resin.art.memories) — Epoxy Resin & Bridal Keepsakes',
      inLanguage: 'en-IN',
      publisher: { '@id': `${siteUrl}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${siteUrl}/#/catalog?q={search_term_string}`
        },
        'query-input': 'required name=search_term_string'
      }
    };

    const webPageNode = {
      '@type': routeMeta.pageSchemaType || 'WebPage',
      '@id': `${routeMeta.canonicalUrl}#webpage`,
      url: routeMeta.canonicalUrl,
      name: routeMeta.title,
      description: routeMeta.description,
      inLanguage: 'en-IN',
      isPartOf: { '@id': `${siteUrl}/#website` },
      about: { '@id': `${siteUrl}/#organization` },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['meta[name="description"]', 'h1', 'h2']
      }
    };

    const breadcrumbNode = {
      '@type': 'BreadcrumbList',
      '@id': `${routeMeta.canonicalUrl}#breadcrumb`,
      itemListElement: routeMeta.breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: crumb.url
      }))
    };

    const normalizeImageUrl = (rawImg) => {
      const str = String(rawImg || '').trim();
      if (!str) return `${siteUrl}/vistara-krafts-logo.jpg`;
      if (/^https?:\/\//i.test(str) || str.startsWith('data:')) return str;
      return `${siteUrl}/${str.replace(/^\/+/, '')}`;
    };

    const mapProductToSchema = (prod, isPrimaryActive) => {
      const specsObj = (prod.specs && typeof prod.specs === 'object') ? prod.specs : {};
      const specsList = [
        { '@type': 'PropertyValue', name: 'Mix Ratio by Weight', value: String(specsObj.mixRatioWeight || prod.ratio || 'Custom Blend') },
        { '@type': 'PropertyValue', name: 'Dynamic Viscosity', value: String(specsObj.viscosity || prod.viscosity || 'Precision Tuned') },
        { '@type': 'PropertyValue', name: 'Max Single Pour Depth', value: String(specsObj.maxDepth || prod.pourDepth || 'Up to 50mm') },
        { '@type': 'PropertyValue', name: 'Full Glass Cure', value: String(specsObj.fullCure || prod.cureTime || '24 hrs') },
        { '@type': 'PropertyValue', name: 'HSN Code', value: String(specsObj.hsnCode || '39073010 (18% GST)') }
      ];
      Object.entries(specsObj).forEach(([k, v]) => {
        if (!['mixRatioWeight', 'viscosity', 'maxDepth', 'fullCure', 'hsnCode'].includes(k)) {
          specsList.push({
            '@type': 'PropertyValue',
            name: k,
            value: String(v)
          });
        }
      });

      const prodReviews = (AppState.reviews && AppState.reviews[prod.id]) || [];
      const schemaReviews = prodReviews.length > 0
        ? prodReviews.map(r => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: String(r.author || 'Verified Patron').trim() },
            reviewRating: { '@type': 'Rating', ratingValue: String(r.rating || 5), bestRating: '5' },
            reviewBody: String(r.text || '')
          }))
        : [
            {
              '@type': 'Review',
              author: { '@type': 'Person', name: 'Verified Vistāra Patron' },
              reviewRating: { '@type': 'Rating', ratingValue: '5', bestRating: '5' },
              reviewBody: `${prod.name} delivered optical-grade clarity and zero micro-bubbles in ambient workshop conditions.`
            }
          ];

      const selectedPrice = Number((isPrimaryActive && activeVariant && activeVariant.price) ? activeVariant.price : (prod.price || 1299));
      const currentShipThreshold = (Store && typeof Store.getSettings === 'function' && Store.getSettings()?.freeShippingThreshold != null)
        ? Number(Store.getSettings().freeShippingThreshold)
        : 999;
      const shippingFeeValue = selectedPrice >= currentShipThreshold ? '0' : '99';
      const skuVal = prod.sku || `VK-${String(prod.id).toUpperCase()}`;

      const productSchema = {
        '@type': 'Product',
        '@id': `${siteUrl}/#/product/${prod.id}${isPrimaryActive ? '#active-product' : '#product'}`,
        productID: prod.id,
        sku: skuVal,
        mpn: skuVal,
        name: isPrimaryActive && activeVariant ? `${prod.name} (${activeVariant.label})` : prod.name,
        description: prod.subtitle || `${prod.name} — Handcrafted by Vistāra Krafts × Resin Art Memories (@resin.art.memories).`,
        image: normalizeImageUrl(prod.image),
        url: `${siteUrl}/#/product/${prod.id}`,
        category: prod.category || 'keepsakes',
        brand: {
          '@type': 'Brand',
          name: String(prod.id).startsWith('ram-')
            ? 'Resin Art Memories (@resin.art.memories)'
            : 'Vistāra Krafts'
        },
        offers: {
          '@type': 'Offer',
          url: `${siteUrl}/#/product/${prod.id}`,
          priceCurrency: 'INR',
          price: String(selectedPrice),
          priceValidUntil: '2027-12-31',
          validFrom: '2026-01-01',
          itemCondition: 'https://schema.org/NewCondition',
          availability: prod.inStock !== false ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          seller: { '@id': `${siteUrl}/#organization` },
          hasMerchantReturnPolicy: { '@id': `${siteUrl}/#return-policy` },
          shippingDetails: {
            '@type': 'OfferShippingDetails',
            shippingRate: { '@type': 'MonetaryAmount', value: shippingFeeValue, currency: 'INR' },
            shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'IN' },
            deliveryTime: {
              '@type': 'ShippingDeliveryTime',
              handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
              transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 5, unitCode: 'DAY' }
            }
          }
        },
        ...(schemaReviews && schemaReviews.length > 0 ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: String((schemaReviews.reduce((acc, r) => acc + (Number(r.reviewRating?.ratingValue) || 5), 0) / schemaReviews.length).toFixed(1)),
            reviewCount: String(schemaReviews.length),
            bestRating: '5',
            worstRating: '1'
          }
        } : {}),
        review: schemaReviews,
        additionalProperty: specsList
      };

      return productSchema;
    };

    const itemListNode = {
      '@type': 'ItemList',
      '@id': `${siteUrl}/#catalog-list`,
      name: 'Vistāra Krafts × Resin Art Memories Complete Product Catalogue',
      numberOfItems: allProducts.length,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      itemListElement: allProducts.map((p, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: mapProductToSchema(p, false)
      }))
    };

    const faqNode = {
      '@type': 'FAQPage',
      '@id': `${siteUrl}/#faq`,
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How do I preserve my wedding varmala or bridal bouquet in epoxy resin across India?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Book a commission on the Vistāra Krafts Custom Bridal Studio (#/custom-studio). Keep your flowers in a refrigerator (4°C–8°C, never frozen) wrapped in breathable paper. Vistāra Krafts arranges doorstep flower pickup across 28,000+ Indian PIN codes, performs 7-day silica gel chromatic dehydration, and casts your flowers in 50mm museum-grade HALS UV-stabilized 2:1 deep-pour epoxy.'
          }
        },
        {
          '@type': 'Question',
          name: 'How much epoxy resin do I need for my mould dimensions?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Multiply Length (cm) × Width (cm) × Depth (cm) for rectangular moulds (or π × r² × Depth for circular moulds) to find volume in cm³, then multiply by 1.1 g/cm³ epoxy density. For 3:1 Casting Resin, split total weight into 75% Part A Resin and 25% Part B Hardener. For 2:1 Deep Pour Epoxy, split into 66.7% Part A and 33.3% Part B. For 1:1 Art Doming Resin, split 50% Part A and 50% Part B.'
          }
        },
        {
          '@type': 'Question',
          name: 'Which epoxy resin is best for deep river tables vs coasters and ocean trays?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Use River Flow 2:1 Deep Pour Epoxy (SKU: VK-EPX-201-3KG) for pours between 20mm and 50mm such as live-edge river tables and bridal floral blocks. Use UltraClear 3:1 Casting Resin (SKU: VK-EPX-301-12K) for 5mm to 20mm casts, and High-Gloss 1:1 Art & Doming Resin (SKU: VK-HG-11-500) for high-gloss surface coats and ocean wave lacing.'
          }
        },
        {
          '@type': 'Question',
          name: 'Does Vistāra Krafts epoxy resin turn yellow in Indian sunlight and humidity?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'No. Every Vistāra Krafts epoxy resin formulation is engineered with dual HALS (Hindered Amine Light Stabilizers) and benzotriazole UV absorbers, plus tropical moisture-resistant cycloaliphatic hardeners rated for up to 85% relative humidity in Indian coastal and monsoon climates.'
          }
        },
        {
          '@type': 'Question',
          name: 'Do you provide tax invoices, express shipping, and instant UPI payments in India?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: `Yes. Every order includes an official retail tax invoice with all taxes included. Orders above ₹${currentShipThreshold.toLocaleString('en-IN')} qualify for free express shipping via ${esc(Store.getSettings()?.defaultCourier || 'DTDC Express')} and Speed Post across 28,000+ Indian PIN codes, with instant UPI, Credit/Debit Cards, and NetBanking supported.`
          }
        }
      ]
    };

    const howToVarmalaNode = {
      '@type': 'HowTo',
      '@id': `${siteUrl}/#howto-varmala-preservation`,
      name: 'How to Preserve a Wedding Varmala or Bridal Bouquet in Museum-Grade Epoxy Resin',
      description: '5-stage archival floral preservation protocol by Vistāra Krafts × @resin.art.memories.',
      totalTime: 'P21D',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'INR', value: '2999' },
      step: [
        { '@type': 'HowToStep', position: 1, name: 'Chilled Flower Care & Doorstep Pickup', text: 'Refrigerate garlands at 4°C–8°C in breathable newspaper and schedule doorstep flower pickup.' },
        { '@type': 'HowToStep', position: 2, name: '7-Day Silica Gel Chromatic Dehydration', text: 'Submerge petals in fine optical silica crystals to lock in natural crimson, pastel, and ivory pigments.' },
        { '@type': 'HowToStep', position: 3, name: 'Bespoke Layout & WhatsApp Mockup Approval', text: 'Approve the 1:1 floral arrangement, 24K gold leaf accents, and custom calligraphy tag before pouring.' },
        { '@type': 'HowToStep', position: 4, name: 'Vacuum-Degassed Multi-Layer 2:1 Deep Pour', text: 'Cast in 12mm thermal-controlled stages up to 50mm depth inside a dust-free cleanroom.' },
        { '@type': 'HowToStep', position: 5, name: '5000-Grit Diamond Polish & Insured Delivery', text: 'Wet-sand, buff to optical refraction, and ship via insured express courier across India.' }
      ]
    };

    const howToMixingNode = {
      '@type': 'HowTo',
      '@id': `${siteUrl}/#howto-epoxy-mixing`,
      name: 'How to Measure, Mix, and Pour 3:1 & 2:1 Crystal Epoxy Resin Without Bubbles',
      description: 'Craft protocol for achieving glass-clear, bubble-free epoxy resin casts in Indian ambient temperatures (24°C–30°C).',
      totalTime: 'PT45M',
      estimatedCost: { '@type': 'MonetaryAmount', currency: 'INR', value: '1299' },
      supply: [
        { '@type': 'HowToSupply', name: 'Vistāra Krafts UltraClear 3:1 or River Flow 2:1 Epoxy Resin Kit' },
        { '@type': 'HowToSupply', name: 'Chameleon Aurora Mica Pigment or Ocean Paste' }
      ],
      tool: [
        { '@type': 'HowToTool', name: 'Digital Precision Gram Scale (0.1g accuracy)' },
        { '@type': 'HowToTool', name: 'Silicone Mixing Spatula & Graduated Cup' },
        { '@type': 'HowToTool', name: 'Butane Micro-Torch or Heat Gun' }
      ],
      step: [
        { '@type': 'HowToStep', position: 1, name: 'Weigh Part A & Part B on Digital Gram Scale', text: 'Tare your mixing cup on a digital scale. Pour 3 parts Part A Resin to 1 part Part B Hardener by weight (or 2:1 for Deep Pour) — never measure weight-ratio systems by volume.' },
        { '@type': 'HowToStep', position: 2, name: 'Slow Fold Mixing for 4 Minutes', text: 'Stir slowly in one direction for 3 to 4 minutes, scraping the cup walls and bottom stick to eliminate unmixed striations without whipping air into the resin.' },
        { '@type': 'HowToStep', position: 3, name: '5-Minute Degas Rest & Pour', text: 'Let the mixed cup sit for 5 minutes so micro-bubbles rise, then pour in a thin laminar stream into your levelled silicone mold.' },
        { '@type': 'HowToStep', position: 4, name: 'Surface Torch Pass & Dust Cover', text: 'Pass a warm heat gun or micro-torch 15cm above the surface for 2 seconds to pop surface tension bubbles, then cover with a dust dome for 24–72 hours.' }
      ]
    };

    const graph = [orgNode, websiteNode, webPageNode, breadcrumbNode];
    if (activeProduct) {
      graph.push(mapProductToSchema(activeProduct, true));
    }
    graph.push(itemListNode, faqNode, howToVarmalaNode, howToMixingNode);

    return {
      '@context': 'https://schema.org',
      '@graph': graph
    };
  }

  let lastAnimatedConfirmedOrderId = '';

  function renderOrderConfirmedView() {
    const targetId = String(AppState.confirmedOrderId || '').replace(/^#/, '').trim();
    const orders = (Store && typeof Store.getOrders === 'function' ? Store.getOrders() : []) || [];
    const order = targetId ? (orders.find(o => {
      const num = String(o.orderNumber || o.orderId || '').replace(/^#/, '').trim();
      const iid = String(o.id || '').trim();
      const rzpId = String(o.razorpayOrderId || o.razorpay_order_id || '').trim();
      return (num === targetId || iid === targetId || rzpId === targetId);
    }) || null) : null;

    const st = String(order?.orderStatus || order?.status || '').toLowerCase().trim();
    const paySt = String(order?.paymentStatus || order?.payment_status || '').toLowerCase().trim();
    const isCancelledOrFailed = st === 'cancelled' || st === 'failed' || st === 'payment_failed' || st === 'pending_payment' || st === 'pending' || paySt === 'failed' || (paySt && paySt !== 'paid');
    if (order && (st === 'failed' || st === 'payment_failed' || paySt === 'failed')) {
      return renderPaymentFailedView('This payment could not be completed. No amount was captured and your bag items remain saved.');
    }
    const isVerifiedConfirmed = Boolean(order && !order.isOfflineBackup && !isCancelledOrFailed);

    if (!isVerifiedConfirmed) {
      const isReconciling = Boolean(AppState.orderReconcilePending || (targetId && Store && typeof Store.syncOrdersFromSupabase === 'function'));
      return `
        <div class="route-view-enter flex flex-col items-center justify-center w-full max-w-lg mx-auto px-4 sm:px-8 py-12 sm:py-16 text-center gap-5">
          <div class="w-12 h-12 rounded-full bg-[#fdf6f3] border border-[#e4e0d8] flex items-center justify-center text-[#9e3322]">
            <span class="material-symbols-outlined text-2xl animate-spin" aria-hidden="true">progress_activity</span>
          </div>
          <div class="space-y-2">
            <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight">
              ${isReconciling ? 'Finalizing Your Order' : 'Checking Order Status'}
            </h1>
            <p class="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
              Your payment was received and we are confirming your order record. No additional payment is needed.
            </p>
          </div>
          <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button type="button" onclick="window.reconcileConfirmedOrderView()" class="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all active:scale-95">
              Refresh Status
            </button>
            <button type="button" onclick="window.navigateTo('orders')" class="min-h-[44px] px-6 py-2.5 rounded-xl bg-white border border-[#e4e0d8] hover:border-primary text-primary text-xs sm:text-sm font-bold cursor-pointer transition-all">
              View My Orders
            </button>
          </div>
        </div>
      `;
    }

    const displayId = String(order.orderId || order.orderNumber || order.id || targetId).replace(/^#/, '');
    const displayAmount = formatINR(Number(order.total || order.amount || 0));
    const shouldAnimateEntry = lastAnimatedConfirmedOrderId !== displayId;
    if (shouldAnimateEntry) {
      lastAnimatedConfirmedOrderId = displayId;
    }

    return `
      <div id="vk-order-confirmed-view" data-confirmed-order-id="${esc(displayId)}" class="${shouldAnimateEntry ? 'route-view-enter ' : ''}w-full max-w-md mx-auto px-4 sm:px-6 pt-2 pb-6 sm:pt-4 sm:pb-8 text-center flex flex-col items-center gap-3">
        <img src="/order-confirmed-vk-v2.webp" alt="Vistāra Krafts mascot celebrating confirmed parcel" width="160" height="160" loading="eager" decoding="async" class="w-40 sm:w-44 aspect-square h-auto object-contain select-none ${shouldAnimateEntry ? 'vk-mascot-enter ' : ''}shrink-0" />

        <div class="space-y-1 max-w-sm">
          <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight leading-tight">It's Official!</h1>
          <p class="text-sm sm:text-base font-semibold text-primary">Your order is confirmed.</p>
          <p class="text-xs sm:text-sm text-on-surface-variant leading-snug pt-0.5">
            Thank you for choosing Vistāra Krafts. We'll keep you updated as your order makes its way to you.
          </p>
        </div>

        <div class="w-full rounded-2xl bg-white border border-[#e4e0d8] shadow-xs overflow-hidden text-left">
          <div class="px-4 py-2 bg-[#faf8f5] border-b border-[#e4e0d8]">
            <h2 class="text-[11px] font-bold text-primary uppercase tracking-wider">Order summary</h2>
          </div>
          <table class="w-full text-xs sm:text-sm">
            <tbody class="divide-y divide-[#e4e0d8]">
              <tr>
                <td class="px-4 py-2 text-on-surface-variant font-medium">Order ID</td>
                <td class="px-4 py-2 text-right font-mono font-bold text-primary">#${esc(displayId)}</td>
              </tr>
              <tr>
                <td class="px-4 py-2 text-on-surface-variant font-medium">Payment</td>
                <td class="px-4 py-2 text-right font-semibold text-[#266b4e]">Successful</td>
              </tr>
              <tr>
                <td class="px-4 py-2 text-on-surface-variant font-medium">Amount paid</td>
                <td class="px-4 py-2 text-right font-spec-numeral font-bold text-primary">${esc(displayAmount)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="w-full flex flex-col sm:flex-row gap-2 pt-0.5">
          <button type="button" onclick="window.navigateTo('orders')" class="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all active:scale-95">
            View My Order
          </button>
          <button type="button" onclick="window.navigateTo('catalog', 'all')" class="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#e4e0d8] hover:border-primary text-primary text-xs sm:text-sm font-bold cursor-pointer transition-all active:scale-95">
            Continue Shopping
          </button>
        </div>
      </div>
    `;
  }

  function renderPaymentFailedView(overrideMsg = '') {
    const msg = String(overrideMsg || AppState.paymentFailureReason || 'Your payment could not be completed. No order was placed and your bag items remain saved.').trim();
    return `
      <div id="vk-payment-failed-view" class="route-view-enter w-full max-w-md mx-auto px-4 sm:px-6 pt-2 pb-6 sm:pt-4 sm:pb-8 text-center flex flex-col items-center gap-3">
        <img src="/payment-failed-vk.webp" alt="Vistāra Krafts mascot showing a failed payment" width="160" height="176" loading="eager" decoding="async" class="w-40 sm:w-44 h-auto object-contain select-none vk-mascot-enter shrink-0" />
        <div class="space-y-1 max-w-sm">
          <h1 class="font-serif text-2xl sm:text-3xl text-primary font-bold tracking-tight leading-tight">Payment Not Completed</h1>
          <p class="text-xs sm:text-sm text-on-surface-variant leading-snug pt-0.5">
            ${esc(msg)}
          </p>
        </div>
        <div class="w-full flex flex-col sm:flex-row gap-2 pt-1">
          <button type="button" onclick="window.retryFailedPaymentCheckout()" class="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all active:scale-95">
            Try Payment Again
          </button>
          <button type="button" onclick="window.navigateTo('cart')" class="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#e4e0d8] hover:border-primary text-primary text-xs sm:text-sm font-bold cursor-pointer transition-all active:scale-95">
            Back to Bag
          </button>
        </div>
      </div>
    `;
  }

  window.retryFailedPaymentCheckout = function () {
    const mode = AppState.checkoutMode === 'buy_now'
      ? 'buy_now'
      : (AppState.checkoutMode === 'custom_studio' ? 'custom_studio' : 'cart');
    if (typeof window.openCheckoutModal === 'function') {
      window.openCheckoutModal(mode);
    } else {
      window.navigateTo('cart');
    }
  };

  window.reconcileConfirmedOrderView = async function () {
    if (Store && typeof Store.syncOrdersFromSupabase === 'function') {
      try { await Store.syncOrdersFromSupabase(); } catch (_e) {}
    }
    renderActiveView({ preserveScroll: true });
  };

  // =========================================================================
  // 9. CUSTOM 404 NOT FOUND VIEW (Reliable UX for Non-Technical Users)
  // =========================================================================
  function render404View() {
    return `
      <div class="route-view-enter flex flex-col items-center justify-center w-full max-w-2xl mx-auto px-4 sm:px-8 py-10 sm:py-16 text-center gap-5">
        <div class="relative w-64 sm:w-80 flex items-center justify-center">
          <img src="/404-lego-vk.webp" alt="Confused LEGO character in a Vistara Krafts hoodie looking at a 404 signpost" class="w-full h-auto object-contain mix-blend-multiply select-none" width="320" height="213" loading="eager">
        </div>

        <div class="space-y-3 max-w-lg">
          <h1 class="font-headline-lg font-serif text-3xl sm:text-4xl text-primary font-bold tracking-tight">
            Oops! Took a Wrong Turn?
          </h1>
          <p class="text-sm sm:text-base text-on-surface-variant leading-relaxed">
            Looks like the page you're looking for has wandered off. But there's still plenty to discover at Vistara Krafts.
          </p>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button type="button" onclick="window.navigateTo('home')" class="min-h-[46px] px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-xs">
            <span>Back to Home</span>
          </button>
          <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[46px] px-6 py-2.5 rounded-xl bg-white border border-[#e4e0d8] hover:border-secondary hover:bg-surface-container-low text-primary text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95 shadow-2xs">
            <span>Explore Catalogue</span>
          </button>
        </div>

        <p class="text-xs font-medium text-on-surface-variant/80 tracking-wide pt-1">
          Error 404 · Page not found
        </p>
      </div>
    `;
  }

  function render500View(errorDetails = '') {
    const traceId = 'VK-ERR-' + Math.random().toString(36).slice(2, 8).toUpperCase() + '-' + Date.now().toString(36).toUpperCase();
    return `
      <div class="route-view-enter flex flex-col items-center justify-center w-full max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-16 text-center gap-6">
        <!-- Back Navigation Button -->
        <div class="self-start">
          <button type="button" onclick="window.handleBackButton('home')" aria-label="Go back to previous page" class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary/80 hover:text-primary min-h-[44px] py-1 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors cursor-pointer w-fit">
            <span class="material-symbols-outlined text-sm" aria-hidden="true">arrow_back</span>
            <span>Back to Previous Page</span>
          </button>
        </div>

        <!-- Vistāra Krafts Error 500 Mascot Illustration -->
        <div class="relative w-56 sm:w-72 flex items-center justify-center">
          <img src="/500-lego-vk.webp" alt="Vistāra Krafts mascot beside a 500 error monitor" width="280" height="210" loading="eager" decoding="async" class="w-full h-auto object-contain select-none vk-mascot-enter" />
        </div>

        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#fdf6f3] border border-[#9e3322]/20 text-[#9e3322] text-xs font-bold uppercase tracking-wider">
          <span class="material-symbols-outlined text-sm" aria-hidden="true">precision_manufacturing</span>
          <span>HTTP 500 • System Interruption</span>
        </div>

        <div class="space-y-3 max-w-xl">
          <h1 class="font-headline-lg font-serif text-3xl sm:text-5xl text-primary font-bold tracking-tight">
            Temporary Connection Issue
          </h1>
          <p class="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
            We're having trouble connecting to the server. <strong>Your cart and items are completely safe.</strong> Please check your connection or refresh the page.
          </p>
        </div>

        <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button type="button" onclick="window.location.reload()" class="min-h-[48px] px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-base" aria-hidden="true">refresh</span>
            <span>Retry Request</span>
          </button>
          <button type="button" onclick="window.navigateTo('catalog', 'all')" class="min-h-[48px] px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary/90 text-on-secondary text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-base" aria-hidden="true">inventory_2</span>
            <span>Browse Catalogue</span>
          </button>
          <a href="https://wa.me/919876543210?text=Hello%20Vistara%20Krafts%20Team,%20I%20experienced%20a%20500%20server%20interruption%20on%20the%20website" target="_blank" rel="noopener noreferrer" class="min-h-[48px] px-5 py-2.5 rounded-xl bg-white border border-[#e4e0d8] hover:bg-surface-container-low text-primary text-xs font-bold inline-flex items-center gap-2 shadow-2xs">
            <span class="material-symbols-outlined text-base text-[#25D366]" aria-hidden="true">chat</span>
            <span>WhatsApp Concierge</span>
          </a>
        </div>

        <div class="p-3.5 rounded-xl bg-[#faf8f5] border border-[#e4e0d8] max-w-md w-full text-left flex items-start gap-3 shadow-2xs">
          <span class="material-symbols-outlined text-[#d4af37] text-base mt-0.5" aria-hidden="true">verified_user</span>
          <div class="text-[11px] text-on-surface-variant">
            <p class="font-bold text-primary flex items-center gap-1.5">
              <span>Your Cart & Data Are Safe</span>
              <span class="inline-block w-1.5 h-1.5 rounded-full bg-[#266b4e]"></span>
            </p>
            <p class="text-on-surface-variant/80 mt-0.5">All customer inputs and items are cached safely in your browser. Cloud edge auto-healing is in progress.</p>
            <p class="font-mono text-[10px] text-on-surface-variant/60 mt-1">Trace ID: ${traceId}</p>
          </div>
        </div>
      </div>
    `;
  }
  window.render500View = render500View;


  function updateRouteSeoAndSchema() {
    if (typeof document === 'undefined') return null;
    const seoCfg = (Store && typeof Store.getSeoConfig === 'function')
      ? Store.getSeoConfig()
      : {
          siteUrl: String(window.VISTARA_SITE_URL || 'https://www.vistarakrafts.com').replace(/\/+$/, ''),
          futureCustomDomain: 'https://vistarakrafts.com',
          defaultTitle: 'Vistāra Krafts — Resin Art & Raw Materials | Guwahati',
          defaultDescription: 'Official Vistāra Krafts × Resin Art Memories (@resin.art.memories) Storefront.',
          defaultKeywords: 'Vistara Krafts, Resin Art Memories, @resin.art.memories, bridal varmala preservation India, epoxy resin kit India',
          locale: 'en_IN',
          currency: 'INR',
          geo: {
            country: 'IN',
            region: 'IN-AS',
            placename: 'Guwahati, Assam, India',
            postalCode: '781001',
            latitude: 26.1445,
            longitude: 91.7362,
            position: '26.1445;91.7362',
            icbm: '26.1445, 91.7362'
          }
        };

    const siteUrl = String(window.VISTARA_SITE_URL || seoCfg.siteUrl || 'https://www.vistarakrafts.com').replace(/\/+$/, '');
    seoCfg.siteUrl = siteUrl;

    const toAbsImageUrl = (rawImg) => {
      const str = String(rawImg || '').trim();
      if (!str) return `${siteUrl}/vistara-krafts-logo.jpg`;
      if (/^https?:\/\//i.test(str) || str.startsWith('data:')) return str;
      return `${siteUrl}/${str.replace(/^\/+/, '')}`;
    };

    const route = AppState.currentRoute || 'home';
    let routeMeta = {
      route,
      title: seoCfg.defaultTitle,
      description: seoCfg.defaultDescription,
      keywords: seoCfg.defaultKeywords,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      canonicalUrl: `${siteUrl}/`,
      ogType: 'website',
      ogImage: `${siteUrl}/vistara-krafts-logo.jpg`,
      priceAmount: '299',
      priceCurrency: 'INR',
      availability: 'instock',
      pageSchemaType: 'WebPage',
      breadcrumbs: [
        { name: 'Vistāra Krafts Home', url: `${siteUrl}/` }
      ]
    };

    let activeProduct = null;
    let activeVariant = null;

    if (route === 'product') {
      activeProduct = Store.getProductById(AppState.currentProductId) || (Store.getProducts && Store.getProducts()[0]);
      if (activeProduct) {
        activeVariant = (activeProduct.variants && activeProduct.variants[AppState.selectedVariantIdx]) ||
          (activeProduct.variants && activeProduct.variants[0]) ||
          { label: 'Standard Edition', price: activeProduct.price || 1299, regularPrice: activeProduct.regularPrice || activeProduct.price || 1299 };
        const priceNum = Number(activeVariant.price || activeProduct.price || 1299);
        const canonicalUrl = `${siteUrl}/product/${encodeURIComponent(activeProduct.id)}`;
        const prodName = activeProduct.name || 'Vistāra Krafts Edition';
        const prodShort = activeProduct.shortName || prodName;
        const prodSku = activeProduct.sku || `VK-${String(activeProduct.id).toUpperCase()}`;
        const prodSubtitle = activeProduct.subtitle || `${prodName} — Handcrafted by Vistāra Krafts × Resin Art Memories (@resin.art.memories)`;
        const prodRatio = activeProduct.ratio || 'Custom Keepsakes';
        const prodDepth = activeProduct.pourDepth || 'Up to 50mm';
        const prodCure = activeProduct.cureTime || '24 hrs';
        const prodPotLife = activeProduct.potLife || '45 mins';
        const realReviews = (AppState.reviews && AppState.reviews[activeProduct.id]) || [];
        const prodReviewsCount = realReviews.length;
        const prodRating = prodReviewsCount > 0
          ? Number((realReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / prodReviewsCount).toFixed(1))
          : 0;
        const prodCategory = activeProduct.category || 'keepsakes';
        const varLabel = activeVariant.label || 'Standard Edition';

        routeMeta = {
          route: 'product',
          productId: activeProduct.id,
          sku: prodSku,
          variantLabel: varLabel,
          title: `${prodName} (${varLabel} — ₹${priceNum.toLocaleString('en-IN')}) | Vistāra Krafts (@resin.art.memories)`,
          description: `${prodSubtitle}. SKU: ${prodSku}. Mix Ratio: ${prodRatio}, Max Pour Depth: ${prodDepth}, Cure Time: ${prodCure}, Pot Life: ${prodPotLife}. Pan-India Express Delivery.`,
          keywords: `${prodName}, ${prodShort}, ${prodSku}, ${varLabel}, ${prodCategory} epoxy resin India, Vistara Krafts, @resin.art.memories`,
          robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
          canonicalUrl,
          ogType: 'product',
          ogImage: toAbsImageUrl(activeProduct.image),
          priceAmount: String(priceNum),
          priceCurrency: 'INR',
          availability: activeProduct.inStock !== false ? 'instock' : 'oos',
          pageSchemaType: 'ItemPage',
          breadcrumbs: [
            { name: 'Vistāra Krafts Home', url: `${siteUrl}/` },
            { name: 'Epoxy & Keepsake Catalogue', url: `${siteUrl}/#/catalog` },
            { name: prodShort, url: canonicalUrl }
          ]
        };
      }
    } else if (route === 'catalog') {
      const catLabel = AppState.catalogCategory && AppState.catalogCategory !== 'all'
        ? AppState.catalogCategory.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
        : 'All Formulations & Bridal Keepsakes';
      const canonicalUrl = `${siteUrl}/#/catalog`;
      routeMeta = {
        ...routeMeta,
        title: `Shop ${catLabel} — Epoxy Resin Kits & Varmala Keepsakes | Vistāra Krafts (@resin.art.memories)`,
        description: `Browse Vistāra Krafts (${catLabel}): ASTM D-4236 certified 3:1 casting epoxy, 2:1 deep-pour river table resin, bridal varmala preservation blocks, UV resin, chameleon mica pigments & silicone geode molds with Pan-India shipping.`,
        canonicalUrl,
        pageSchemaType: 'CollectionPage',
        breadcrumbs: [
          { name: 'Vistāra Krafts Home', url: `${siteUrl}/` },
          { name: `Catalogue (${catLabel})`, url: canonicalUrl }
        ]
      };
    } else if (route === 'custom-studio') {
      const canonicalUrl = `${siteUrl}/#/custom-studio`;
      const shapePrice = (AppState.customBuilder && AppState.customBuilder.shapePrice) || 4499;
      routeMeta = {
        ...routeMeta,
        title: `Custom Bridal Varmala Preservation & Epoxy Pour Calculator | Vistāra Krafts (@resin.art.memories)`,
        description: `Commission a bespoke 50mm museum-grade bridal varmala or wedding bouquet resin block with free Pan-India courier flower pickup, or calculate exact Part A + Part B epoxy resin weight with our interactive calculator.`,
        canonicalUrl,
        priceAmount: String(shapePrice),
        pageSchemaType: 'WebPage',
        breadcrumbs: [
          { name: 'Vistāra Krafts Home', url: `${siteUrl}/` },
          { name: 'Custom Bridal Varmala & Pour Calculator', url: canonicalUrl }
        ]
      };
    } else if (route === 'social') {
      const canonicalUrl = `${siteUrl}/#/social`;
      routeMeta = {
        ...routeMeta,
        title: `@resin.art.memories Community Feed & Shoppable Reels | Vistāra Krafts India`,
        description: `Explore 50,000+ community creations, bridal varmala unboxings, ocean wave charcuterie pours, and deep-pour river table tutorials from @resin.art.memories.`,
        canonicalUrl,
        priceAmount: '1299',
        pageSchemaType: 'CollectionPage',
        breadcrumbs: [
          { name: 'Vistāra Krafts Home', url: `${siteUrl}/` },
          { name: '@resin.art.memories Community Feed', url: canonicalUrl }
        ]
      };
    } else if (route === 'wishlist' || route === 'cart' || route === 'account' || route === 'orders' || route === 'profile') {
      const canonicalUrl = `${siteUrl}/#/${route}`;
      const routeLabels = {
        wishlist: 'Wishlist',
        cart: 'Shopping Bag',
        account: 'My Orders',
        orders: 'My Orders',
        profile: 'Account & Shipping Address'
      };
      routeMeta = {
        ...routeMeta,
        title: `${routeLabels[route]} | Vistāra Krafts (@resin.art.memories)`,
        description: `Manage your ${routeLabels[route]} at Vistāra Krafts × Resin Art Memories (@resin.art.memories).`,
        robots: 'noindex, follow',
        canonicalUrl,
        breadcrumbs: [
          { name: 'Vistāra Krafts Home', url: `${siteUrl}/` },
          { name: routeLabels[route], url: canonicalUrl }
        ]
      };
    } else if (route === '404') {
      const canonicalUrl = `${siteUrl}/#/404`;
      routeMeta = {
        ...routeMeta,
        title: '404 • Page Not Found | Vistāra Krafts (@resin.art.memories)',
        description: 'The artisan keepsake or craft material page you are looking for was not found. Browse our catalogue or return to home.',
        robots: 'noindex, nofollow',
        canonicalUrl,
        breadcrumbs: [
          { name: 'Vistāra Krafts Home', url: `${siteUrl}/` },
          { name: '404 Not Found', url: canonicalUrl }
        ]
      };
    }

    document.title = routeMeta.title;
    setMetaTagValue('meta-title', routeMeta.title);
    setMetaTagValue('meta-description', routeMeta.description);
    setMetaTagValue('meta-keywords', routeMeta.keywords);
    setMetaTagValue('meta-robots', routeMeta.robots);
    setMetaTagValue('meta-googlebot', routeMeta.robots);
    setMetaTagValue('meta-bingbot', routeMeta.robots);

    setLinkTagHref('link-canonical', routeMeta.canonicalUrl);
    setLinkTagHref('link-hreflang-in', routeMeta.canonicalUrl);
    setLinkTagHref('link-hreflang-en', routeMeta.canonicalUrl);
    setLinkTagHref('link-hreflang-default', routeMeta.canonicalUrl);

    setMetaTagValue('og-type', routeMeta.ogType);
    setMetaTagValue('og-url', routeMeta.canonicalUrl);
    setMetaTagValue('og-title', routeMeta.title);
    setMetaTagValue('og-description', routeMeta.description);
    setMetaTagValue('og-image', routeMeta.ogImage);
    setMetaTagValue('og-price-amount', routeMeta.priceAmount);
    setMetaTagValue('og-price-currency', routeMeta.priceCurrency);
    setMetaTagValue('og-availability', routeMeta.availability);

    setMetaTagValue('twitter-url', routeMeta.canonicalUrl);
    setMetaTagValue('twitter-title', routeMeta.title);
    setMetaTagValue('twitter-description', routeMeta.description);
    setMetaTagValue('twitter-image', routeMeta.ogImage);

    const schemaJsonObj = buildDynamicSchemaGraph(seoCfg, routeMeta, activeProduct, activeVariant);
    const schemaScriptEl = document.getElementById('vistara-schema-jsonld');
    if (schemaScriptEl) {
      schemaScriptEl.textContent = JSON.stringify(schemaJsonObj);
    }

    lastSeoSnapshot = {
      ...routeMeta,
      siteUrl,
      futureCustomDomain: seoCfg.futureCustomDomain,
      geo: seoCfg.geo,
      schemaGraph: schemaJsonObj
    };
    return lastSeoSnapshot;
  }

  window.updateRouteSeoAndSchema = updateRouteSeoAndSchema;
  window.getActiveSeoSnapshot = function () {
    return lastSeoSnapshot || updateRouteSeoAndSchema();
  };

  // =========================================================================
  // MAIN VIEW MOUNT & INTERACTION HANDLERS
  // =========================================================================
  function renderActiveView(options) {
    const root = document.getElementById('app-view-root');
    if (root && AppState.currentRoute === 'cart' && (!options || options.forceRemount !== true)) {
      const renderedCards = Array.from(document.querySelectorAll('#cart-line-items-container [data-cart-item-id]'));
      if (typeof Store !== 'undefined' && typeof Store.getCartSummary === 'function') {
        const summary = Store.getCartSummary();
        if (renderedCards.length > 0) {
          const renderedIds = renderedCards.map((el) => el.getAttribute('data-cart-item-id') || '').join('|');
          const nextIds = (summary.cart || []).map((i) => String(i.cartItemId || i.productId || i.id || '')).join('|');
          if (renderedIds === nextIds) {
            reconcileCartInvoiceDom(summary);
            updateGlobalBadges();
            return;
          }
        } else if (summary.cart.length === 0 && document.getElementById('vk-empty-cart-view')) {
          const rawCartCount = typeof Store.getCart === 'function' ? Store.getCart().length : 0;
          const isCatalogVerifying = (rawCartCount > 0 && typeof Store.hasCatalogSynced === 'function' && !Store.hasCatalogSynced());
          if (!isCatalogVerifying) {
            const bannerCourier = document.getElementById('cart-empty-courier-name');
            const bannerThresh = document.getElementById('cart-empty-threshold');
            if (bannerCourier) bannerCourier.textContent = Store.getSettings()?.defaultCourier || 'DTDC Express';
            if (bannerThresh) bannerThresh.textContent = String(summary.freeShippingThreshold);
            const recSection = document.getElementById('cart-trending-picks-section');
            const recState = getCartTrendingPicksState();
            if (recSection && recSection.dataset.recSig !== recState.sig) {
              recSection.innerHTML = renderCartTrendingPicksInner(recState);
              recSection.dataset.recSig = recState.sig;
            }
            updateGlobalBadges();
            return;
          }
        }
      }
    }
    if (root && AppState.currentRoute === 'catalog' && (!options || options.forceRemount !== true)) {
      const catContainer = document.getElementById('catalog-products-container');
      if (catContainer) {
        const filtered = getFilteredCatalogProducts();
        const filterKey = [AppState.catalogCategory, AppState.catalogSort, AppState.catalogRatioFilter, AppState.catalogMaxPrice, AppState.catalogSearch, AppState.catalogViewMode].join('|');
        const nextFp = [filterKey, ...filtered.map(p => `${p.id}:${p.price}:${p.regularPrice}:${p.stock}:${p.inStock}:${p.name}:${p.image}`)].join('|');
        if (catContainer.dataset.catalogFingerprint === nextFp) {
          updateGlobalBadges();
          return;
        }
        if (catContainer.dataset.catalogFilterKey === filterKey) {
          catContainer.innerHTML = renderCatalogProductsContent(filtered);
          catContainer.dataset.catalogFingerprint = nextFp;
          updateGlobalBadges();
          return;
        }
      }
    }
    if (!root) return;
    const shouldResetScroll = Boolean(options && options.resetScroll === true);
    const preserveScroll = !shouldResetScroll;
    const prevScrollY = preserveScroll ? (window.pageYOffset || (document.documentElement ? document.documentElement.scrollTop : 0) || window.scrollY || 0) : 0;

    // Prevent viewport height collapse / visual jumping during innerHTML replacement (skip when replacing initial loading shell)
    const isInitialShell = Boolean(document.getElementById('home-loading-shell') || document.getElementById('route-loading-shell'));
    const prevHeight = isInitialShell ? 0 : root.offsetHeight;
    if (prevHeight > 0) {
      root.style.minHeight = prevHeight + 'px';
    }

    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const activeId = (activeEl && activeEl.id) ? activeEl.id : null;
    const selStart = (activeEl && typeof activeEl.selectionStart === 'number') ? activeEl.selectionStart : null;
    const selEnd = (activeEl && typeof activeEl.selectionEnd === 'number') ? activeEl.selectionEnd : null;
    const prevGalleryTrack = preserveScroll ? document.getElementById('pdp-gallery-track') : null;
    const prevGalleryScrollLeft = prevGalleryTrack ? prevGalleryTrack.scrollLeft : 0;

    try {
      switch (AppState.currentRoute) {
        case 'catalog':
          root.innerHTML = renderCatalogView();
          break;
        case 'product':
          root.innerHTML = renderPdpView();
          break;
        case 'social':
          root.innerHTML = renderSocialView();
          break;
        case 'custom-studio':
          root.innerHTML = renderCustomStudioView();
          break;
        case 'wishlist':
          root.innerHTML = renderWishlistView();
          break;
        case 'cart':
          root.innerHTML = renderCartView();
          break;
        case 'orders':
          root.innerHTML = renderOrdersView();
          break;
        case 'order-detail':
          root.innerHTML = renderOrderDetailView();
          break;
        case 'order-confirmed':
          root.innerHTML = renderOrderConfirmedView();
          break;
        case 'payment-failed':
          root.innerHTML = renderPaymentFailedView();
          break;
        case 'profile':
          root.innerHTML = renderProfileView();
          if (typeof window.syncAutoGrowTextarea === 'function') {
            window.syncAutoGrowTextarea(document.getElementById('acc-prof-address'));
          }
          break;
        case 'account':
          root.innerHTML = renderAccountView();
          break;
        case '404':
          root.innerHTML = render404View();
          break;
        case '500':
          root.innerHTML = render500View();
          break;
        case 'home':
        default:
          root.innerHTML = renderHomeView();
          break;
      }
    } catch (routeErr) {
      console.error('Fatal route render exception caught:', routeErr);
      root.innerHTML = render500View(routeErr?.message || 'Unexpected application render failure');
    }

    const isTestRuntime = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__)) ||
                          (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__));
    if (isTestRuntime || typeof requestAnimationFrame !== 'function') {
      updateRouteSeoAndSchema();
      try { initSotdInteractions(); } catch (_e) {}
    } else {
      requestAnimationFrame(() => {
        try { updateRouteSeoAndSchema(); } catch (_e) {}
        try { initSotdInteractions(); } catch (_e) {}
      });
    }

    if (AppState.currentRoute === 'product' && AppState.currentProductId && Store && typeof Store.fetchProductReviews === 'function') {
      const pid = AppState.currentProductId;
      if (!window.__VK_REVIEWS_FETCHED) window.__VK_REVIEWS_FETCHED = new Set();
      if (!window.__VK_REVIEWS_FETCHED.has(pid)) {
        window.__VK_REVIEWS_FETCHED.add(pid);
        Store.fetchProductReviews(pid).then((remoteReviews) => {
          if (!Array.isArray(remoteReviews) || AppState.currentRoute !== 'product' || AppState.currentProductId !== pid) return;
          const existing = Array.isArray(AppState.reviews[pid]) ? AppState.reviews[pid] : [];
          const byId = new Map();
          remoteReviews.forEach(r => { if (r && r.id) byId.set(String(r.id), r); });
          existing.forEach(r => { if (r && r.id && !byId.has(String(r.id))) byId.set(String(r.id), r); });
          const merged = Array.from(byId.values());
          if (JSON.stringify(merged) !== JSON.stringify(existing)) {
            AppState.reviews[pid] = merged;
            saveStoredReviews(AppState.reviews);
            renderActiveView({ preserveScroll: true, resetScroll: false });
          }
        }).catch(() => {});
      }
    }

    if (AppState.currentRoute === 'home') {
      try {
        if (typeof window.initHomeCarousel === 'function') {
          window.initHomeCarousel();
        }
      } catch (_e) {}
    }

    let didRestoreCatalogScroll = false;
    if (AppState.currentRoute === 'catalog') {
      try {
        initCatalogInfiniteScroll();
        initCatalogScrollListener();
      } catch (_e) {}

      const historyPlace = pendingCatalogRestorePlace ||
        (typeof window !== 'undefined' && window.history && window.history.state && window.history.state.vkCatalogPlace
          ? window.history.state.vkCatalogPlace
          : null);

      let savedCatalogY = null;
      let lastViewedProdId = null;
      try {
        if (typeof sessionStorage !== 'undefined') {
          savedCatalogY = sessionStorage.getItem('vk_catalog_scrollY');
          lastViewedProdId = sessionStorage.getItem('vk_last_viewed_product_id');
        }
      } catch (_e) {}

      const alignCatalogToPlace = (place) => {
        if (!place) return false;
        if (place.productId) {
          const targetCard = document.getElementById('product-card-' + place.productId);
          if (targetCard) {
            if (typeof place.viewportTop === 'number' && !isNaN(place.viewportTop)) {
              const rect = targetCard.getBoundingClientRect();
              const targetY = Math.max(0, Math.round(window.scrollY + (rect.top - place.viewportTop)));
              try {
                window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
              } catch (_e) {
                window.scrollTo(0, targetY);
              }
            } else {
              targetCard.scrollIntoView({ behavior: 'instant', block: 'center' });
            }
            return true;
          }
        }
        if (typeof place.scrollY === 'number' && place.scrollY >= 0) {
          try {
            window.scrollTo({ top: place.scrollY, left: 0, behavior: 'instant' });
          } catch (_e) {
            window.scrollTo(0, place.scrollY);
          }
          return true;
        }
        return false;
      };

      const scrollToCatalogTarget = () => {
        let restored = false;
        if (historyPlace) {
          restored = alignCatalogToPlace(historyPlace);
        }
        if (!restored && lastViewedProdId) {
          const targetCard = document.getElementById('product-card-' + lastViewedProdId);
          if (targetCard) {
            targetCard.scrollIntoView({ behavior: 'instant', block: 'center' });
            restored = true;
          }
        }
        if (!restored && savedCatalogY) {
          const y = parseInt(savedCatalogY, 10);
          if (!isNaN(y) && y >= 200) {
            try {
              window.scrollTo({ top: y, left: 0, behavior: 'instant' });
            } catch (_e) {
              window.scrollTo(0, y);
            }
            restored = true;
          }
        }
        return restored;
      };

      const hasPlaceToRestore = Boolean(historyPlace || lastViewedProdId || savedCatalogY);
      if (hasPlaceToRestore) {
        didRestoreCatalogScroll = true;
        let userInteracted = false;
        const markInteracted = () => { userInteracted = true; };
        if (typeof window !== 'undefined') {
          window.addEventListener('wheel', markInteracted, { once: true, passive: true });
          window.addEventListener('touchstart', markInteracted, { once: true, passive: true });
        }

        const runRestore = () => {
          if (userInteracted) return;
          if (scrollToCatalogTarget()) {
            pendingCatalogRestorePlace = null;
          }
        };

        if (!scrollToCatalogTarget() && historyPlace && historyPlace.productId && typeof MutationObserver === 'function') {
          const gridRoot = document.getElementById('catalog-products-container') || document.body;
          const obs = new MutationObserver(() => {
            if (userInteracted) {
              obs.disconnect();
              return;
            }
            if (document.getElementById('product-card-' + historyPlace.productId)) {
              runRestore();
              obs.disconnect();
            }
          });
          obs.observe(gridRoot, { childList: true, subtree: true });
          setTimeout(() => obs.disconnect(), 1500);
        }

        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            runRestore();
            try {
              sessionStorage.removeItem('vk_catalog_scrollY');
              sessionStorage.removeItem('vk_last_viewed_product_id');
            } catch (_e) {}
          });
        }
      }
    }

    if (preserveScroll && prevGalleryScrollLeft > 0) {
      const nextTrack = document.getElementById('pdp-gallery-track');
      if (nextTrack) nextTrack.scrollLeft = prevGalleryScrollLeft;
    }

    let didRestoreOrdersScroll = false;
    if (AppState.currentRoute === 'orders' && AppState.pendingOrdersScrollRestore && typeof AppState.ordersScrollY === 'number' && AppState.ordersScrollY > 0) {
      didRestoreOrdersScroll = true;
      const targetOrdersY = AppState.ordersScrollY;
      AppState.pendingOrdersScrollRestore = false;
      const restoreOrdersY = () => {
        try {
          window.scrollTo({ top: targetOrdersY, left: 0, behavior: 'instant' });
        } catch (_e) {
          window.scrollTo(0, targetOrdersY);
        }
      };
      restoreOrdersY();
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restoreOrdersY);
    } else if (AppState.currentRoute === 'orders' && AppState.pendingOrdersScrollRestore) {
      AppState.pendingOrdersScrollRestore = false;
    }
    if (preserveScroll && prevScrollY > 0 && Math.abs((window.scrollY || 0) - prevScrollY) > 2) {
      try {
        window.scrollTo({ top: prevScrollY, left: 0, behavior: 'instant' });
      } catch (_e) {
        window.scrollTo(0, prevScrollY);
      }
    } else if (shouldResetScroll && !didRestoreCatalogScroll && !didRestoreOrdersScroll) {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      } catch (_e) {
        window.scrollTo(0, 0);
      }
    }

    // Release minHeight lock in next frame once browser completes paint
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (root) root.style.minHeight = '';
      });
    } else {
      if (root) root.style.minHeight = '';
    }

    if (activeId) {
      try {
        const restored = document.getElementById(activeId);
        if (restored && typeof restored.focus === 'function') {
          restored.focus({ preventScroll: true });
          if (selStart !== null && typeof restored.setSelectionRange === 'function') {
            restored.setSelectionRange(selStart, selEnd);
          }
        }
      } catch (_) {}
    }
  }
  window.renderActiveView = renderActiveView;

  // Bag additions: the tapped button is the only success confirmation. No global or mini-cart toast.
  function bagItemCount(productId) {
    return Store.getCart().reduce((count, item) =>
      count + (item.productId === productId ? Number(item.qty || 0) : 0), 0);
  }

  function updateBagAndConfirm(item) {
    try {
      const before = bagItemCount(item.productId);
      Store.addToCart(item);
      const added = bagItemCount(item.productId) - before;
      updateGlobalBadges();
      return added >= Number(item.qty || 1);
    } catch (error) {
      console.warn('[Vistāra Bag] Unable to add item:', error);
      return false;
    }
  }

  function showBagButtonFeedback(button, success) {
    if (!button || !button.isConnected) return;
    clearTimeout(button._vkBagFeedbackTimer);
    if (button._vkBagOriginal) {
      button.innerHTML = button._vkBagOriginal.html;
      button.style.width = button._vkBagOriginal.width;
      button.style.height = button._vkBagOriginal.height;
      button._vkBagOriginal = null;
    }

    let status = button._vkBagStatus;
    if (!status || !status.isConnected) {
      status = document.createElement('span');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      status.className = 'vk-bag-add-status';
      button.insertAdjacentElement('afterend', status);
      button._vkBagStatus = status;
    }
    status.classList.toggle('vk-bag-add-error', !success);
    status.textContent = success ? 'Added to bag' : 'Couldn’t add. Try again.';
    if (!success) return;

    button._vkBagOriginal = {
      html: button.innerHTML, width: button.style.width, height: button.style.height
    };
    // Freeze the existing border-box dimensions so the new text never shifts the layout.
    if (button.offsetWidth) button.style.width = button.offsetWidth + 'px';
    if (button.offsetHeight) button.style.height = button.offsetHeight + 'px';
    button.innerHTML = '<span class="vk-bag-add-confirmation"><span class="vk-bag-add-check" aria-hidden="true">✓</span><span>Added to bag</span></span>';
    button._vkBagFeedbackTimer = setTimeout(() => {
      if (!button.isConnected || !button._vkBagOriginal) return;
      button.innerHTML = button._vkBagOriginal.html;
      button.style.width = button._vkBagOriginal.width;
      button.style.height = button._vkBagOriginal.height;
      button._vkBagOriginal = null;
      status.textContent = '';
    }, 1500);
  }

  // Interactive Controllers Exposed to Window
  window.handleQuickAdd = function (btnEl, productId) {
    const product = Store.getProductById(productId);
    if (!product || product.inStock === false) {
      showBagButtonFeedback(btnEl, false);
      return;
    }
    const maxStock = product.stockQuantity || 10;
    if (bagItemCount(productId) >= maxStock) {
      showBagButtonFeedback(btnEl, false);
      return;
    }
    const varState = AppState.cardVarieties[productId] || { colorIdx: 0, shapeIdx: 0, sizeIdx: 0 };
    const colors = product.colors || [];
    const shapes = product.shapes || [];
    const sizes = product.sizes || [];
    const chosenColor = colors.length ? (colors[varState.colorIdx] || colors[0]) : null;
    const chosenShape = shapes.length ? (shapes[varState.shapeIdx] || shapes[0]) : null;
    const chosenSize = sizes.length ? (sizes[varState.sizeIdx] || sizes[0]) : null;
    const sizeDelta = chosenSize ? (chosenSize.priceDelta || 0) : 0;
    const finalPrice = product.price + sizeDelta;

    const success = updateBagAndConfirm({
      productId: product.id,
      name: product.name,
      variantLabel: product.variants && product.variants[0] ? product.variants[0].label : 'Standard Edition',
      color: chosenColor ? (chosenColor.label || chosenColor) : '',
      shape: chosenShape ? (chosenShape.label || chosenShape) : '',
      size: chosenSize ? (chosenSize.label || chosenSize) : '',
      price: finalPrice,
      regularPrice: product.regularPrice + sizeDelta,
      qty: 1,
      image: product.image,
      sku: product.sku
    });
    showBagButtonFeedback(btnEl, success);
    return success;
  };

  window.toggleProductVariety = function (productId, ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    if (!AppState.cardVarieties[productId]) {
      AppState.cardVarieties[productId] = { colorIdx: 0, shapeIdx: 0, sizeIdx: 0, open: false };
    }
    const currentOpen = Boolean(AppState.cardVarieties[productId].open);
    AppState.cardVarieties[productId].open = !currentOpen;
    const drawer = document.getElementById(`variety-drawer-${productId}`);
    if (drawer) {
      drawer.classList.toggle('open', !currentOpen);
    }
    const btn = ev?.currentTarget || document.querySelector(`[onclick*="toggleProductVariety('${productId}'"]`);
    if (btn) {
      btn.setAttribute('aria-expanded', !currentOpen ? 'true' : 'false');
      const arrow = btn.querySelector('.material-symbols-outlined:last-child');
      if (arrow) arrow.classList.toggle('rotate-180', !currentOpen);
      const textSpan = btn.querySelector('span > span:last-child');
      if (textSpan) textSpan.textContent = !currentOpen ? 'Hide Varieties' : 'Select Variety (Color • Shape • Size)';
    }
  };

  window.selectCardVariety = function (productId, type, index, ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    if (!AppState.cardVarieties[productId]) {
      AppState.cardVarieties[productId] = { colorIdx: 0, shapeIdx: 0, sizeIdx: 0, open: true };
    }
    if (type === 'color') AppState.cardVarieties[productId].colorIdx = index;
    if (type === 'shape') AppState.cardVarieties[productId].shapeIdx = index;
    if (type === 'size') AppState.cardVarieties[productId].sizeIdx = index;

    const prod = Store.getProductById(productId);
    if (!prod) return;
    const colors = prod.colors || [];
    const shapes = prod.shapes || [];
    const sizes = prod.sizes || [];

    const varState = AppState.cardVarieties[productId];
    const currentColor = colors[varState.colorIdx] || colors[0];
    const currentShape = shapes[varState.shapeIdx] || shapes[0];
    const currentSize = sizes[varState.sizeIdx] || sizes[0];
    const activePrice = prod.price + (currentSize?.priceDelta || 0);

    // Update labels and buttons inside drawer
    const colorLabel = document.getElementById(`var-color-label-${productId}`);
    if (colorLabel && currentColor) colorLabel.textContent = currentColor.label;
    const shapeLabel = document.getElementById(`var-shape-label-${productId}`);
    if (shapeLabel && currentShape) shapeLabel.textContent = currentShape.label;
    const sizeLabel = document.getElementById(`var-size-label-${productId}`);
    if (sizeLabel && currentSize) sizeLabel.textContent = currentSize.label;
    const ctaText = document.getElementById(`var-cta-text-${productId}`);
    if (ctaText) ctaText.textContent = `Add Selected Variety • ${formatINR(activePrice)}`;

    const cardPrice = document.getElementById(`card-price-${productId}`);
    if (cardPrice) cardPrice.textContent = formatINR(activePrice);

    // Update active swatch/chip borders
    const drawer = document.getElementById(`variety-drawer-${productId}`);
    if (drawer) {
      if (type === 'color') {
        const swatches = drawer.querySelectorAll('.variety-swatch');
        swatches.forEach((sw, idx) => {
          const isActive = idx === index;
          sw.classList.toggle('active', isActive);
          sw.classList.toggle('ring-2', isActive);
          sw.classList.toggle('ring-primary', isActive);
          sw.classList.toggle('scale-110', isActive);
          sw.innerHTML = isActive ? '<span class="absolute inset-0 flex items-center justify-center text-[9px] text-white font-bold drop-shadow">✓</span>' : '';
        });
      } else if (type === 'shape') {
        const shapeEl = drawer.querySelector(`#var-shape-label-${productId}`);
        const sContainer = shapeEl && typeof shapeEl.closest === 'function' ? shapeEl.closest('.flex-col') : null;
        if (sContainer) {
          sContainer.querySelectorAll('.variety-chip').forEach((ch, idx) => {
            const isActive = idx === index;
            ch.className = `variety-chip px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${isActive ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-[#e4e0d8] hover:bg-surface-container-low'}`;
          });
        }
      } else if (type === 'size') {
        const sizeEl = drawer.querySelector(`#var-size-label-${productId}`);
        const szContainer = sizeEl && typeof sizeEl.closest === 'function' ? sizeEl.closest('.flex-col') : null;
        if (szContainer) {
          szContainer.querySelectorAll('.variety-chip').forEach((ch, idx) => {
            const isActive = idx === index;
            ch.className = `variety-chip px-2 py-0.5 rounded-md text-[10px] font-bold border transition-all cursor-pointer ${isActive ? 'bg-primary text-white border-primary' : 'bg-white text-primary border-[#e4e0d8] hover:bg-surface-container-low'}`;
          });
        }
      }
    }
  };

  window.addCustomVarietyToCart = function (productId) {
    const prod = Store.getProductById(productId);
    if (!prod) return;
    if (prod.inStock === false) {
      window.showToast('Item Out of Stock', 'This piece is currently unavailable.');
      return;
    }
    const varState = AppState.cardVarieties[productId] || { colorIdx: 0, shapeIdx: 0, sizeIdx: 0 };
    const colors = prod.colors || [];
    const shapes = prod.shapes || [];
    const sizes = prod.sizes || [];

    const chosenColor = colors.length ? (colors[varState.colorIdx] || colors[0]) : null;
    const chosenShape = shapes.length ? (shapes[varState.shapeIdx] || shapes[0]) : null;
    const chosenSize = sizes.length ? (sizes[varState.sizeIdx] || sizes[0]) : null;
    const finalPrice = prod.price + (chosenSize?.priceDelta || 0);

    const varietyParts = [
      prod.variants && prod.variants[0] ? prod.variants[0].label : 'Standard Edition',
      chosenShape ? (chosenShape.label || chosenShape) : null,
      chosenSize ? `(${chosenSize.label || chosenSize})` : null
    ].filter(Boolean);

    Store.addToCart({
      productId: prod.id,
      name: prod.name,
      variantLabel: varietyParts.join(' • '),
      color: chosenColor ? (chosenColor.label || chosenColor) : '',
      shape: chosenShape ? (chosenShape.label || chosenShape) : '',
      size: chosenSize ? (chosenSize.label || chosenSize) : '',
      price: finalPrice,
      regularPrice: prod.regularPrice + (chosenSize?.priceDelta || 0),
      qty: 1,
      image: prod.image,
      sku: prod.sku
    });
    updateGlobalBadges();
    const customSummary = [
      chosenShape ? (chosenShape.label || chosenShape) : null,
      chosenSize ? (chosenSize.label || chosenSize) : null,
      formatINR(finalPrice)
    ].filter(Boolean).join(' • ');
    window.showToast(
      `Added ${prod.shortName || prod.name}${chosenColor ? ' (' + (chosenColor.label || chosenColor) + ')' : ''}`,
      customSummary
    );
  };

  window.selectPdpVariety = function (type, index) {
    if (type === 'color') AppState.pdpSelectedColorIdx = index;
    if (type === 'shape') AppState.pdpSelectedShapeIdx = index;
    if (type === 'size') {
      AppState.pdpSelectedSizeIdx = index;
      AppState.selectedVariantIdx = index;
    }
    renderActiveView({ preserveScroll: true });
  };

  window.setFeedPersona = function (persona) {
    let target = persona;
    if (AppState.feedPersona === persona && persona !== 'all') {
      target = 'all';
    }
    const valid = ['all', 'masculine', 'feminine'].includes(target) ? target : 'all';
    AppState.feedPersona = valid;
    if (typeof Store.setPersonaPreference === 'function') {
      Store.setPersonaPreference(valid);
    }
    syncGlobalFilterDrawerDom();
    if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
      reconcileCatalogDom();
    } else if (AppState.currentRoute === 'home' && document.getElementById('home-bestsellers-grid') && typeof window.filterHomeBestsellers === 'function') {
      window.filterHomeBestsellers(AppState.homeBestsellerTab || 'all');
      document.querySelectorAll('[onclick*="window.setFeedPersona"]').forEach((btn) => {
        const isMasculineBtn = btn.getAttribute('onclick')?.includes("'masculine'");
        const isFeminineBtn = btn.getAttribute('onclick')?.includes("'feminine'");
        const isActive = (valid === 'masculine' && isMasculineBtn) || (valid === 'feminine' && isFeminineBtn);
        btn.classList.toggle('bg-primary', isActive);
        btn.classList.toggle('text-white', isActive);
        btn.classList.toggle('shadow-xs', isActive);
        btn.classList.toggle('bg-[#faf8f5]', !isActive);
        btn.classList.toggle('text-primary', !isActive);
      });
    } else {
      renderActiveView({ preserveScroll: true });
    }
  };

  window.setAuthPersona = function (persona) {
    let target = persona;
    const curVal = document.getElementById('cf-auth-selected-persona')?.value;
    if (curVal === persona && persona !== 'all') {
      target = 'all';
    }
    const valid = ['all', 'masculine', 'feminine'].includes(target) ? target : 'all';
    const hiddenInput = document.getElementById('cf-auth-selected-persona');
    if (hiddenInput) hiddenInput.value = valid;
    ['masculine', 'feminine'].forEach(p => {
      const btn = document.getElementById(`cf-persona-btn-${p}`);
      if (!btn) return;
      if (p === valid) {
        btn.className = 'w-full min-h-[56px] p-3.5 rounded-2xl border-2 border-primary bg-primary text-white text-left transition flex items-center justify-between gap-3 cursor-pointer shadow-xs';
      } else {
        btn.className = 'w-full min-h-[56px] p-3.5 rounded-2xl border-2 border-[#e4e0d8] hover:border-primary bg-white hover:bg-surface-container-low text-primary text-left transition flex items-center justify-between gap-3 cursor-pointer group shadow-2xs';
      }
    });
    if (Store && typeof Store.setPersonaPreference === 'function') {
      Store.setPersonaPreference(valid);
    }
    AppState.feedPersona = valid;
  };

  window.showAuthStep = function (step) {
    const credStep = document.getElementById('cf-auth-step-credentials');
    const curStep = document.getElementById('cf-auth-step-curation');
    const otpStep = document.getElementById('cf-auth-step-otp');
    if (step === 'curation') {
      if (credStep) credStep.classList.add('hidden');
      if (otpStep) { otpStep.classList.add('hidden'); otpStep.classList.remove('flex'); }
      if (curStep) {
        curStep.classList.remove('hidden');
        curStep.classList.add('flex');
      }
    } else if (step === 'otp') {
      if (credStep) credStep.classList.add('hidden');
      if (curStep) { curStep.classList.add('hidden'); curStep.classList.remove('flex'); }
      if (otpStep) {
        otpStep.classList.remove('hidden');
        otpStep.classList.add('flex');
      }
    } else {
      if (curStep) {
        curStep.classList.add('hidden');
        curStep.classList.remove('flex');
      }
      if (otpStep) {
        otpStep.classList.add('hidden');
        otpStep.classList.remove('flex');
      }
      if (credStep) credStep.classList.remove('hidden');
    }
  };

  window.selectPersonaAndFinish = function (persona) {
    const valid = ['masculine', 'feminine'].includes(persona) ? persona : 'all';
    window.setAuthPersona(valid);
    document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
    syncBodyModalLock();
    AppState.feedPersona = valid;
    updateGlobalBadges();
    renderActiveView();
    const label = valid === 'masculine' ? 'Curated for Him 👔' : 'Curated for Her 🌸';
    window.showToast(label, 'Your catalog feed is now personalized.');
    if (AppState.pendingCheckoutAfterAuth) {
      AppState.pendingCheckoutAfterAuth = false;
      window.openCheckoutModal();
    }
  };

  window.skipPersonaAndFinish = function () {
    document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
    syncBodyModalLock();
    updateGlobalBadges();
    renderActiveView();
    if (AppState.pendingCheckoutAfterAuth) {
      AppState.pendingCheckoutAfterAuth = false;
      window.openCheckoutModal();
    }
  };

  // Surgical Wishlist Heart Button Mutator (Zero-Refresh, In-Place DOM Mutation)
  function mutateWishlistButtonsDom(productId, isAdded) {
    const selector = `[data-wishlist-btn="${productId}"]`;
    const buttons = document.querySelectorAll(selector);
    buttons.forEach(btn => {
      const isMediaOverlay = btn.classList.contains('text-white') || Boolean(btn.closest('.catalog-card-media')) || btn.classList.contains('absolute');
      if (isMediaOverlay) {
        btn.classList.toggle('text-[#9e3322]', isAdded);
        btn.classList.toggle('text-white', !isAdded);
      } else {
        btn.classList.toggle('text-[#9e3322]', isAdded);
        btn.classList.toggle('text-primary', !isAdded);
      }

      const svg = btn.querySelector('svg');
      if (svg) {
        if (isAdded) {
          svg.classList.remove('fill-none');
          svg.classList.remove('stroke-current');
          svg.classList.add('fill-[#9e3322]');
          svg.classList.add('stroke-[#9e3322]');
          let cls = (svg.getAttribute('class') || '').replace(/fill-none/g, '').replace(/stroke-current/g, '');
          if (!cls.includes('fill-[#9e3322]')) cls += ' fill-[#9e3322]';
          if (!cls.includes('stroke-[#9e3322]')) cls += ' stroke-[#9e3322]';
          svg.setAttribute('class', cls.trim());
        } else {
          svg.classList.remove('fill-[#9e3322]');
          svg.classList.remove('stroke-[#9e3322]');
          svg.classList.add('fill-none');
          if (!isMediaOverlay) {
            svg.classList.add('stroke-current');
          }
          let cls = (svg.getAttribute('class') || '').replace(/fill-\[#9e3322\]/g, '').replace(/stroke-\[#9e3322\]/g, '');
          if (!cls.includes('fill-none')) cls += ' fill-none';
          if (!isMediaOverlay && !cls.includes('stroke-current')) cls += ' stroke-current';
          svg.setAttribute('class', cls.trim());
        }
      }
    });
  }

  window.handleWishlistToggle = function (ev, productId) {
    if (ev) ev.stopPropagation();
    const btnTarget = ev ? (ev.currentTarget || ev.target) : null;
    
    // Previous wishlist state for rollback
    const prevWishlist = Store.getWishlist();
    const wasWishlisted = prevWishlist.includes(productId);

    // 1. Synchronously update local state
    const res = Store.toggleWishlist(productId);
    const product = Store.getProductById(productId);
    const isAdded = res.added;

    // 2. Morph product image into heart (220ms) on add, or update immediately on remove
    if (isAdded) {
      animateWishlistImageMorph(btnTarget, productId, () => {
        mutateWishlistButtonsDom(productId, true);
        updateGlobalBadges();
        if (btnTarget) sotdHeartBurst(btnTarget);
      });
    } else {
      mutateWishlistButtonsDom(productId, false);
      updateGlobalBadges();
    }

    // 6. Handle Wishlist Route Page: If toggled OFF while viewing #/wishlist, smoothly collapse card
    if (AppState.currentRoute === 'wishlist' && !isAdded) {
      const wishCard = document.querySelector(`article[data-product-id="${productId}"]`);
      if (wishCard) {
        wishCard.style.overflow = 'hidden';
        wishCard.style.transition = 'max-height 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), margin 0.22s ease-out, padding 0.22s ease-out';
        wishCard.style.maxHeight = wishCard.offsetHeight + 'px';
        void wishCard.offsetHeight;
        wishCard.style.opacity = '0';
        wishCard.style.transform = 'scale(0.92) translateY(12px)';
        wishCard.style.maxHeight = '0px';
        wishCard.style.padding = '0px';
        wishCard.style.margin = '0px';
        setTimeout(() => {
          if (wishCard.parentNode) wishCard.remove();
          const remCount = Store.getWishlist().length;
          const headerCountEl = document.getElementById('wishlist-header-count');
          if (headerCountEl) {
            headerCountEl.textContent = `${remCount} ${remCount === 1 ? 'item' : 'items'}`;
          }
          if (remCount === 0) {
            renderActiveView();
          }
        }, 220);
      }
    }

    // 7. Only show Undo toast on removal (no unnecessary toast or auto-navigation on add)
    if (!isAdded) {
      window.showToast('Item removed', product ? (product.shortName || product.name) : '', {
        type: 'info',
        icon: 'favorite_border',
        action: {
          label: 'Undo',
          onClick: () => {
            window.handleWishlistToggle(null, productId);
          }
        }
      });
    }

    // 8. Silent Background Sync with Supabase & Defensive Rollback
    (async function syncWishlistBackground() {
      try {
        if (window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function') {
          const client = window.VistaraSupabase.getClient();
          const authSession = Store.getAuthSession();
          const uid = authSession ? (authSession.userId || authSession.id) : null;
          if (client && uid) {
            try {
              if (isAdded) {
                await client.from('wishlist').insert({ user_id: uid, product_id: productId });
              } else {
                await client.from('wishlist').delete().eq('user_id', uid).eq('product_id', productId);
              }
            } catch (_tableIgnored) {}
            if (typeof window.VistaraSupabase.upsertProfile === 'function') {
              const res = await window.VistaraSupabase.upsertProfile({
                id: uid,
                wishlist: Store.getWishlist()
              });
              if (res && res.error && res.error.message && res.error.message.includes('network')) {
                throw res.error;
              }
            }
          }
        }
      } catch (err) {
        console.warn('[Wishlist Toggle] Background Supabase sync notice:', err);
        // Defensive Rollback: Only rollback on verifiable network failure
        if (err && err.message && (err.message.includes('Failed to fetch') || err.message.includes('network') || err.message.includes('NetworkError'))) {
          Store.toggleWishlist(productId);
          mutateWishlistButtonsDom(productId, wasWishlisted);
          updateGlobalBadges();
          showContextualWishlistError(btnTarget, productId, 'Could not update wishlist. Please check your connection.');
        }
      }
    })();
  };

  window.selectPersonaGoal = function (goal) {
    AppState.quizAnswers.goal = goal;
    renderActiveView();
  };

  window.submitHomePincode = function () {
    const input = document.getElementById('home-pincode-input');
    const msgEl = document.getElementById('home-pincode-msg');
    const resBox = document.getElementById('home-pincode-result');
    if (!input || !msgEl) return;
    const res = Store.verifyPincode(input.value);
    updateGlobalBadges();
    const iconEl = resBox ? resBox.querySelector('.material-symbols-outlined') : null;
    if (!res.valid) {
      if (iconEl) {
        iconEl.textContent = 'error';
        iconEl.classList.remove('text-[#266b4e]');
        iconEl.classList.add('text-error');
      }
      msgEl.innerHTML = `<span class="text-error font-semibold">${esc(res.message)}</span>`;
    } else {
      if (iconEl) {
        iconEl.textContent = 'check_circle';
        iconEl.classList.remove('text-error');
        iconEl.classList.add('text-[#266b4e]');
      }
      msgEl.innerHTML = `<strong>PIN ${esc(res.pin)} (${esc(res.city)})</strong> — Serviceable via ${esc(res.courier)}.`;
    }
  };

  window.runHomeCalculator = function () {
    const l = parseFloat(document.getElementById('home-calc-len')?.value);
    const w = parseFloat(document.getElementById('home-calc-wid')?.value);
    const d = parseFloat(document.getElementById('home-calc-dep')?.value);
    const sys = document.getElementById('home-calc-sys')?.value || '3:1';

    const res = Store.calculateResinNeeded({ shape: 'rect', lengthCm: l, widthCm: w, depthCm: d, ratioSystem: sys });
    const out = document.getElementById('home-calc-output');

    if (!res.valid) {
      if (out) {
        out.textContent = 'Please enter positive dimensions (> 0 cm) to calculate resin mass.';
      }
      return;
    }

    AppState.calcLength = l;
    AppState.calcWidth = w;
    AppState.calcDepth = d;
    AppState.calcSystem = sys;

    if (out) {
      out.textContent = `~${res.totalGrams}g total (Part A: ${res.partAGrams}g + Part B: ${res.partBGrams}g) for ${l}×${w}×${d}cm`;
    }
    window.showToast(`Calculated: ~${res.totalGrams}g Required`, `Part A: ${res.partAGrams}g Resin + Part B: ${res.partBGrams}g Hardener`);
  };

  // Atelier Home Promotional Carousel Controller
  let homeBannerTimer = null;
  window.setHomeBanner = function (idx) {
    const track = document.getElementById('atelier-hero-carousel-track');
    const dots = document.querySelectorAll('.atelier-carousel-dot');
    const slides = document.querySelectorAll('.atelier-hero-slide');
    if (!track || slides.length === 0) return;
    const maxIdx = slides.length - 1;
    const targetIdx = Math.max(0, Math.min(idx, maxIdx));
    AppState.homeBannerIdx = targetIdx;
    track.style.transform = `translateX(-${targetIdx * 100}%)`;
    dots.forEach((dot, i) => {
      if (i === targetIdx) {
        dot.classList.add('bg-[#aa771c]', 'w-7');
        dot.classList.remove('bg-white/40', 'w-2');
      } else {
        dot.classList.remove('bg-[#aa771c]', 'w-7');
        dot.classList.add('bg-white/40', 'w-2');
      }
    });
  };

  window.nextHomeBanner = function () {
    const slides = document.querySelectorAll('.atelier-hero-slide');
    if (!slides || slides.length === 0) return;
    const nextIdx = ((AppState.homeBannerIdx || 0) + 1) % slides.length;
    window.setHomeBanner(nextIdx);
  };

  window.prevHomeBanner = function () {
    const slides = document.querySelectorAll('.atelier-hero-slide');
    if (!slides || slides.length === 0) return;
    const prevIdx = ((AppState.homeBannerIdx || 0) - 1 + slides.length) % slides.length;
    window.setHomeBanner(prevIdx);
  };

  window.initHomeCarousel = function () {
    if (homeBannerTimer) {
      clearInterval(homeBannerTimer);
      homeBannerTimer = null;
    }
  };

  // Atelier Bestsellers Category Filter Tabs
  let homeBestsellerSeq = 0;
  window.filterHomeBestsellers = function (cat) {
    const seq = ++homeBestsellerSeq;
    const normalizedCat = normalizeCatalogCategory(cat);
    AppState.homeBestsellerTab = normalizedCat;
    const grid = document.getElementById('home-bestsellers-grid');
    if (!grid) return;
    const products = Store.getProducts();
    const filtered = normalizedCat === 'all'
      ? products
      : normalizedCat === 'casting'
      ? products.filter(p => matchesCatalogCategory(p, 'resin'))
      : products.filter(p => matchesCatalogCategory(p, normalizedCat));
    const displayList = filtered.slice(0, 8);

    const prevHeight = grid.offsetHeight;
    if (prevHeight > 0) grid.style.minHeight = `${prevHeight}px`;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) grid.style.opacity = '0.75';

    grid.innerHTML = displayList.map((p, idx) => renderProductCard(p, false, idx)).join('');

    const finishSwap = () => {
      if (seq !== homeBestsellerSeq) return;
      grid.style.opacity = '1';
      grid.style.minHeight = '';
    };
    if (!prefersReduced && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(finishSwap);
    } else {
      finishSwap();
    }

    document.querySelectorAll('.atelier-tab-btn').forEach(btn => {
      if (btn.getAttribute('data-tab') === normalizedCat) {
        btn.classList.add('bg-primary', 'text-white', 'border-primary');
        btn.classList.remove('bg-white', 'text-primary', 'border-[#e4e0d8]');
      } else {
        btn.classList.remove('bg-primary', 'text-white', 'border-primary');
        btn.classList.add('bg-white', 'text-primary', 'border-[#e4e0d8]');
      }
    });
  };

  window.setStudioCalcShape = function (shape) {
    AppState.calcShape = shape === 'circle' ? 'circle' : 'rect';
    renderActiveView();
  };

  window.runStudioCalculator = function () {
    const d = parseFloat(document.getElementById('studio-calc-dep')?.value);
    const sys = document.getElementById('studio-calc-sys')?.value || AppState.calcSystem || '3:1';
    let l = AppState.calcLength;
    let w = AppState.calcWidth;
    let diam = AppState.calcDiameter;

    if (AppState.calcShape === 'circle') {
      diam = parseFloat(document.getElementById('studio-calc-diam')?.value);
    } else {
      l = parseFloat(document.getElementById('studio-calc-len')?.value);
      w = parseFloat(document.getElementById('studio-calc-wid')?.value);
    }

    const res = Store.calculateResinNeeded({
      shape: AppState.calcShape,
      lengthCm: l,
      widthCm: w,
      diameterCm: diam,
      depthCm: d,
      ratioSystem: sys
    });

    const out = document.getElementById('studio-calc-result');
    if (!res.valid) {
      if (out) out.textContent = 'Please enter positive dimensions (> 0 cm) to calculate resin mass.';
      return;
    }

    if (AppState.calcShape === 'circle') {
      AppState.calcDiameter = diam;
    } else {
      AppState.calcLength = l;
      AppState.calcWidth = w;
    }
    AppState.calcDepth = d;
    AppState.calcSystem = sys;

    renderActiveView();
  };

  window.addRecommendedCalcKitToCart = function (btnEl) {
    const recommendedProdId = AppState.calcSystem === '2:1' ? 'vk-cat-res-201' : (AppState.calcSystem === '1:1' ? 'vk-cat-res-uvcs' : 'vk-cat-res-301');
    const prod = Store.getProductById(recommendedProdId);
    if (!prod) {
      showBagButtonFeedback(btnEl, false);
      return;
    }
    Store.addToCart(prod.id, null, 1);
    updateGlobalBadges();
    showBagButtonFeedback(btnEl, true);
  };

  window.addBagSuggestion = function (productId, btnEl) {
    const prod = Store.getProductById(productId);
    if (!prod) {
      showBagButtonFeedback(btnEl, false);
      return;
    }
    Store.addToCart(prod.id, null, 1);
    updateGlobalBadges();
    showBagButtonFeedback(btnEl, true);
  };

  function syncCatalogSortModalDom() {
    const modal = document.getElementById('catalog-sort-modal');
    if (!modal) return;
    modal.querySelectorAll('button[data-sort-value]').forEach(btn => {
      const val = btn.getAttribute('data-sort-value');
      const isSelected = (val === AppState.catalogSort);
      const checkEl = btn.querySelector('.sort-check-icon');
      if (isSelected) {
        btn.className = 'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all bg-[#fcf8f2] text-primary border border-[#e8d8be] shadow-2xs font-bold';
        if (checkEl) checkEl.classList.remove('hidden');
      } else {
        btn.className = 'w-full min-h-[46px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all hover:bg-surface-container-high text-primary/90 hover:text-primary border border-transparent font-medium';
        if (checkEl) checkEl.classList.add('hidden');
      }
    });
  }

  function syncGlobalFilterDrawerDom() {
    const drawer = document.getElementById('global-filter-drawer');
    if (!drawer) return;

    // Sync Sort radio buttons in drawer
    drawer.querySelectorAll('button[data-drawer-sort]').forEach(btn => {
      const val = btn.getAttribute('data-drawer-sort');
      const isSelected = (val === AppState.catalogSort);
      const radio = btn.querySelector('.sort-custom-radio');
      if (isSelected) {
        btn.className = 'w-full min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all bg-[#fcf8f2] text-primary border border-[#e8d8be] shadow-2xs font-bold';
        if (radio) {
          radio.className = 'sort-custom-radio w-4 h-4 rounded-full bg-[#8a611c] border-2 border-white ring-2 ring-[#8a611c] flex items-center justify-center shrink-0';
        }
      } else {
        btn.className = 'w-full min-h-[42px] px-3.5 py-2 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all hover:bg-surface-container-high text-primary border border-[#e4e0d8]/70 font-medium';
        if (radio) {
          radio.className = 'sort-custom-radio w-4 h-4 rounded-full bg-white border border-[#c4beaf] flex items-center justify-center shrink-0';
        }
      }
    });

    // Sync Category buttons in drawer + live product counts
    const allProducts = (typeof Store !== 'undefined' && typeof Store.getProducts === 'function') ? Store.getProducts() : [];
    const activeNormalizedCat = normalizeCatalogCategory(AppState.catalogCategory);
    drawer.querySelectorAll('button[onclick^="window.setCatalogCategory"]').forEach(btn => {
      const match = (btn.getAttribute('onclick') || '').match(/'([^']+)'/);
      const btnCat = normalizeCatalogCategory(match ? match[1] : 'all');
      const isSelected = (btnCat === activeNormalizedCat);
      const countSpan = btn.querySelector('span.font-spec-numeral');
      if (countSpan && allProducts.length > 0) {
        const liveCount = btnCat === 'all'
          ? allProducts.length
          : allProducts.filter(p => matchesCatalogCategory(p, btnCat)).length;
        countSpan.textContent = String(liveCount);
      }
      const box = btn.querySelector('.filter-custom-checkbox');
      if (isSelected) {
        btn.className = 'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all bg-[#fcf8f2] text-primary border border-[#e8d8be] shadow-2xs font-bold';
        if (box) {
          box.className = 'filter-custom-checkbox w-5 h-5 rounded-md bg-[#8a611c] border border-[#8a611c] text-white flex items-center justify-center shrink-0 shadow-2xs';
          box.innerHTML = '<span class="material-symbols-outlined text-[15px] leading-none text-white font-bold" aria-hidden="true">check</span>';
        }
      } else {
        btn.className = 'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all hover:bg-surface-container-high text-primary border border-[#e4e0d8]/70 font-medium';
        if (box) {
          box.className = 'filter-custom-checkbox w-5 h-5 rounded-md bg-white border border-[#c4beaf] flex items-center justify-center shrink-0';
          box.innerHTML = '';
        }
      }
    });

    // Sync Ratio buttons in drawer
    drawer.querySelectorAll('button[onclick^="window.setCatalogRatio"]').forEach(btn => {
      const match = (btn.getAttribute('onclick') || '').match(/'([^']+)'/);
      const btnRatio = match ? match[1] : '';
      const isSelected = (btnRatio === AppState.catalogRatioFilter);
      const box = btn.querySelector('.filter-custom-checkbox');
      if (isSelected) {
        btn.className = 'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all bg-[#fcf8f2] text-primary border border-[#e8d8be] shadow-2xs font-bold';
        if (box) {
          box.className = 'filter-custom-checkbox w-5 h-5 rounded-md bg-[#8a611c] border border-[#8a611c] text-white flex items-center justify-center shrink-0 shadow-2xs';
          box.innerHTML = '<span class="material-symbols-outlined text-[15px] leading-none text-white font-bold" aria-hidden="true">check</span>';
        }
      } else {
        btn.className = 'w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-xs cursor-pointer transition-all hover:bg-surface-container-high text-primary border border-[#e4e0d8]/70 font-medium';
        if (box) {
          box.className = 'filter-custom-checkbox w-5 h-5 rounded-md bg-white border border-[#c4beaf] flex items-center justify-center shrink-0';
          box.innerHTML = '';
        }
      }
    });

    // Sync Gifting buttons in drawer
    drawer.querySelectorAll('#drawer-gifting-container button').forEach(btn => {
      const type = btn.getAttribute('data-drawer-gifting');
      const isActive = (type === 'masculine' && (AppState.feedPersona === 'masculine' || AppState.catalogSort === 'gifts_him')) ||
                       (type === 'feminine' && (AppState.feedPersona === 'feminine' || AppState.catalogSort === 'gifts_her')) ||
                       (type === 'gifting' && AppState.catalogSort === 'gifting');
      if (isActive) {
        btn.className = 'min-h-[44px] px-2.5 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs';
      } else {
        btn.className = 'min-h-[44px] px-2.5 py-2 rounded-xl bg-surface-container-high text-primary text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 border border-[#e4e0d8]/70 hover:bg-surface-container-highest transition-colors';
      }
    });

    const rangeInput = drawer.querySelector('input[type="range"]');
    if (rangeInput) rangeInput.value = String(AppState.catalogMaxPrice);
    const labelEl = document.getElementById('drawer-price-label');
    if (labelEl) labelEl.textContent = 'Up to ' + formatINR(AppState.catalogMaxPrice);

    // Update active filter badge in drawer header and apply button
    const activeFilterCount = (AppState.catalogCategory !== 'all' ? 1 : 0) +
      (AppState.catalogRatioFilter !== 'all' ? 1 : 0) +
      (AppState.catalogMaxPrice < 12000 ? 1 : 0) +
      (Boolean(AppState.catalogSearch) ? 1 : 0);
    const drawerBadge = document.getElementById('drawer-applied-badge');
    if (drawerBadge) {
      if (activeFilterCount > 0) {
        drawerBadge.classList.remove('hidden');
        drawerBadge.innerHTML = `● ${activeFilterCount} ${activeFilterCount === 1 ? 'filter applied' : 'filters applied'}`;
      } else {
        drawerBadge.classList.add('hidden');
      }
    }
    const applyBtn = document.getElementById('drawer-apply-btn');
    if (applyBtn) {
      applyBtn.textContent = activeFilterCount > 0 ? `Apply Filters (${activeFilterCount})` : 'Apply Filters';
    }
  }

  // =========================================================================
  // ZERO-REFRESH CATALOG DOM RECONCILIATION (Fine-Grained In-Place Mutation)
  // =========================================================================
  let catalogFilterSeq = 0;

  function syncCatalogHashUrl() {
    if (typeof window === 'undefined' || !window.history || typeof window.history.replaceState !== 'function') return;
    if (AppState.currentRoute !== 'catalog') return;
    const params = new URLSearchParams();
    const cat = normalizeCatalogCategory(AppState.catalogCategory);
    if (cat && cat !== 'all') params.set('category', cat);
    if (AppState.catalogSearch && AppState.catalogSearch.trim()) params.set('q', AppState.catalogSearch.trim());
    const qs = params.toString();
    const nextHash = qs ? `#/catalog?${qs}` : '#/catalog';
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(window.history.state, document.title, window.location.pathname + nextHash);
      } catch (_e) {}
    }
  }

  function reconcileCatalogDom() {
    const seq = ++catalogFilterSeq;
    const container = document.getElementById('catalog-products-container');
    if (!container) return false;

    const filtered = getFilteredCatalogProducts();

    // 1. Update Clear Button on Search Input without unmounting input element
    const clearBtn = document.getElementById('catalog-search-clear-btn');
    if (clearBtn) {
      clearBtn.classList.toggle('hidden', !AppState.catalogSearch);
    }

    // 2. Synchronize search input value only if changed programmatically (prevents cursor jump)
    const searchInput = document.getElementById('catalog-search-input');
    if (searchInput && searchInput.value !== AppState.catalogSearch) {
      searchInput.value = AppState.catalogSearch;
    }

    // 3. Update Active Filter Tags Container in-place
    const tagsContainer = document.getElementById('catalog-active-filter-tags-container');
    if (tagsContainer) {
      const tagsHtml = renderCatalogActiveFilterTags();
      tagsContainer.innerHTML = tagsHtml;
      tagsContainer.className = tagsHtml ? 'mt-2' : 'hidden';
    }

    // 5. Update Product Count Badge
    const countEl = document.getElementById('catalog-product-count');
    if (countEl) {
      countEl.textContent = `${filtered.length} Products`;
    }

    // 6. Update Filter Button Badge/Label
    const sortFilterBadge = document.getElementById('catalog-sort-filter-badge');
    if (sortFilterBadge) {
      const activeFilterCount = (AppState.catalogCategory !== 'all' ? 1 : 0) +
        (AppState.catalogRatioFilter !== 'all' ? 1 : 0) +
        (AppState.catalogMaxPrice < 12000 ? 1 : 0) +
        (Boolean(AppState.catalogSearch) ? 1 : 0);
      const sortLabels = {
        popular: 'Popular',
        newest: 'Newest First',
        price_asc: 'Price: Low to High',
        price_desc: 'Price: High to Low',
        rating: 'Highest Rated',
        name_asc: 'A – Z',
        gifts_him: '👔 For Him',
        gifts_her: '🌸 For Her',
        gifting: '🎁 Gift Sets',
        viscosity: 'Viscosity: Low–High'
      };
      const currentSortLabel = sortLabels[AppState.catalogSort] || 'Popular';
      if (activeFilterCount > 0) {
        sortFilterBadge.innerHTML = `
          <span class="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#8a611c] text-white text-[10px] font-bold leading-none shadow-2xs">
            ${activeFilterCount}
          </span>
        `;
      } else {
        sortFilterBadge.innerHTML = `
          <span class="text-[11px] text-on-surface-variant font-normal font-spec-numeral hidden sm:inline whitespace-nowrap">• ${currentSortLabel}</span>
        `;
      }
    }

    // 7. Smooth, layout-stable Product Content Mutation (respects prefers-reduced-motion)
    const prevHeight = container.offsetHeight;
    if (prevHeight > 0) container.style.minHeight = `${prevHeight}px`;
    const prefersReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!prefersReduced) container.style.opacity = '0.78';

    container.innerHTML = renderCatalogProductsContent(filtered);

    const finishSwap = () => {
      if (seq !== catalogFilterSeq) return;
      container.style.opacity = '1';
      container.style.minHeight = '';
    };
    if (!prefersReduced && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(finishSwap);
    } else {
      finishSwap();
    }

    try {
      if (typeof initSotdInteractions === 'function') initSotdInteractions();
    } catch (_e) {}

    return true;
  }
  window.reconcileCatalogDom = reconcileCatalogDom;

  // Catalog handlers
  window.setCatalogCategory = function (cat) {
    try {
      sessionStorage.removeItem('vk_catalog_scrollY');
      sessionStorage.removeItem('vk_catalog_visibleCount');
    } catch (_e) {}
    AppState.catalogCategory = normalizeCatalogCategory(cat);
    AppState.catalogVisibleCount = 8;
    syncCatalogHashUrl();
    syncGlobalFilterDrawerDom();
    if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
      reconcileCatalogDom();
    } else {
      renderActiveView();
    }
  };

  let catalogSearchDebounceTimer = null;
  let catalogAnalyticsDebounceTimer = null;

  window.setCatalogSearch = function (val, immediate = false) {
    let cleanVal = val;
    if (typeof window !== 'undefined' && window.ContentModeration) {
      cleanVal = window.ContentModeration.sanitizeSearchQuery(val);
    } else if (typeof cleanVal === 'string') {
      cleanVal = cleanVal.slice(0, 100);
    }
    AppState.catalogSearch = cleanVal;
    AppState.catalogVisibleCount = 8;
    clearTimeout(catalogSearchDebounceTimer);

    const performUpdate = () => {
      // If currently on catalog page and container exists, perform zero-refresh surgical DOM reconciliation
      if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
        reconcileCatalogDom();
      } else {
        renderActiveView({ preserveScroll: true });
        const input = document.getElementById('catalog-search-input');
        if (input && document.activeElement !== input) {
          if (typeof input.focus === 'function') input.focus({ preventScroll: true });
          if (typeof input.setSelectionRange === 'function') input.setSelectionRange(input.value.length, input.value.length);
        }
      }
    };

    const isTest = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__)) ||
                   (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__));

    if (immediate || !val || isTest) {
      performUpdate();
    } else {
      // 50ms micro-debounce: zero layout shift, instantaneous 120fps typing response
      catalogSearchDebounceTimer = setTimeout(performUpdate, 50);
    }

    // Analytics search event with 500ms debounce
    clearTimeout(catalogAnalyticsDebounceTimer);
    if (cleanVal) {
      catalogAnalyticsDebounceTimer = setTimeout(() => {
        if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackSearch === 'function') {
          window.VistaraAnalytics.trackSearch(cleanVal);
        }
      }, 500);
    }
  };

  // Home Screen Instant Predictive Search Bar (strictly in-memory cache, ZERO DB calls)
  window.handleHomeSearchInput = function (rawVal) {
    let q = String(rawVal || '').trim();
    if (typeof window !== 'undefined' && window.ContentModeration) {
      q = window.ContentModeration.sanitizeSearchQuery(q).toLowerCase();
    } else {
      q = q.slice(0, 100).toLowerCase();
    }
    const clearBtn = document.getElementById('home-search-clear-btn');
    const dropdown = document.getElementById('home-search-dropdown');
    if (clearBtn) clearBtn.classList.toggle('hidden', !q);
    if (!dropdown) return;

    if (!q) {
      dropdown.classList.add('hidden');
      dropdown.innerHTML = '';
      return;
    }

    // PURE CACHED SEARCH: strictly queries Store.getProducts() in memory; ZERO DB calls!
    const allProducts = (Store && typeof Store.getProducts === 'function') ? Store.getProducts() : [];
    const matches = allProducts.filter(p => {
      const name = String(p.name || '').toLowerCase();
      const shortName = String(p.shortName || '').toLowerCase();
      const cat = String(p.category || '').toLowerCase();
      const sub = String(p.subtitle || '').toLowerCase();
      const sku = String(p.sku || '').toLowerCase();
      return name.includes(q) || shortName.includes(q) || cat.includes(q) || sub.includes(q) || sku.includes(q);
    }).slice(0, 8);

    if (matches.length === 0) {
      dropdown.innerHTML = `
        <div class="p-5 text-center flex flex-col items-center gap-2 bg-white">
          <span class="material-symbols-outlined text-3xl text-outline/60" aria-hidden="true">search_off</span>
          <p class="text-xs font-bold text-primary">No products found for "${esc(rawVal)}"</p>
          <p class="text-[11px] text-on-surface-variant">Try searching for "epoxy", "bridal", "pigment", or "mold".</p>
          <button type="button" onclick="window.navigateTo('catalog', 'all'); window.closeHomeSearchDropdown();" class="mt-1 px-4 py-1.5 rounded-xl bg-primary text-white text-xs font-bold shadow-xs cursor-pointer">
            Browse All Catalogue Products (${allProducts.length})
          </button>
        </div>
      `;
      dropdown.classList.remove('hidden');
      return;
    }

    dropdown.innerHTML = `
      <div class="p-2.5 sm:p-3 border-b border-[#e4e0d8] bg-[#f7f5f0] flex items-center justify-between text-[11px] font-semibold text-on-surface-variant">
        <span>Instant Matches (${matches.length})</span>
        <button type="button" onclick="window.submitHomeSearch()" class="text-secondary font-bold hover:underline cursor-pointer">
          View All in Catalogue →
        </button>
      </div>
      <div class="divide-y divide-[#e4e0d8]/60 bg-white">
        ${matches.map(p => `
          <div onclick="window.navigateTo('product', '${esc(p.id)}'); window.closeHomeSearchDropdown(); if (typeof window.closeHeaderSearch === 'function') window.closeHeaderSearch();" class="search-result-item p-2.5 sm:p-3 bg-white hover:bg-[#faf8f5] transition-colors flex items-center gap-3 cursor-pointer group">
            <img src="${esc(p.image)}" alt="${esc(p.name)}" class="w-12 h-12 rounded-xl object-cover bg-[#f3f0e8] shrink-0 border border-[#e4e0d8] group-hover:scale-105 transition-transform" />
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-xs font-bold text-primary group-hover:text-secondary transition-colors line-clamp-1">${esc(p.name)}</span>
                <span class="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#eeebe2] text-[#484f5c] font-medium">${esc(p.category)}</span>
                ${p.inStock === false ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-red-100 text-red-800">Out of Stock</span>' : ''}
              </div>
              <p class="text-[11px] text-on-surface-variant line-clamp-1 mt-0.5">${esc(p.subtitle || p.shortName)}</p>
            </div>
            <div class="text-right shrink-0">
              <span class="font-spec-numeral text-xs sm:text-sm font-bold text-primary">${formatINR(p.price)}</span>
              ${p.regularPrice && p.regularPrice > p.price ? `<span class="block line-through text-[10px] text-outline">${formatINR(p.regularPrice)}</span>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    dropdown.classList.remove('hidden');
  };

  window.handleHomeSearchFocus = function () {
    const input = document.getElementById('home-product-search-input');
    if (input && input.value.trim()) {
      window.handleHomeSearchInput(input.value);
    }
  };

  window.closeHomeSearchDropdown = function () {
    const dropdown = document.getElementById('home-search-dropdown');
    if (dropdown) dropdown.classList.add('hidden');
  };

  // Header Search Icon Drawer Controller (Left of Wishlist button)
  window.toggleHeaderSearch = function () {
    const drawer = document.getElementById('header-search-bar-drawer');
    if (!drawer) return;
    const isHidden = drawer.classList.contains('hidden');
    if (isHidden) {
      window.openHeaderSearch();
    } else {
      window.closeHeaderSearch();
    }
  };

  window.openHeaderSearch = function () {
    const drawer = document.getElementById('header-search-bar-drawer');
    if (!drawer) return;
    drawer.classList.remove('hidden');
    const input = document.getElementById('home-product-search-input');
    if (input) {
      setTimeout(() => {
        input.focus();
        if (input.value.trim()) {
          window.handleHomeSearchInput(input.value);
        }
      }, 60);
    }
  };

  window.closeHeaderSearch = function () {
    const drawer = document.getElementById('header-search-bar-drawer');
    if (drawer) {
      drawer.classList.add('hidden');
    }
    const dropdown = document.getElementById('home-search-dropdown');
    if (dropdown) {
      dropdown.classList.add('hidden');
    }
  };

  window.clearHomeSearch = function () {
    const input = document.getElementById('home-product-search-input');
    if (input) {
      input.value = '';
      input.focus();
    }
    window.handleHomeSearchInput('');
  };

  window.applyHomeSearchQuery = function (term) {
    const input = document.getElementById('home-product-search-input');
    if (input) {
      input.value = term;
      input.focus();
    }
    window.handleHomeSearchInput(term);
  };

  window.submitHomeSearch = function () {
    const input = document.getElementById('home-product-search-input');
    const q = input ? input.value.trim() : '';
    window.closeHomeSearchDropdown();
    window.closeHeaderSearch();
    AppState.catalogCategory = 'all';
    AppState.catalogSearch = q;
    const targetHash = q ? `#/catalog?q=${encodeURIComponent(q)}` : '#/catalog';
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    handleRouteChange(true);
    if (typeof window.setCatalogSearch === 'function') {
      window.setCatalogSearch(q, true);
    }
  };

  window.manualRefreshCatalog = async function () {
    if (Store && typeof Store.refreshCatalog === 'function') {
      const res = await Store.refreshCatalog({ smooth: true, manual: true });
      return res;
    }
    return { success: false };
  };

  window.handleHomeSearchKeyDown = function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      window.submitHomeSearch();
    } else if (e.key === 'Escape') {
      window.closeHomeSearchDropdown();
      if (typeof window.closeHeaderSearch === 'function') {
        window.closeHeaderSearch();
      }
    }
  };

  window.dismissBridalBanner = function (e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    try {
      localStorage.setItem('vk_dismissed_bridal_banner', 'true');
    } catch (err) {
      console.warn('[Vistāra] Could not write to localStorage:', err);
    }
    const banner = document.getElementById('catalog-bridal-banner');
    if (banner) {
      banner.style.transition = 'opacity 0.25s ease, transform 0.25s ease, max-height 0.3s ease, margin 0.3s ease, padding 0.3s ease';
      banner.style.opacity = '0';
      banner.style.transform = 'scale(0.97)';
      banner.style.maxHeight = banner.scrollHeight + 'px';
      setTimeout(() => {
        banner.style.maxHeight = '0px';
        banner.style.marginTop = '0px';
        banner.style.marginBottom = '0px';
        banner.style.paddingTop = '0px';
        banner.style.paddingBottom = '0px';
        banner.style.overflow = 'hidden';
        setTimeout(() => banner.remove(), 300);
      }, 10);
    }
  };

  window.setCatalogSort = function (sortVal) {
    AppState.catalogSort = sortVal;
    AppState.catalogVisibleCount = 8;
    syncCatalogHashUrl();
    syncGlobalFilterDrawerDom();
    syncCatalogSortModalDom();
    if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
      reconcileCatalogDom();
    } else {
      renderActiveView();
    }
  };

  window.toggleCatalogSortModal = function (show) {
    const modal = document.getElementById('catalog-sort-modal');
    if (!modal) return;
    if (show) {
      syncCatalogSortModalDom();
      modal.classList.remove('hidden');
      syncBodyModalLock(true);
    } else {
      modal.classList.add('hidden');
      syncBodyModalLock(false);
    }
  };

  window.setCatalogView = function () {
    AppState.catalogView = 'grid';
    renderActiveView();
  };

  window.setCatalogRatio = function (ratio) {
    AppState.catalogRatioFilter = ratio;
    AppState.catalogVisibleCount = 8;
    syncCatalogHashUrl();
    syncGlobalFilterDrawerDom();
    if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
      reconcileCatalogDom();
    } else {
      renderActiveView();
    }
  };

  let catalogPriceRaf = null;
  window.setCatalogMaxPrice = function (price) {
    AppState.catalogMaxPrice = Number(price) || 12000;
    AppState.catalogVisibleCount = 8;
    const labelEl = document.getElementById('drawer-price-label');
    if (labelEl) labelEl.textContent = 'Up to ' + formatINR(AppState.catalogMaxPrice);
    const isTest = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__)) ||
                   (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__));
    const applyPriceUpdate = () => {
      syncGlobalFilterDrawerDom();
      if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
        reconcileCatalogDom();
      } else {
        renderActiveView();
      }
    };
    if (isTest || typeof requestAnimationFrame === 'undefined') {
      applyPriceUpdate();
    } else {
      if (catalogPriceRaf) cancelAnimationFrame(catalogPriceRaf);
      catalogPriceRaf = requestAnimationFrame(applyPriceUpdate);
    }
  };

  window.resetCatalogFilters = function () {
    AppState.catalogCategory = 'all';
    AppState.catalogSearch = '';
    AppState.catalogSort = 'popular';
    AppState.catalogRatioFilter = 'all';
    AppState.catalogMaxPrice = 12000;
    AppState.feedPersona = 'all';
    if (typeof Store.setPersonaPreference === 'function') {
      Store.setPersonaPreference('all');
    }
    AppState.catalogVisibleCount = 8;
    syncCatalogHashUrl();
    syncGlobalFilterDrawerDom();
    if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
      reconcileCatalogDom();
    } else {
      renderActiveView();
    }
    window.toggleCatalogFilterDrawer(false);
  };

  // Apple-Grade Progressive Infinite Scroll Architecture
  let catalogScrollObserver = null;
  let catalogScrollListenerAttached = false;
  let infiniteScrollDebounce = false;

  function initCatalogInfiniteScroll() {
    if (catalogScrollObserver) {
      catalogScrollObserver.disconnect();
      catalogScrollObserver = null;
    }

    const sentinel = document.getElementById('catalog-sentinel-trigger') || document.getElementById('catalog-scroll-sentinel');
    if (!sentinel) return;

    if (typeof IntersectionObserver !== 'undefined') {
      catalogScrollObserver = new IntersectionObserver((entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          triggerInfiniteScrollLoad();
        }
      }, {
        root: null,
        rootMargin: '350px 0px',
        threshold: 0
      });
      catalogScrollObserver.observe(sentinel);
    }
  }

  function initCatalogScrollListener() {
    if (catalogScrollListenerAttached) return;
    catalogScrollListenerAttached = true;
    if (typeof window === 'undefined') return;
    window.addEventListener('scroll', () => {
      if (AppState.currentRoute !== 'catalog') return;
      try {
        sessionStorage.setItem('vk_catalog_visibleCount', String(AppState.catalogVisibleCount || 8));
      } catch (_e) {}
      const sentinel = document.getElementById('catalog-scroll-sentinel');
      if (!sentinel) return;
      const rect = sentinel.getBoundingClientRect();
      const vh = window.innerHeight || (document.documentElement ? document.documentElement.clientHeight : 800);
      if (rect.top <= vh + 350) {
        triggerInfiniteScrollLoad();
      }
    }, { passive: true });
  }

  function triggerInfiniteScrollLoad() {
    if (infiniteScrollDebounce || AppState.isLoadingMoreCatalog) return;
    const filtered = getFilteredCatalogProducts();
    if (AppState.catalogVisibleCount >= filtered.length) return;

    infiniteScrollDebounce = true;
    AppState.isLoadingMoreCatalog = true;

    const skeletonEl = document.getElementById('catalog-skeleton-loader');
    if (skeletonEl) skeletonEl.classList.remove('hidden');

    const isTest = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__)) ||
                   (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__));

    const applyCatalogAppend = () => {
      if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
        reconcileCatalogDom();
      } else {
        renderActiveView({ preserveScroll: true });
      }
    };

    if (isTest) {
      AppState.catalogVisibleCount = Math.min(AppState.catalogVisibleCount + 8, filtered.length);
      AppState.isLoadingMoreCatalog = false;
      infiniteScrollDebounce = false;
      applyCatalogAppend();
    } else {
      setTimeout(() => {
        AppState.catalogVisibleCount = Math.min(AppState.catalogVisibleCount + 8, filtered.length);
        AppState.isLoadingMoreCatalog = false;
        infiniteScrollDebounce = false;
        applyCatalogAppend();
      }, 120);
    }
  }

  window.loadMoreCatalog = function () {
    const filtered = getFilteredCatalogProducts();
    AppState.catalogVisibleCount = Math.min(AppState.catalogVisibleCount + 8, filtered.length);
    if (AppState.currentRoute === 'catalog' && document.getElementById('catalog-products-container')) {
      reconcileCatalogDom();
    } else {
      renderActiveView({ preserveScroll: true });
    }
  };

  window.toggleCatalogFilterDrawer = function (show) {
    const drawer = document.getElementById('global-filter-drawer');
    if (!drawer) return;
    if (show) {
      syncGlobalFilterDrawerDom();
      drawer.classList.remove('hidden');
      syncBodyModalLock(true);
    } else {
      drawer.classList.add('hidden');
      syncBodyModalLock(false);
    }
  };

  // PDP handlers
  let pdpGalleryScrollTimer = null;
  let isProgrammaticGalleryScroll = false;

  function syncPdpGalleryIndicators(idx, gallery, scrollThumbIntoView = true) {
    const clampedIdx = Math.max(0, Math.min(idx, Math.max(0, gallery.length - 1)));
    AppState.pdpGalleryIdx = clampedIdx;
    const newImgUrl = gallery[clampedIdx];
    const loupeImg = document.getElementById('pdp-loupe-img');
    const thumbs = document.querySelectorAll('#pdp-thumbnails-list .pdp-thumb-btn');
    const slideImgs = document.querySelectorAll('#pdp-gallery-track [data-gallery-slide]');

    if (loupeImg && newImgUrl) loupeImg.src = newImgUrl;
    if (slideImgs && slideImgs.length) {
      slideImgs.forEach((imgEl, sIdx) => {
        if (Math.abs(sIdx - clampedIdx) <= 1) {
          if (imgEl.dataset && imgEl.dataset.src && !imgEl.getAttribute('src')) {
            imgEl.setAttribute('src', imgEl.dataset.src);
            imgEl.removeAttribute('data-src');
          }
        }
        if (sIdx === clampedIdx) {
          imgEl.id = 'pdp-main-img';
        } else if (imgEl.id === 'pdp-main-img') {
          imgEl.removeAttribute('id');
        }
      });
    }
    const counterEl = document.getElementById('pdp-gallery-counter');
    if (counterEl && gallery.length > 1) {
      counterEl.textContent = `${clampedIdx + 1} / ${gallery.length}`;
    }
    if (thumbs && thumbs.length) {
      thumbs.forEach((btn, thumbIdx) => {
        const isActive = thumbIdx === clampedIdx;
        btn.classList.toggle('border-primary', isActive);
        btn.classList.toggle('ring-2', isActive);
        btn.classList.toggle('ring-primary/30', isActive);
        btn.classList.toggle('scale-[1.02]', isActive);
        btn.classList.toggle('border-[#e4e0d8]', !isActive);
        btn.classList.toggle('opacity-75', !isActive);
        if (isActive && scrollThumbIntoView && typeof btn.scrollIntoView === 'function') {
          btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    }
  }

  window.handlePdpGalleryScroll = function (trackEl) {
    if (!trackEl || isProgrammaticGalleryScroll) return;
    if (pdpGalleryScrollTimer) clearTimeout(pdpGalleryScrollTimer);
    pdpGalleryScrollTimer = setTimeout(() => {
      const w = trackEl.clientWidth || 1;
      const idx = Math.round(trackEl.scrollLeft / w);
      const prod = Store.getProductById(AppState.currentProductId);
      if (!prod) return;
      const gallery = (Array.isArray(prod.gallery) && prod.gallery.length)
        ? prod.gallery
        : (Array.isArray(prod.images) && prod.images.length)
        ? prod.images
        : (prod.image ? [prod.image] : []);
      if (idx !== AppState.pdpGalleryIdx && idx >= 0 && idx < gallery.length) {
        syncPdpGalleryIndicators(idx, gallery, true);
      }
    }, 60);
  };

  window.selectPdpGallery = function (idx) {
    const prod = Store.getProductById(AppState.currentProductId);
    if (!prod) {
      AppState.pdpGalleryIdx = idx;
      renderActiveView({ preserveScroll: true });
      return;
    }

    const gallery = (Array.isArray(prod.gallery) && prod.gallery.length)
      ? prod.gallery
      : (Array.isArray(prod.images) && prod.images.length)
      ? prod.images
      : (prod.image ? [prod.image] : []);

    const clampedIdx = Math.max(0, Math.min(idx, Math.max(0, gallery.length - 1)));
    const newImgUrl = gallery[clampedIdx] || prod.image;
    if (!newImgUrl) return;

    const track = document.getElementById('pdp-gallery-track');
    syncPdpGalleryIndicators(clampedIdx, gallery, true);

    if (track && track.clientWidth > 0) {
      isProgrammaticGalleryScroll = true;
      if (typeof track.scrollTo === 'function') {
        track.scrollTo({ left: clampedIdx * track.clientWidth, behavior: 'smooth' });
      } else {
        track.scrollLeft = clampedIdx * track.clientWidth;
      }
      setTimeout(() => { isProgrammaticGalleryScroll = false; }, 350);
    } else {
      const mainImg = document.getElementById('pdp-main-img');
      if (mainImg) mainImg.src = newImgUrl;
    }
  };

  window.selectPdpVariant = function (idx) {
    AppState.selectedVariantIdx = idx;
    AppState.pdpSelectedSizeIdx = idx;
    renderActiveView({ preserveScroll: true });
    const prod = Store.getProductById(AppState.currentProductId);
    const v = prod && prod.variants && prod.variants[idx];
    if (v) window.showToast(`Selected ${v.label}`, `${formatINR(v.price)} • ${v.unitPrice || 'Artisan Edition'}`);
  };

  window.setPdpCustomNote = function (val) {
    if (typeof window !== 'undefined' && window.ContentModeration) {
      AppState.pdpCustomNote = window.ContentModeration.sanitizeTextInput(val, window.ContentModeration.INPUT_LIMITS.ENGRAVING_NOTE);
    } else {
      AppState.pdpCustomNote = String(val || '').slice(0, 150);
    }
  };

  function reconcilePdpQtyDom() {
    const prod = Store.getProductById(AppState.currentProductId);
    if (!prod) return false;
    const item = typeof window.getCurrentPdpCartItem === 'function' ? window.getCurrentPdpCartItem() : null;
    const unitPrice = item ? Number(item.price || prod.price || 0) : Number(prod.price || 0);
    const effectiveUnit = Store.getEffectiveUnitPrice(unitPrice, AppState.pdpQty);
    const totalCtaPrice = effectiveUnit * AppState.pdpQty;

    const qtyEl = document.getElementById('pdp-qty-value');
    const qtyTotalEl = document.getElementById('pdp-qty-total');
    const desktopPriceEl = document.getElementById('pdp-dock-desktop-price');
    const buyNowPriceEl = document.getElementById('pdp-buy-now-price');

    if (qtyEl) qtyEl.textContent = String(AppState.pdpQty);
    if (qtyTotalEl) {
      qtyTotalEl.textContent = `Total: ${formatINR(totalCtaPrice)}`;
      qtyTotalEl.classList.toggle('hidden', AppState.pdpQty <= 1);
    }
    if (desktopPriceEl) desktopPriceEl.textContent = formatINR(totalCtaPrice);
    if (buyNowPriceEl) buyNowPriceEl.textContent = `at ${formatINR(totalCtaPrice)}`;

    const tierStrip = document.getElementById('pdp-tier-strip');
    if (tierStrip) {
      const q = AppState.pdpQty;
      const activeTier = q >= 6 ? '3' : (q >= 3 ? '2' : '1');
      tierStrip.querySelectorAll('[data-tier]').forEach((card) => {
        const isActive = card.getAttribute('data-tier') === activeTier;
        card.classList.toggle('bg-primary', isActive);
        card.classList.toggle('text-white', isActive);
        card.classList.toggle('border-primary', isActive);
        card.classList.toggle('shadow-xs', isActive);
        card.classList.toggle('bg-white', !isActive);
        card.classList.toggle('text-primary', !isActive);
        card.classList.toggle('border-[#e4e0d8]', !isActive);
      });
    }
    return Boolean(qtyEl);
  }

  window.changePdpQty = function (delta) {
    const prod = Store.getProductById(AppState.currentProductId);
    const maxStock = (prod && prod.stockQuantity) ? prod.stockQuantity : 10;
    if (delta > 0 && AppState.pdpQty >= maxStock) {
      window.showToast('Maximum Artisan Stock Reached', `Only ${maxStock} units available for this handcrafted batch.`, {
        type: 'warning',
        icon: 'inventory_2'
      });
      return;
    }
    AppState.pdpQty = Math.max(1, Math.min(maxStock, AppState.pdpQty + delta));
    // Surgical zero-jump DOM reconciliation (no image reload, no gallery scroll reset, no lag)
    if (!reconcilePdpQtyDom()) {
      renderActiveView({ preserveScroll: true });
    }
  };

  window.getCurrentPdpCartItem = function () {
    const prod = Store.getProductById(AppState.currentProductId);
    if (!prod) return null;

    const activeVarIdx = AppState.selectedVariantIdx || 0;
    const v = (prod.variants && prod.variants[activeVarIdx]) || {
      label: 'Standard Edition',
      price: prod.price,
      regularPrice: prod.regularPrice
    };

    const colors = (prod.colors || []).map((c, i) => (typeof c === 'string' ? { id: 'c' + i, label: c } : c));
    const shapes = (prod.shapes || []).map((s, i) => (typeof s === 'string' ? { id: 's' + i, label: s } : s));
    const sizes = (prod.sizes || []).map((sz, i) => (typeof sz === 'string' ? { id: 'sz' + i, label: sz, priceDelta: 0 } : sz));
    const activeColor = colors.length > 0 ? (colors[AppState.pdpSelectedColorIdx] || colors[0]) : null;
    const activeShape = shapes.length > 0 ? (shapes[AppState.pdpSelectedShapeIdx] || shapes[0]) : null;
    const activeSize = sizes.length > 0 ? (sizes[AppState.pdpSelectedSizeIdx] || sizes[0]) : null;
    const sizeDelta = activeSize?.priceDelta || 0;

    // Anchor base edition to prod.price to guarantee 100% price match with catalogue and PDP
    const baseVPrice = (activeVarIdx === 0 || !v.price)
      ? Number(prod.price || 0)
      : Number(v.price || prod.price || 0);
    const baseVRegPrice = (activeVarIdx === 0 || !v.regularPrice)
      ? Number(prod.regularPrice || Math.round((prod.price || 0) * 1.25))
      : Number(v.regularPrice || prod.regularPrice || Math.round((prod.price || 0) * 1.25));

    const finalPrice = baseVPrice + sizeDelta;
    const finalRegPrice = Math.max(finalPrice, baseVRegPrice + sizeDelta);
    const varietyParts = [v.label, activeShape?.label, activeSize?.label ? `(${activeSize.label})` : ''].filter(Boolean);

    return {
      productId: prod.id,
      sku: prod.sku,
      variantId: v.id || '',
      name: prod.name,
      variantLabel: varietyParts.join(' • '),
      color: activeColor ? activeColor.label : '',
      shape: activeShape ? activeShape.label : '',
      size: activeSize ? activeSize.label : '',
      price: finalPrice,
      regularPrice: finalRegPrice,
      qty: Math.max(1, AppState.pdpQty || 1),
      image: prod.image,
      customNote: AppState.pdpCustomNote
    };
  };

  window.addPdpToCart = function (opts = {}) {
    const button = opts?.silent ? null : (opts?.button || document.getElementById('pdp-add-to-cart-btn'));
    const prod = Store.getProductById(AppState.currentProductId);
    if (!prod || prod.inStock === false) {
      showBagButtonFeedback(button, false);
      return false;
    }
    const maxStock = prod.stockQuantity || 10;
    if (bagItemCount(prod.id) + (AppState.pdpQty || 1) > maxStock) {
      showBagButtonFeedback(button, false);
      return false;
    }
    const item = window.getCurrentPdpCartItem();
    if (!item || !updateBagAndConfirm(item)) {
      showBagButtonFeedback(button, false);
      return false;
    }
    showBagButtonFeedback(button, true);

    if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackAddToCart === 'function') {
      window.VistaraAnalytics.trackAddToCart(
        { ...prod, price: item.price },
        { label: item.variantLabel, price: item.price },
        item.qty
      );
    }
    return true;
  };

  function persistCustomOrderDrafts() {
    try {
      const safeCopy = {};
      for (const [pid, fields] of Object.entries(AppState.customOrderDrafts || {})) {
        safeCopy[pid] = {};
        for (const [fid, entry] of Object.entries(fields || {})) {
          safeCopy[pid][fid] = {
            value: entry?.value || '',
            filePath: entry?.filePath || '',
            previewUrl: entry?.previewUrl || ''
          };
        }
      }
      sessionStorage.setItem('vk_custom_order_drafts', JSON.stringify(safeCopy));
    } catch (_e) {}
  }

  window.buyNowCustomOrderPiece = function (pieceId) {
    const prod = Store.getProductById(pieceId);
    if (!prod) {
      window.navigateTo('product', pieceId);
      return;
    }
    const item = {
      productId: prod.id,
      sku: prod.sku,
      name: prod.name,
      variantId: 'default',
      variantLabel: 'Standard Edition',
      price: Number(prod.price || 0),
      regularPrice: Number(prod.regularPrice || prod.price || 0),
      image: prod.image || '',
      qty: 1
    };
    const enabledFields = Array.isArray(prod.specFields) ? prod.specFields : [];
    if (enabledFields.length > 0) {
      window.openCustomOrderModal(prod, item);
      return;
    }
    item.personalization = [];
    AppState.checkoutMode = 'buy_now';
    AppState.buyNowItem = item;
    window.openCheckoutModal({ mode: 'buy_now', item });
  };

  window.buyNowPdp = function () {
    const prod = Store.getProductById(AppState.currentProductId);
    if (!prod || prod.inStock === false) {
      window.showToast('Item Out of Stock', 'This piece is currently unavailable.');
      return;
    }
    const item = window.getCurrentPdpCartItem();
    if (!item) return;

    if (prod.isCustomOrderPiece) {
      const enabledFields = Array.isArray(prod.specFields) ? prod.specFields : [];
      if (enabledFields.length > 0) {
        window.openCustomOrderModal(prod, item);
        return;
      }
      item.personalization = [];
    }

    // Isolate single product directly for Buy Now without touching or clearing general cart
    AppState.checkoutMode = 'buy_now';
    AppState.buyNowItem = item;

    window.openCheckoutModal({ mode: 'buy_now', item });
  };

  window.openCustomOrderModal = function (prod, item) {
    if (!prod) return;
    AppState.customOrderProductId = prod.id;
    AppState.customOrderPendingItem = item || window.getCurrentPdpCartItem();
    AppState.customOrderErrors = {};
    if (!AppState.customOrderDrafts[prod.id]) {
      AppState.customOrderDrafts[prod.id] = {};
    }
    renderCustomOrderModal();
  };

  window.closeCustomOrderModal = function () {
    const modal = document.getElementById('custom-order-modal');
    if (modal) modal.remove();
  };

  window.setCustomOrderDraftValue = function (productId, fieldId, value) {
    if (!AppState.customOrderDrafts[productId]) AppState.customOrderDrafts[productId] = {};
    const prev = AppState.customOrderDrafts[productId][fieldId] || {};
    AppState.customOrderDrafts[productId][fieldId] = { ...prev, value: String(value || '') };
    if (AppState.customOrderErrors[fieldId]) {
      delete AppState.customOrderErrors[fieldId];
      const errEl = document.getElementById(`co-err-${fieldId}`);
      if (errEl) errEl.textContent = '';
      const inputEl = document.getElementById(`co-input-${fieldId}`);
      if (inputEl) inputEl.classList.remove('border-error');
    }
    persistCustomOrderDrafts();
  };

  window.handleCustomOrderPhotoInput = async function (ev, productId, fieldId) {
    const file = ev?.target?.files?.[0];
    if (!file) return;
    try {
      const webpData = await compressStudioFileToWebp(file);
      if (!AppState.customOrderDrafts[productId]) AppState.customOrderDrafts[productId] = {};
      AppState.customOrderDrafts[productId][fieldId] = {
        ...(AppState.customOrderDrafts[productId][fieldId] || {}),
        pendingDataUrl: webpData
      };
      await window.uploadCustomOrderDraftPhoto(productId, fieldId, webpData);
    } catch (err) {
      AppState.customOrderErrors[fieldId] = (err && err.message) ? String(err.message) : 'Unable to process image.';
      renderCustomOrderModal();
    } finally {
      if (ev?.target) ev.target.value = '';
    }
  };

  window.retryCustomOrderPhotoUpload = async function (productId, fieldId) {
    const pendingDataUrl = AppState.customOrderDrafts?.[productId]?.[fieldId]?.pendingDataUrl;
    if (!pendingDataUrl) return;
    await window.uploadCustomOrderDraftPhoto(productId, fieldId, pendingDataUrl);
  };

  window.uploadCustomOrderDraftPhoto = async function (productId, fieldId, dataUrl) {
    if (typeof Store.isAuthenticated === 'function' && !Store.isAuthenticated()) {
      AppState.customOrderErrors[fieldId] = 'Please sign in to upload your photo securely.';
      renderCustomOrderModal();
      return;
    }
    AppState.customOrderUploading[fieldId] = true;
    delete AppState.customOrderErrors[fieldId];
    renderCustomOrderModal();
    try {
      const res = await Store.uploadCustomOrderPhoto(dataUrl);
      if (!AppState.customOrderDrafts[productId]) AppState.customOrderDrafts[productId] = {};
      AppState.customOrderDrafts[productId][fieldId] = {
        value: 'Uploaded photo',
        filePath: res.path,
        previewUrl: res.signedUrl || ''
      };
      delete AppState.customOrderErrors[fieldId];
      persistCustomOrderDrafts();
    } catch (err) {
      AppState.customOrderErrors[fieldId] = (err && err.message) ? String(err.message) : 'Upload failed. Please retry.';
    } finally {
      AppState.customOrderUploading[fieldId] = false;
      renderCustomOrderModal();
    }
  };

  window.submitCustomOrderPersonalization = function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const prod = Store.getProductById(AppState.customOrderProductId);
    if (!prod) return;
    if (Object.values(AppState.customOrderUploading || {}).some(Boolean)) {
      window.showToast('Upload in Progress', 'Please wait for your photo upload to finish.');
      return;
    }

    const fields = Array.isArray(prod.specFields) ? prod.specFields : [];
    const draft = AppState.customOrderDrafts[prod.id] || {};
    const errors = {};
    const personalization = [];

    for (const field of fields) {
      const entry = draft[field.id] || {};
      const fieldType = String(field.type || 'text').toLowerCase();
      if (fieldType === 'photo') {
        const filePath = String(entry.filePath || '').trim();
        if (field.required && !filePath) {
          errors[field.id] = `Please upload ${field.label}.`;
        } else if (filePath) {
          personalization.push({
            fieldId: field.id,
            label: field.label,
            type: 'photo',
            value: 'Uploaded photo',
            filePath
          });
        }
      } else {
        const val = String(entry.value || '').trim();
        if (field.required && !val) {
          errors[field.id] = `Please enter ${field.label}.`;
        } else if (val) {
          personalization.push({
            fieldId: field.id,
            label: field.label,
            type: fieldType,
            value: val
          });
        }
      }
    }

    AppState.customOrderErrors = errors;
    if (Object.keys(errors).length > 0) {
      renderCustomOrderModal();
      return;
    }

    const item = {
      ...(AppState.customOrderPendingItem || window.getCurrentPdpCartItem()),
      personalization
    };
    AppState.checkoutMode = 'buy_now';
    AppState.buyNowItem = item;
    window.closeCustomOrderModal();
    window.openCheckoutModal({ mode: 'buy_now', item });
  };

  function renderCustomOrderModal() {
    const existing = document.getElementById('custom-order-modal');
    if (existing) existing.remove();
    const prod = Store.getProductById(AppState.customOrderProductId);
    if (!prod) return;
    const fields = Array.isArray(prod.specFields) ? prod.specFields : [];
    const draft = AppState.customOrderDrafts[prod.id] || {};
    const anyUploading = Object.values(AppState.customOrderUploading || {}).some(Boolean);
    const isSignedIn = typeof Store.isAuthenticated === 'function' ? Store.isAuthenticated() : true;

    const wrapper = document.createElement('div');
    wrapper.id = 'custom-order-modal';
    wrapper.className = 'fixed inset-0 z-[99998] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4';
    wrapper.onclick = (e) => { if (e.target === wrapper) window.closeCustomOrderModal(); };
    wrapper.innerHTML = `
      <div class="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#e4e0d8] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div class="px-4 py-3.5 border-b border-[#e4e0d8] bg-[#faf8f5] flex items-center justify-between gap-2">
          <h2 class="font-serif font-bold text-base text-primary truncate">Personalise Your Order</h2>
          <button type="button" onclick="window.closeCustomOrderModal()" aria-label="Close personalization" class="w-8 h-8 rounded-full hover:bg-[#efeae1] flex items-center justify-center text-primary cursor-pointer shrink-0">
            <span class="material-symbols-outlined text-lg" aria-hidden="true">close</span>
          </button>
        </div>
        <form onsubmit="window.submitCustomOrderPersonalization(event)" class="p-4 overflow-y-auto space-y-3.5 flex-1">
          ${fields.map((field) => {
            const entry = draft[field.id] || {};
            const err = AppState.customOrderErrors[field.id] || '';
            const uploading = Boolean(AppState.customOrderUploading[field.id]);
            const fType = String(field.type || 'text').toLowerCase();
            return `
              <div class="space-y-1">
                <label for="co-input-${esc(field.id)}" class="block text-xs font-bold text-primary">
                  ${esc(field.label)} ${field.required ? '<span class="text-[#9e3322]">*</span>' : '<span class="text-on-surface-variant font-normal">(Optional)</span>'}
                </label>
                ${fType === 'photo' ? `
                  <div class="p-3 rounded-xl border ${err ? 'border-error bg-red-50/40' : 'border-[#e4e0d8] bg-[#faf8f5]'} space-y-2">
                    ${entry.previewUrl || entry.filePath ? `
                      <div class="flex items-center gap-2.5">
                        ${entry.previewUrl ? `<img src="${esc(entry.previewUrl)}" alt="Uploaded photo" class="w-12 h-12 rounded-lg object-cover border border-[#e4e0d8]">` : ''}
                        <span class="text-xs font-semibold text-[#266b4e]">✓ Photo uploaded privately</span>
                      </div>
                    ` : ''}
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#e4e0d8] hover:border-primary text-xs font-bold text-primary cursor-pointer">
                        <span class="material-symbols-outlined text-sm" aria-hidden="true">upload</span>
                        <span>${uploading ? 'Uploading...' : (entry.filePath ? 'Replace Photo' : 'Choose Photo')}</span>
                        <input id="co-input-${esc(field.id)}" type="file" accept="image/*" ${uploading ? 'disabled' : ''} onchange="window.handleCustomOrderPhotoInput(event, '${esc(prod.id)}', '${esc(field.id)}')" class="hidden">
                      </label>
                      ${err && entry.pendingDataUrl ? `
                        <button type="button" onclick="window.retryCustomOrderPhotoUpload('${esc(prod.id)}', '${esc(field.id)}')" class="px-3 py-2 rounded-xl bg-[#9e3322] text-white text-xs font-bold cursor-pointer">
                          Retry Upload
                        </button>
                      ` : ''}
                      ${!isSignedIn ? `
                        <button type="button" onclick="window.openCloudflareAuthModal(true)" class="px-3 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer">
                          Sign In to Upload
                        </button>
                      ` : ''}
                    </div>
                  </div>
                ` : fType === 'textarea' ? `
                  <textarea id="co-input-${esc(field.id)}" rows="3" oninput="window.setCustomOrderDraftValue('${esc(prod.id)}', '${esc(field.id)}', this.value)" placeholder="${esc(field.placeholder || '')}" class="w-full p-2.5 rounded-xl border ${err ? 'border-error' : 'border-[#e4e0d8]'} text-xs text-primary outline-none focus:border-primary">${esc(entry.value || '')}</textarea>
                ` : fType === 'select' ? `
                  <select id="co-input-${esc(field.id)}" onchange="window.setCustomOrderDraftValue('${esc(prod.id)}', '${esc(field.id)}', this.value)" class="w-full h-10 px-3 rounded-xl border ${err ? 'border-error' : 'border-[#e4e0d8]'} bg-white text-xs text-primary outline-none focus:border-primary">
                    <option value="">Select ${esc(field.label)}...</option>
                    ${(field.options || []).map((opt) => `<option value="${esc(opt)}" ${entry.value === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
                  </select>
                ` : fType === 'date' ? `
                  <input id="co-input-${esc(field.id)}" type="date" value="${esc(entry.value || '')}" onchange="window.setCustomOrderDraftValue('${esc(prod.id)}', '${esc(field.id)}', this.value)" class="w-full h-10 px-3 rounded-xl border ${err ? 'border-error' : 'border-[#e4e0d8]'} bg-white text-xs text-primary outline-none focus:border-primary">
                ` : `
                  <input id="co-input-${esc(field.id)}" type="text" value="${esc(entry.value || '')}" oninput="window.setCustomOrderDraftValue('${esc(prod.id)}', '${esc(field.id)}', this.value)" placeholder="${esc(field.placeholder || 'Enter ' + field.label)}" class="w-full h-10 px-3 rounded-xl border ${err ? 'border-error' : 'border-[#e4e0d8]'} bg-white text-xs text-primary outline-none focus:border-primary">
                `}
                ${err ? `<p id="co-err-${esc(field.id)}" class="text-[11px] font-semibold text-error">${esc(err)}</p>` : `<p id="co-err-${esc(field.id)}" class="hidden text-[11px] font-semibold text-error"></p>`}
              </div>
            `;
          }).join('')}
          <div class="pt-2 flex items-center gap-2">
            <button type="button" onclick="window.closeCustomOrderModal()" class="px-4 h-11 rounded-xl border border-[#e4e0d8] bg-white text-xs font-bold text-primary cursor-pointer">
              Back
            </button>
            <button type="submit" ${anyUploading ? 'disabled' : ''} class="flex-1 h-11 rounded-xl bg-[#9e3322] hover:bg-[#852a1b] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50">
              ${anyUploading ? 'Uploading Photo...' : 'Continue to checkout'}
            </button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(wrapper);
  }

  window.viewPrivateCustomOrderPhoto = async function (filePath, label = 'Custom Order Photo') {
    try {
      const url = await Store.resolveCustomOrderFileUrl(filePath);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      window.showToast('Unable to Open Photo', (err && err.message) ? String(err.message) : 'Please sign in to view this private photo.');
    }
  };

  window.addStudioBundle = function (btnEl) {
    Store.addToCart({ productId: 'vk-cat-res-301', variantLabel: '1.2kg Kit (Bundle)', price: 1149, regularPrice: 1299, qty: 1 });
    Store.addToCart({ productId: 'vk-cat-mld-agat', variantLabel: 'Agate Geode Coaster Mold (Bundle)', price: 399, regularPrice: 449, qty: 1 });
    Store.addToCart({ productId: 'vk-cat-pig-foil', variantLabel: 'Artisanal Foil Flakes (Bundle)', price: 750, regularPrice: 899, qty: 1 });
    updateGlobalBadges();
    showBagButtonFeedback(btnEl, true);
  };

  window.verifyPdpPincode = function () {
    const val = document.getElementById('pdp-pincode-input')?.value;
    const res = Store.verifyPincode(val);
    updateGlobalBadges();
    const box = document.getElementById('pdp-pincode-result');
    if (box) {
      if (!res.valid) {
        box.innerHTML = `<span class="material-symbols-outlined text-error text-base shrink-0 mt-0.5" aria-hidden="true">error</span><span class="text-error font-semibold">${esc(res.message)}</span>`;
      } else {
        box.innerHTML = `<span class="material-symbols-outlined text-[#266b4e] text-base shrink-0 mt-0.5" aria-hidden="true">verified_user</span><span><strong>PIN ${esc(res.pin)} (${esc(res.city)})</strong> — Serviceable via ${esc(res.courier)}. Delivery charge &amp; dispatch confirmed at checkout.</span>`;
      }
    }
  };

  const REVIEW_RATING_LABELS = ['Select your rating', 'Poor', 'Fair', 'Good', 'Very good', 'Loved it!'];
  const REVIEW_STANDOUT_TAGS = ['Product quality', 'Packaging', 'Design', 'Value for money'];
  const reviewSheetState = {
    isOpen: false,
    productId: null,
    rating: 0,
    tags: [],
    text: '',
    photos: [],
    isSubmitting: false,
    previousFocusEl: null
  };

  function getReviewStarSvg(filled) {
    return filled
      ? `<svg width="34" height="34" style="width:34px;height:34px" viewBox="0 0 24 24" fill="#B18B45" stroke="#B18B45" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
      : `<svg width="34" height="34" style="width:34px;height:34px" viewBox="0 0 24 24" fill="none" stroke="#B9B9B9" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  }

  function renderReviewSheetStars() {
    const container = document.getElementById('vk-review-stars');
    const feedback = document.getElementById('vk-review-rating-feedback');
    if (container) {
      container.innerHTML = [1, 2, 3, 4, 5].map((star) => {
        const isSelected = star <= reviewSheetState.rating;
        return `
          <button type="button" role="radio" aria-checked="${reviewSheetState.rating === star ? 'true' : 'false'}" aria-label="${star} star${star > 1 ? 's' : ''} — ${REVIEW_RATING_LABELS[star]}" data-star="${star}" onclick="window.setReviewSheetRating(${star})" onkeydown="window.handleReviewStarKeyDown(event, ${star})" class="w-[34px] h-[34px] p-0 border-0 bg-transparent inline-flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#081D32] rounded-md transition-transform active:scale-95">
            ${getReviewStarSvg(isSelected)}
          </button>
        `;
      }).join('');
    }
    if (feedback) {
      feedback.textContent = REVIEW_RATING_LABELS[reviewSheetState.rating] || REVIEW_RATING_LABELS[0];
      feedback.className = reviewSheetState.rating > 0
        ? 'text-center text-xs font-semibold text-[#081D32]'
        : 'text-center text-xs font-medium text-[#6B7280]';
    }
  }

  function renderReviewSheetTags() {
    const container = document.getElementById('vk-review-tags');
    if (!container) return;
    container.innerHTML = REVIEW_STANDOUT_TAGS.map((tag) => {
      const selected = reviewSheetState.tags.includes(tag);
      return `
        <button type="button" aria-pressed="${selected ? 'true' : 'false'}" onclick="window.toggleReviewSheetTag('${tag}')" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${selected ? 'bg-[#F5EFE2] border-[#AB8B4F] text-[#081D32]' : 'bg-[#FFFFFF] border-[#DDDDDD] text-[#081D32] hover:border-[#AB8B4F]/60'}">
          ${selected ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#AB8B4F" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>` : ''}
          <span>${tag}</span>
        </button>
      `;
    }).join('');
  }

  function renderReviewSheetPhotos() {
    const preview = document.getElementById('vk-review-photos-preview');
    if (!preview) return;
    if (!reviewSheetState.photos.length) {
      preview.innerHTML = '';
      preview.classList.add('hidden');
      return;
    }
    preview.classList.remove('hidden');
    preview.innerHTML = reviewSheetState.photos.map((src, idx) => `
      <div class="relative w-14 h-14 rounded-lg overflow-hidden border border-[#DDDDDD] shrink-0">
        <img src="${esc(src)}" alt="Selected review photo ${idx + 1}" class="w-full h-full object-cover">
        <button type="button" onclick="window.removeReviewSheetPhoto(${idx})" aria-label="Remove photo ${idx + 1}" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-[#081D32]/85 text-white text-[11px] leading-none flex items-center justify-center cursor-pointer">×</button>
      </div>
    `).join('');
  }

  function ensureReviewSheetMounted() {
    if (document.getElementById('vk-review-sheet-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'vk-review-sheet-overlay';
    overlay.className = 'hidden fixed inset-0 z-[90] vk-review-sheet-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'vk-review-sheet-title');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && !reviewSheetState.isSubmitting) {
        window.closeReviewSheet();
      }
    });

    overlay.innerHTML = `
      <div id="vk-review-sheet-panel" class="vk-review-sheet-panel w-full sm:max-w-[440px] rounded-t-2xl sm:rounded-2xl p-4 pb-[calc(16px+env(safe-area-inset-bottom))] shadow-2xl max-h-[90dvh] overflow-y-auto flex flex-col gap-4">
        <div class="w-[36px] h-[4px] rounded-full bg-[#D2D2D2] mx-auto shrink-0" aria-hidden="true"></div>

        <div class="flex items-center justify-between gap-2">
          <h2 id="vk-review-sheet-title" class="text-[17px] font-bold text-[#081D32] leading-tight">Write a review</h2>
          <button id="vk-review-sheet-close" type="button" onclick="window.closeReviewSheet()" aria-label="Close review sheet" class="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-[#081D32] hover:bg-[#F5EFE2]/60 text-xl leading-none cursor-pointer transition-colors">×</button>
        </div>

        <div class="flex flex-col items-center gap-3">
          <p class="text-sm font-medium text-[#081D32] text-center">How was your experience?</p>
          <div id="vk-review-stars" role="radiogroup" aria-label="Rating" class="flex items-center justify-center gap-[16px]"></div>
          <p id="vk-review-rating-feedback" class="text-center text-xs font-medium text-[#6B7280]" aria-live="polite">Select your rating</p>
        </div>

        <div class="flex flex-col gap-2">
          <p class="text-xs font-semibold text-[#081D32]">What stood out?</p>
          <div id="vk-review-tags" class="flex flex-wrap gap-2"></div>
        </div>

        <div class="flex flex-col gap-1">
          <label for="vk-review-textarea" class="sr-only">Share your experience</label>
          <textarea id="vk-review-textarea" rows="3" placeholder="Share your experience..." oninput="window.updateReviewSheetText(this.value)" class="w-full p-3 rounded-xl bg-white border border-[#DDDDDD] focus:border-[#081D32] focus:outline-none text-sm text-[#081D32] placeholder:text-[#9CA3AF] resize-y"></textarea>
        </div>

        <div class="flex flex-col gap-2">
          <label for="vk-review-photo-input" class="w-full py-4 px-3 rounded-xl border border-dashed border-[#DDDDDD] hover:border-[#AB8B4F] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors text-center">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6B7280" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
            <span class="text-xs font-semibold text-[#081D32]">Add photos</span>
            <span class="text-[11px] text-[#6B7280]">Optional</span>
          </label>
          <input id="vk-review-photo-input" type="file" accept="image/*" multiple class="sr-only" onchange="window.handleReviewSheetPhotos(this.files); this.value='';">
          <div id="vk-review-photos-preview" class="hidden flex items-center gap-2 overflow-x-auto no-scrollbar pt-1"></div>
        </div>

        <div id="vk-review-sheet-error" role="alert" class="hidden p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"></div>
        <div id="vk-review-sheet-success" role="status" class="hidden p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"></div>

        <button id="vk-review-submit-btn" type="button" onclick="window.submitReviewSheet()" class="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#081D32] hover:bg-[#0c2947] text-white text-sm font-semibold cursor-pointer transition-all active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed">
          Submit review
        </button>
      </div>
    `;

    document.body.appendChild(overlay);
  }

  function handleReviewSheetEsc(e) {
    if (e.key === 'Escape' && reviewSheetState.isOpen && !reviewSheetState.isSubmitting) {
      e.preventDefault();
      window.closeReviewSheet();
    }
  }

  window.openReviewSheet = async function (productId) {
    const isAuth = Store && (Store.getAuthSession() || (Store.getPatronProfile() && Store.getPatronProfile().email));
    if (!isAuth) {
      if (typeof window.openCloudflareAuthModal === 'function') {
        window.openCloudflareAuthModal(false);
      }
      if (typeof window.showToast === 'function') {
        window.showToast('Verified Customers Only', 'Please sign in with your purchase account to leave a review.');
      }
      return;
    }

    const isVerifiedBuyer = (Store && typeof Store.checkVerifiedPurchase === 'function')
      ? await Store.checkVerifiedPurchase(productId)
      : (Store && typeof Store.hasUserPurchasedProduct === 'function' ? Store.hasUserPurchasedProduct(productId) : false);

    if (!isVerifiedBuyer) {
      const noticeEl = document.getElementById('pdp-verified-buyer-notice');
      if (noticeEl) {
        noticeEl.textContent = 'Only verified customers who purchased this product can post feedback or leave a review.';
        noticeEl.classList.remove('hidden');
      }
      if (typeof window.showToast === 'function') {
        window.showToast('Verified Buyers Only', 'Only customers who purchased this item can leave a review.');
      }
      return;
    }

    if (typeof window.__vkLoadReviewSheet === 'function' && typeof window.__vkOpenReactReviewSheet !== 'function') {
      try {
        await window.__vkLoadReviewSheet();
        await new Promise(r => setTimeout(r, 0));
      } catch (_e) {}
    }

    if (typeof window.__vkOpenReactReviewSheet === 'function') {
      const prod = Store && typeof Store.getProductById === 'function' ? Store.getProductById(productId) : null;
      window.__vkOpenReactReviewSheet(productId, prod?.name || '');
      return;
    }

    ensureReviewSheetMounted();
    reviewSheetState.previousFocusEl = document.activeElement;
    if (reviewSheetState.productId !== productId) {
      reviewSheetState.productId = productId;
      reviewSheetState.rating = 0;
      reviewSheetState.tags = [];
      reviewSheetState.text = '';
      reviewSheetState.photos = [];
    }
    reviewSheetState.isSubmitting = false;
    reviewSheetState.isOpen = true;

    const textarea = document.getElementById('vk-review-textarea');
    if (textarea) textarea.value = reviewSheetState.text;
    const errEl = document.getElementById('vk-review-sheet-error');
    if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
    const okEl = document.getElementById('vk-review-sheet-success');
    if (okEl) { okEl.textContent = ''; okEl.classList.add('hidden'); }
    const submitBtn = document.getElementById('vk-review-submit-btn');
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit review'; }

    renderReviewSheetStars();
    renderReviewSheetTags();
    renderReviewSheetPhotos();

    document.body.classList.add('vk-review-sheet-open');
    syncBodyModalLock();
    const overlay = document.getElementById('vk-review-sheet-overlay');
    const panel = document.getElementById('vk-review-sheet-panel');
    if (overlay) overlay.classList.remove('hidden');
    requestAnimationFrame(() => {
      if (panel) panel.classList.add('is-open');
    });
    document.addEventListener('keydown', handleReviewSheetEsc);

    setTimeout(() => {
      const closeBtn = document.getElementById('vk-review-sheet-close');
      if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();
    }, 50);
  };

  window.closeReviewSheet = function () {
    const overlay = document.getElementById('vk-review-sheet-overlay');
    const panel = document.getElementById('vk-review-sheet-panel');
    reviewSheetState.isOpen = false;
    document.removeEventListener('keydown', handleReviewSheetEsc);

    const finalizeClose = () => {
      if (overlay) overlay.classList.add('hidden');
      document.body.classList.remove('vk-review-sheet-open');
      syncBodyModalLock();
      if (reviewSheetState.previousFocusEl && typeof reviewSheetState.previousFocusEl.focus === 'function') {
        try { reviewSheetState.previousFocusEl.focus(); } catch (_e) {}
      }
      reviewSheetState.previousFocusEl = null;
    };

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (panel && !prefersReduced) {
      panel.classList.remove('is-open');
      setTimeout(finalizeClose, 260);
    } else {
      if (panel) panel.classList.remove('is-open');
      finalizeClose();
    }
  };

  window.setReviewSheetRating = function (star) {
    reviewSheetState.rating = Math.max(1, Math.min(5, Number(star) || 0));
    const errEl = document.getElementById('vk-review-sheet-error');
    if (errEl) errEl.classList.add('hidden');
    renderReviewSheetStars();
  };

  window.handleReviewStarKeyDown = function (event, currentStar) {
    let next = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(5, currentStar + 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(1, currentStar - 1);
    else if (['1', '2', '3', '4', '5'].includes(event.key)) next = parseInt(event.key, 10);
    if (next !== null) {
      event.preventDefault();
      window.setReviewSheetRating(next);
      const nextBtn = document.querySelector(`#vk-review-stars button[data-star="${next}"]`);
      if (nextBtn && typeof nextBtn.focus === 'function') nextBtn.focus();
    }
  };

  window.toggleReviewSheetTag = function (tag) {
    const idx = reviewSheetState.tags.indexOf(tag);
    if (idx >= 0) reviewSheetState.tags.splice(idx, 1);
    else reviewSheetState.tags.push(tag);
    renderReviewSheetTags();
  };

  window.updateReviewSheetText = function (val) {
    reviewSheetState.text = val;
    const errEl = document.getElementById('vk-review-sheet-error');
    if (errEl && val.trim().length >= 3) errEl.classList.add('hidden');
  };

  window.handleReviewSheetPhotos = async function (fileList) {
    if (!fileList || !fileList.length) return;
    const files = Array.from(fileList).slice(0, Math.max(0, 4 - reviewSheetState.photos.length));
    for (const file of files) {
      if (!file.type || !file.type.startsWith('image/')) continue;
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('Read failed'));
          reader.readAsDataURL(file);
        });
        if (typeof dataUrl === 'string' && reviewSheetState.photos.length < 4) {
          reviewSheetState.photos.push(dataUrl);
        }
      } catch (_e) {}
    }
    renderReviewSheetPhotos();
  };

  window.removeReviewSheetPhoto = function (idx) {
    reviewSheetState.photos.splice(idx, 1);
    renderReviewSheetPhotos();
  };

  window.submitReviewSheet = async function () {
    if (reviewSheetState.isSubmitting) return;
    const errEl = document.getElementById('vk-review-sheet-error');
    const okEl = document.getElementById('vk-review-sheet-success');
    const submitBtn = document.getElementById('vk-review-submit-btn');

    if (errEl) { errEl.textContent = ''; errEl.classList.add('hidden'); }
    if (okEl) { okEl.textContent = ''; okEl.classList.add('hidden'); }

    const rating = reviewSheetState.rating;
    const text = (document.getElementById('vk-review-textarea')?.value || reviewSheetState.text || '').trim();
    reviewSheetState.text = text;

    if (!rating || rating < 1 || rating > 5) {
      if (errEl) {
        errEl.textContent = 'Please select your rating.';
        errEl.classList.remove('hidden');
      }
      return;
    }
    if (text.length < 3) {
      if (errEl) {
        errEl.textContent = 'Please share your experience before submitting.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    reviewSheetState.isSubmitting = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
    }

    try {
      const entry = (Store && typeof Store.submitProductReview === 'function')
        ? await Store.submitProductReview(reviewSheetState.productId, {
            rating,
            tags: [...reviewSheetState.tags],
            text,
            photos: [...reviewSheetState.photos]
          })
        : {
            id: 'rev_' + Date.now(),
            author: 'Customer',
            rating,
            tags: [...reviewSheetState.tags],
            text,
            photos: [...reviewSheetState.photos],
            date: 'Just now',
            verified: false
          };

      const pid = reviewSheetState.productId;
      if (!AppState.reviews[pid]) AppState.reviews[pid] = [];
      AppState.reviews[pid].unshift(entry);
      saveStoredReviews(AppState.reviews);

      // Reset draft state only after confirmed submission
      reviewSheetState.rating = 0;
      reviewSheetState.tags = [];
      reviewSheetState.text = '';
      reviewSheetState.photos = [];

      if (okEl) {
        okEl.textContent = entry.verified
          ? 'Thank you! Published as a Verified Purchase.'
          : 'Thank you! Your review has been published.';
        okEl.classList.remove('hidden');
      }

      setTimeout(() => {
        reviewSheetState.isSubmitting = false;
        window.closeReviewSheet();
        renderActiveView({ preserveScroll: true });
      }, 650);
    } catch (err) {
      reviewSheetState.isSubmitting = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit review';
      }
      if (errEl) {
        errEl.textContent = (err && err.message) || 'Could not submit your review. Your text has been preserved.';
        errEl.classList.remove('hidden');
      }
    }
  };

  window.addEventListener('vk-review-submitted', (ev) => {
    const detail = ev && ev.detail ? ev.detail : null;
    if (!detail || !detail.productId || !detail.review) return;
    const pid = detail.productId;
    if (!AppState.reviews[pid]) AppState.reviews[pid] = [];
    const existingIds = new Set(AppState.reviews[pid].map((r) => String(r?.id || '')));
    if (!existingIds.has(String(detail.review.id || ''))) {
      AppState.reviews[pid].unshift(detail.review);
      saveStoredReviews(AppState.reviews);
    }
    if (AppState.currentRoute === 'product' && AppState.currentProductId === pid) {
      renderActiveView({ preserveScroll: true, resetScroll: false });
    }
  });

  window.shareCurrentProduct = function (productId, btnEl) {
    const shareUrl = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    const targetBtn = btnEl || (typeof document !== 'undefined' ? document.activeElement : null);
    if (targetBtn && targetBtn.tagName === 'BUTTON') {
      clearTimeout(targetBtn._vkCopyTimer);
      if (!targetBtn._vkOrigHtml) targetBtn._vkOrigHtml = targetBtn.innerHTML;
      targetBtn.innerHTML = '<span class="inline-flex items-center gap-1"><span aria-hidden="true">✓</span><span>Copied</span></span>';
      targetBtn._vkCopyTimer = setTimeout(() => {
        if (targetBtn.isConnected && targetBtn._vkOrigHtml) {
          targetBtn.innerHTML = targetBtn._vkOrigHtml;
          targetBtn._vkOrigHtml = null;
        }
      }, 1500);
    }
  };

  // Social Feed Handlers
  window.setSocialTagFilter = function (tag) {
    AppState.socialTagFilter = tag;
    renderActiveView();
  };

  window.handleSocialLike = function (postId) {
    const updated = Store.toggleLikePost(postId);
    renderActiveView();
    if (updated && updated.liked) {
      window.showToast('Liked @resin.art.memories Reel ❤️', `${updated.likes.toLocaleString('en-IN')} likes`);
    }
  };

  window.handleSocialSave = function (postId) {
    const updated = Store.toggleSavePost(postId);
    renderActiveView();
    window.showToast(updated && updated.saved ? 'Post Saved to Bookmarks' : 'Removed from Bookmarks');
  };

  window.handleSocialComment = function (postId, formEl) {
    const input = formEl.querySelector('input[name="commentText"]');
    if (!input || !input.value.trim()) return;
    const rawText = input.value.trim();
    if (typeof window !== 'undefined' && window.ContentModeration) {
      const check = window.ContentModeration.moderateContent(rawText, { vertical: 'comment' });
      if (!check.isSafe) {
        window.showToast('Notice', check.reason || 'Please remove inappropriate language or links.');
        return;
      }
      Store.addComment(postId, '@patron.collector', check.cleanText);
    } else {
      Store.addComment(postId, '@patron.collector', rawText.slice(0, 250));
    }
    input.value = '';
    renderActiveView();
    window.showToast('Comment Posted!', 'Shared on @resin.art.memories community wall');
  };

  // =========================================================================
  // CUSTOM GUIDED SHOPPING FLOW HANDLERS (Step 1 to Step 6)
  // Fine-Grained In-Place Custom Keepsake View Updater
  // Prevents full DOM destruction, stops route-view-enter jumps, and eliminates scroll-up effects!
  // =========================================================================
  function updateCustomBuilderView() {
    const cardContainer = document.getElementById('custom-step-card-container');
    if (!cardContainer || AppState.currentRoute !== 'custom-studio') {
      renderActiveView();
      return;
    }

    const b = AppState.customBuilder;
    if (!b.step) b.step = 1;
    if (!b.productType) b.productType = 'block';
    if (!b.shapePrice) b.shapePrice = 4499;

    const ledCost = b.ledBase ? 499 : 0;
    const secondaryCost = Number(b.secondaryAddon) || 0;
    const sourceCost = Number(b.sourceAddon) || 0;
    const accentCost = Number(b.metallicAddon) || 0;
    const totalCustomPrice = (b.shapePrice || 4499) + sourceCost + accentCost + secondaryCost + ledCost;

    const stepTitles = {
      1: 'Product Type',
      2: 'Item to Preserve',
      3: 'Show Us Your Item',
      4: 'Choose Size',
      5: 'Make It Yours',
      6: 'Review Keepsake'
    };

    // 1. In-place update of step indicator & title
    const counterEl = document.getElementById('custom-step-counter');
    if (counterEl) counterEl.textContent = `Step ${b.step} of 6`;

    const titleEl = document.getElementById('custom-step-title');
    if (titleEl) titleEl.textContent = stepTitles[b.step] || '';

    // 2. In-place update of progress bar width
    const progressEl = document.getElementById('custom-step-progress-bar');
    if (progressEl) progressEl.style.width = `${(b.step / 6) * 100}%`;

    // 3. In-place update of active step card content (ZERO scroll jump, ZERO whole-page re-render)
    cardContainer.innerHTML = renderGuidedStepContent(b);

    // 4. In-place update of sticky action bar (Back, Next, Running Total)
    const actionsBar = document.getElementById('custom-sticky-actions-bar');
    if (actionsBar) {
      actionsBar.innerHTML = renderCustomStickyActionBar(b, totalCustomPrice);
    }
  }
  window.updateCustomBuilderView = updateCustomBuilderView;

  window.selectCustomProductType = function (id, name, shape, price, dims) {
    const b = AppState.customBuilder;
    b.productType = id;
    b.productName = name;
    b.shape = shape;
    b.shapePrice = Number(price);
    b.sizeDimensions = dims;
    b.stepError = '';
    updateCustomBuilderView();
  };

  window.selectCustomItemToPreserve = function (label) {
    const b = AppState.customBuilder;
    b.itemToPreserve = label;
    b.occasion = label;
    if (label === 'Atelier Fresh Flowers') {
      b.flowerSource = 'Pre-Sourced Ecuadorian Roses & Orchids';
      b.sourceAddon = 650;
    } else {
      b.flowerSource = 'Fresh Wedding Varmala (Free Doorstep Pickup)';
      b.sourceAddon = 0;
    }
    b.stepError = '';
    updateCustomBuilderView();
  };

  window.selectCustomSize = function (shapeLabel, dims, price) {
    const b = AppState.customBuilder;
    b.shape = shapeLabel;
    b.sizeDimensions = dims;
    b.shapePrice = Number(price);
    b.stepError = '';
    updateCustomBuilderView();
  };

  window.selectCustomAccent = function (label, price) {
    const b = AppState.customBuilder;
    b.metallic = label;
    b.metallicAddon = Number(price);
    updateCustomBuilderView();
  };

  window.selectCustomSecondaryAddon = function (label, price) {
    const b = AppState.customBuilder;
    b.secondaryKeepsake = label;
    b.secondaryAddon = Number(price);
    updateCustomBuilderView();
  };

  window.toggleCustomLed = function (checked) {
    AppState.customBuilder.ledBase = checked;
    updateCustomBuilderView();
  };

  window.toggleCustomEngraving = function (checked) {
    AppState.customBuilder.hasEngraving = checked;
    updateCustomBuilderView();
  };

  window.updateCustomEngravingText = function (val) {
    AppState.customBuilder.engraving = val;
  };

  window.updateCustomWeddingDate = function (val) {
    AppState.customBuilder.weddingDate = val;
    AppState.customBuilder.eventDate = val;
  };

  window.updateCustomPickupSlot = function (val) {
    AppState.customBuilder.pickupSlot = val;
    updateCustomBuilderView();
  };

  window.updateCustomFontStyle = function (font) {
    AppState.customBuilder.fontStyle = font;
    updateCustomBuilderView();
  };

  // Direct Supabase Storage Photo Upload (Item & Reference Photos)
  window.handleCustomKeepsakePhotoUpload = async function (event, photoType) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      window.showToast('Invalid File Format', 'Please upload a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      window.showToast('File Too Large', 'Maximum image size is 20MB.');
      return;
    }

    const b = AppState.customBuilder;
    if (photoType === 'item') {
      b.uploadingItemPhoto = true;
    } else {
      b.uploadingRefPhoto = true;
    }
    b.uploadError = '';
    b.stepError = '';
    renderActiveView();

    try {
      let finalUrl = '';
      const client = (window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function')
        ? window.VistaraSupabase.getClient()
        : (typeof window.supabase !== 'undefined' && typeof window.supabase.storage !== 'undefined' ? window.supabase : null);

      if (client && client.storage) {
        try {
          const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
          const cleanName = `${photoType}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
          const filePath = `keepsakes/${cleanName}`;
          const { error: uploadErr } = await client.storage
            .from('custom-keepsakes')
            .upload(filePath, file, { cacheControl: '3600', upsert: true });

          if (!uploadErr) {
            const { data: pubData } = client.storage.from('custom-keepsakes').getPublicUrl(filePath);
            if (pubData && pubData.publicUrl) {
              finalUrl = pubData.publicUrl;
            }
          } else {
            console.warn('[Supabase Storage] Upload returned note, using DataURL fallback:', uploadErr);
          }
        } catch (_storageErr) {
          console.warn('[Supabase Storage] Network unavailable, falling back:', _storageErr);
        }
      }

      // Offline/local fallback to DataURL so customer is never blocked
      if (!finalUrl) {
        finalUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve(e.target.result);
          reader.onerror = () => reject(new Error('Failed to read photo'));
          reader.readAsDataURL(file);
        });
      }

      if (photoType === 'item') {
        b.itemPhotoUrl = finalUrl;
        b.itemPhotoName = file.name;
        b.itemPhotoSizeKb = Math.round(file.size / 1024);
        b.photoUrl = finalUrl;
        b.photoName = file.name;
        b.photoSizeKb = b.itemPhotoSizeKb;
        b.uploadingItemPhoto = false;
        window.showToast('Item Photo Uploaded!', `${file.name} saved for artisan review.`);
      } else {
        b.referencePhotoUrl = finalUrl;
        b.referencePhotoName = file.name;
        b.referencePhotoSizeKb = Math.round(file.size / 1024);
        b.uploadingRefPhoto = false;
        window.showToast('Design Reference Uploaded!', `${file.name} saved as style inspiration.`);
      }
    } catch (err) {
      console.error('[CustomKeepsake] Upload error:', err);
      if (photoType === 'item') {
        b.uploadingItemPhoto = false;
      } else {
        b.uploadingRefPhoto = false;
      }
      b.uploadError = 'We could not upload your photo. Please check your connection and try again.';
      window.showToast('Upload Issue', b.uploadError);
    }
    updateCustomBuilderView();
  };

  window.removeCustomKeepsakePhoto = function (photoType) {
    const b = AppState.customBuilder;
    if (photoType === 'item') {
      b.itemPhotoUrl = '';
      b.itemPhotoName = '';
      b.itemPhotoSizeKb = 0;
      b.photoUrl = '';
      b.photoName = '';
      b.photoSizeKb = 0;
    } else {
      b.referencePhotoUrl = '';
      b.referencePhotoName = '';
      b.referencePhotoSizeKb = 0;
    }
    b.uploadError = '';
    updateCustomBuilderView();
  };

  // Step Navigation Engine (Smooth in-place step change with ZERO scroll-up jumps)
  window.customBuilderNextStep = function () {
    const b = AppState.customBuilder;
    b.stepError = '';

    // Step validation rules
    if (b.step === 2) {
      if (!b.itemToPreserve) {
        b.stepError = 'Please choose what you would like to preserve to continue.';
        updateCustomBuilderView();
        return;
      }
    } else if (b.step === 3) {
      // Require item photo only where needed (customer's own flowers/mementos)
      const needsPhoto = b.itemToPreserve !== 'Atelier Fresh Flowers';
      if (needsPhoto && !b.itemPhotoUrl) {
        b.stepError = 'Please add a photo of your item to continue.';
        updateCustomBuilderView();
        return;
      }
    } else if (b.step === 4) {
      if (!b.shape || !b.shapePrice) {
        b.stepError = 'Please choose a size to continue.';
        updateCustomBuilderView();
        return;
      }
    }

    if (b.step < 6) {
      b.step++;
      updateCustomBuilderView();
    }
  };

  window.customBuilderPrevStep = function () {
    const b = AppState.customBuilder;
    b.stepError = '';
    if (b.step > 1) {
      b.step--;
      updateCustomBuilderView();
    }
  };

  window.customBuilderGoToStep = function (targetStep) {
    const b = AppState.customBuilder;
    b.stepError = '';
    if (targetStep >= 1 && targetStep <= 6) {
      b.step = targetStep;
      updateCustomBuilderView();
    }
  };

  // Backward Compatibility Handlers for Tests & Presets
  window.applyCustomPreset = function (presetKey) {
    const b = AppState.customBuilder;
    if (presetKey === 'wedding') {
      b.productType = 'block';
      b.productName = 'Preservation Block';
      b.shape = '12" Royal Heirloom Block';
      b.shapePrice = 4499;
      b.sizeDimensions = '30 × 30 × 5 cm (50mm depth)';
      b.occasion = 'Wedding Varmala & Jaimala';
      b.itemToPreserve = 'Wedding Varmala & Jaimala';
      b.flowerSource = 'Fresh Wedding Varmala (Free Doorstep Pickup)';
      b.sourceAddon = 0;
      b.metallic = '24K Gold Leaf + Champagne Rim';
      b.metallicAddon = 350;
      b.secondaryKeepsake = 'None (Main Keepsake Only)';
      b.secondaryAddon = 0;
      b.fontStyle = 'Royal Italic Serif';
      b.ledBase = true;
    } else if (presetKey === 'minimal') {
      b.productType = 'petite';
      b.productName = 'Petite Keepsake Set';
      b.shape = '8" Romantic Cube';
      b.shapePrice = 2999;
      b.sizeDimensions = '20 × 20 × 5 cm';
      b.occasion = 'Wedding Varmala & Jaimala';
      b.itemToPreserve = 'Wedding Varmala & Jaimala';
      b.flowerSource = 'Fresh Wedding Varmala (Free Doorstep Pickup)';
      b.sourceAddon = 0;
      b.metallic = 'Pure Crystal Clear (Zero Flakes)';
      b.metallicAddon = 0;
      b.secondaryKeepsake = 'None (Main Keepsake Only)';
      b.secondaryAddon = 0;
      b.fontStyle = 'Royal Italic Serif';
      b.ledBase = false;
    } else if (presetKey === 'grand') {
      b.productType = 'arch';
      b.productName = 'Mughal Arch';
      b.shape = '14" Mughal Arch Block';
      b.shapePrice = 5299;
      b.sizeDimensions = '35 × 25 × 5 cm';
      b.occasion = 'Wedding Varmala & Jaimala';
      b.itemToPreserve = 'Wedding Varmala & Jaimala';
      b.flowerSource = 'Fresh Wedding Varmala (Free Doorstep Pickup)';
      b.sourceAddon = 0;
      b.metallic = 'Rose-Gold Foil + Crushed Quartz';
      b.metallicAddon = 450;
      b.secondaryKeepsake = 'Matching Resin Ring Platter';
      b.secondaryAddon = 899;
      b.fontStyle = 'Royal Italic Serif';
      b.ledBase = true;
    }
    renderActiveView();
    window.showToast('Package Applied!', 'Loaded configuration.');
  };

  window.updateCustomBuilder = function (field, label, priceVal) {
    const b = AppState.customBuilder;
    if (field === 'shape') {
      b.shape = label;
      b.shapePrice = Number(priceVal);
    } else if (field === 'flowerSource') {
      b.flowerSource = label;
      b.sourceAddon = Number(priceVal);
    } else if (field === 'metallic') {
      b.metallic = label;
      b.metallicAddon = Number(priceVal);
    } else if (field === 'secondaryKeepsake') {
      b.secondaryKeepsake = label;
      b.secondaryAddon = Number(priceVal);
    }
    updateCustomBuilderView();
  };

  window.updateCustomBuilderOccasion = function (occ) {
    AppState.customBuilder.occasion = occ;
    AppState.customBuilder.itemToPreserve = occ;
    updateCustomBuilderView();
  };

  window.updateCustomBuilderFont = function (fontStyle) {
    AppState.customBuilder.fontStyle = fontStyle;
    updateCustomBuilderView();
  };

  window.handleCustomFlowerPhotoUpload = function (event) {
    window.handleCustomKeepsakePhotoUpload(event, 'item');
  };

  window.removeCustomFlowerPhoto = function () {
    window.removeCustomKeepsakePhoto('item');
  };

  window.updateCustomBuilderSchedule = function (field, val) {
    if (field === 'eventDate' || field === 'pickupSlot') {
      AppState.customBuilder[field] = val;
      updateCustomBuilderView();
    }
  };

  window.updateCustomBuilderText = function (val) {
    AppState.customBuilder.engraving = val;
  };

  window.updateCustomBuilderLed = function (checked) {
    AppState.customBuilder.ledBase = checked;
    updateCustomBuilderView();
  };

  // Final Add to Bag with Separate Line Item & Photo Integrity
  window.addCustomCommissionToCart = function () {
    const b = AppState.customBuilder;
    const basePrice = b.shapePrice || 4499;
    const accentCost = b.metallicAddon || 0;
    const secondaryCost = Number(b.secondaryAddon) || 0;
    const ledCost = b.ledBase ? 499 : 0;
    const sourceCost = b.sourceAddon || 0;
    const total = basePrice + accentCost + secondaryCost + ledCost + sourceCost;
    const addonSuffix = b.secondaryKeepsake && !b.secondaryKeepsake.startsWith('None') ? ` + ${b.secondaryKeepsake}` : '';

    const uniqueCustomId = 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);

    const customDetails = {
      customId: uniqueCustomId,
      productType: b.productType || 'block',
      productName: b.productName || 'Preservation Block',
      shape: b.shape,
      size: b.shape,
      sizeDimensions: b.sizeDimensions || '',
      shapePrice: basePrice,
      occasion: b.itemToPreserve || b.occasion || 'Wedding Varmala & Jaimala',
      itemToPreserve: b.itemToPreserve || b.occasion || 'Wedding Varmala & Jaimala',
      flowerSource: b.flowerSource,
      metallic: b.metallic || 'Pure Crystal Clear (Zero Flakes)',
      secondaryKeepsake: b.secondaryKeepsake || 'None (Main Keepsake Only)',
      hasEngraving: Boolean(b.hasEngraving),
      engraving: b.hasEngraving ? (b.engraving || '') : '',
      fontStyle: b.fontStyle || 'Royal Italic Serif',
      eventDate: b.weddingDate || b.eventDate || '2026-11-18',
      weddingDate: b.weddingDate || b.eventDate || '2026-11-18',
      pickupSlot: b.pickupSlot || 'Morning Slot (9:00 AM – 1:00 PM)',
      ledBase: Boolean(b.ledBase),
      photoUrl: b.itemPhotoUrl || b.photoUrl || '',
      photoName: b.itemPhotoName || b.photoName || '',
      photoSizeKb: b.itemPhotoSizeKb || b.photoSizeKb || 0,
      itemPhotoUrl: b.itemPhotoUrl || b.photoUrl || '',
      itemPhotoName: b.itemPhotoName || b.photoName || '',
      itemPhotoSizeKb: b.itemPhotoSizeKb || b.photoSizeKb || 0,
      referencePhotoUrl: b.referencePhotoUrl || '',
      referencePhotoName: b.referencePhotoName || '',
      referencePhotoSizeKb: b.referencePhotoSizeKb || 0,
      preservationStage: 'Floral Awaiting Pickup'
    };

    Store.addToCart({
      productId: 'vk-cat-res-301',
      sku: 'RAM-CUSTOM-KEEP',
      name: `Custom Preserved Keepsake (${b.shape})`,
      variantLabel: `${b.itemToPreserve || b.occasion} • ${b.metallic || 'Pure Clear'}${addonSuffix}${b.ledBase ? ' + Warm LED Stand' : ''}`,
      price: total,
      regularPrice: total + 1000,
      qty: 1,
      image: b.itemPhotoUrl || b.photoUrl || Store.IMAGES.floralCube,
      customNote: `${b.hasEngraving && b.engraving ? 'Calligraphy: "' + b.engraving + '" (' + (b.fontStyle || 'Royal Italic Serif') + ')' : ''} | Item: ${b.itemToPreserve || b.occasion} | Pickup: ${b.weddingDate || b.eventDate} (${b.pickupSlot}) | Inclusions: ${b.metallic}`,
      isCustomPreservation: true,
      customDetails
    });

    updateGlobalBadges();
    window.showToast('Custom Keepsake Added to Bag!', `${formatINR(total)} • Doorstep pickup slot reserved`);
    window.navigateTo('cart');
  };

  // Wishlist Handlers
  
  window.handleWishlistAddToCart = function (productId, btnEl) {
    const p = Store.getProductById(productId);
    if (!p || p.inStock === false || bagItemCount(productId) >= (p.stockQuantity || 10)) {
      showBagButtonFeedback(btnEl, false);
      return false;
    }

    const success = updateBagAndConfirm({
      productId: p.id,
      name: p.name,
      variantLabel: p.variants && p.variants[0] ? p.variants[0].label : 'Standard Edition',
      price: p.price,
      regularPrice: p.regularPrice,
      qty: 1,
      image: p.image,
      sku: p.sku
    });

    showBagButtonFeedback(btnEl, success);
    return success;
  };

  window.moveAllWishlistToCart = function (btnEl) {
    const ids = Store.getWishlist();
    if (!ids || ids.length === 0) {
      showBagButtonFeedback(btnEl, false);
      return;
    }
    ids.forEach(id => {
      const p = Store.getProductById(id);
      if (p && !p.isCustomOrderPiece) {
        Store.addToCart({
          productId: p.id,
          name: p.name,
          variantLabel: p.variants && p.variants[0] ? p.variants[0].label : 'Standard Edition',
          price: p.price,
          regularPrice: p.regularPrice,
          qty: 1,
          image: p.image,
          sku: p.sku
        });
      }
    });
    updateGlobalBadges();
    showBagButtonFeedback(btnEl, true);
  };

  // Cart & Checkout Handlers
  window.handleCartQty = function (cartItemId, delta) {
    if (!cartItemId) return;
    const targetId = String(cartItemId).trim();
    const cart = Store.getCart();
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
    Store.updateCartQty(targetId, delta, false);
    const newSummary = Store.getCartSummary();
    const updatedItem = newSummary.cart.find(i => i.cartItemId === targetId || i.productId === targetId || i.id === targetId);
    if (!updatedItem) return;

    const effectiveUnit = Store.getEffectiveUnitPrice(updatedItem);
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
    if (!summary) summary = Store.getCartSummary();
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
    const newSummary = Store.removeFromCart(targetId);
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
    if (Store && typeof Store.removeOutOfStockItems === 'function') {
      Store.removeOutOfStockItems();
      updateGlobalBadges();
      renderActiveView();
      window.showToast('Out-of-Stock Items Removed', 'Your shopping bag has been refreshed.', {
        type: 'info',
        icon: 'cleaning_services'
      });
    }
  };

  window.handleSaveForLater = function (cartItemId, productId) {
    if (!Store.isWishlisted(productId)) {
      Store.toggleWishlist(productId);
    }
    Store.removeFromCart(cartItemId);
    updateGlobalBadges();
    renderActiveView();
    const prod = Store.getProductById(productId);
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
    if (!summary) summary = Store.getCartSummary();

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
    const res = Store.applyCoupon(code);
    const summary = Store.getCartSummary();
    reconcileVoucherSectionDom(summary, res);
  };

  window.handleRemoveCoupon = function () {
    Store.applyCoupon('');
    const summary = Store.getCartSummary();
    reconcileVoucherSectionDom(summary, { removed: true });
  };

  window.quickSelectCoupon = function (code) {
    const res = Store.applyCoupon(code);
    const summary = Store.getCartSummary();
    reconcileVoucherSectionDom(summary, res);
  };

  window.toggleGstClaim = function (_checked) {
    // B2C storefront - GST claims removed
  };

  window.saveGstField = function () {
    // B2C storefront - GST claims removed
  };

  window.promptChangePincode = function () {
    const errEl = document.getElementById('modal-pincode-error');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    const modal = document.getElementById('global-pincode-modal');
    if (modal) modal.classList.remove('hidden');
    if (typeof window !== 'undefined' && window.visualViewport) {
      const formEl = document.getElementById('checkout-form');
      const syncViewportHeight = () => {
        if (!formEl || !modal || modal.classList.contains('hidden')) return;
        const h = Math.max(260, Math.round(window.visualViewport.height - 16));
        formEl.style.maxHeight = `${h}px`;
      };
      syncViewportHeight();
      if (!window.__vkCheckoutViewportBound) {
        window.__vkCheckoutViewportBound = true;
        window.visualViewport.addEventListener('resize', syncViewportHeight);
      }
    }
    syncBodyModalLock();
  };

  window.saveModalPincode = function () {
    const val = document.getElementById('modal-pincode-input')?.value;
    const res = Store.verifyPincode(val);
    const errEl = document.getElementById('modal-pincode-error');
    if (!res.valid) {
      if (errEl) {
        errEl.textContent = res.message;
        errEl.classList.remove('hidden');
      }
      return;
    }
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    document.getElementById('global-pincode-modal')?.classList.add('hidden');
    syncBodyModalLock();
    updateGlobalBadges();
    renderActiveView();
  };

  // Story Modal Viewer
  window.openStoryModal = function (idx) {
    const st = Store.DEFAULT_STORIES[idx];
    if (!st) return;
    AppState.activeStoryIdx = idx;
    const modal = document.getElementById('story-viewer-modal');
    const img = document.getElementById('story-modal-img');
    const title = document.getElementById('story-modal-title');
    const sub = document.getElementById('story-modal-sub');
    const cap = document.getElementById('story-modal-caption');
    const cta = document.getElementById('story-modal-cta');
    if (!modal) return;

    img.src = st.image;
    title.textContent = st.title;
    sub.textContent = st.subtitle;
    cap.textContent = st.caption;
    cta.textContent = st.ctaText;
    cta.onclick = function () {
      window.closeStoryModal();
      window.navigateTo('product', st.productId);
    };

    modal.classList.remove('hidden');
    syncBodyModalLock();
  };

  window.closeStoryModal = function () {
    document.getElementById('story-viewer-modal')?.classList.add('hidden');
    syncBodyModalLock();
  };

  // Lightbox Modal
  window.openLightbox = function (imgSrc, caption) {
    const modal = document.getElementById('lightbox-modal');
    const img = document.getElementById('lightbox-img');
    const cap = document.getElementById('lightbox-caption');
    if (!modal || !img) return;
    img.src = imgSrc;
    if (cap) cap.textContent = caption || '';
    modal.classList.remove('hidden');
    syncBodyModalLock();
  };

  // TDS / SDS / Wholesale Spec Modal
  window.openTdsModal = function (docType) {
    const modal = document.getElementById('tds-spec-modal');
    const title = document.getElementById('tds-modal-title');
    const body = document.getElementById('tds-modal-body');
    if (!modal || !title || !body) return;

    if (docType === 'sds') {
      title.textContent = 'ISO 11014 Material Safety Data Sheet (SDS)';
      body.innerHTML = `
        <p class="text-xs text-on-surface-variant"><strong>Formulation:</strong> Vistāra Krafts Zero-VOC Archival Epoxy System (HSN 39073010)</p>
        <ul class="list-disc pl-5 space-y-1 text-xs text-on-surface mt-2">
          <li><strong>VOC Content:</strong> 0.0 g/L (100% reactive solids, solvent-free).</li>
          <li><strong>Flash Point:</strong> &gt; 150°C (Non-flammable surface cargo certified).</li>
          <li><strong>PPE Recommendation:</strong> Nitrile gloves and splash eyewear in ventilated work area.</li>
          <li><strong>Food Contact Safety:</strong> Complies with FDA 21 CFR 175.300 once fully cured for 72 hours at 25°C.</li>
        </ul>
      `;
    } else if (docType === 'wholesale') {
      title.textContent = '2026 Wholesale & B2B Slab Pricing';
      body.innerHTML = `
        <p class="text-xs text-on-surface-variant">Official GST Input Tax Credit (18%) invoices provided on all volume tiers:</p>
        <div class="mt-2 border border-[#e4e0d8] rounded-lg overflow-hidden text-xs">
          <div class="flex justify-between p-2 bg-surface-container-low font-bold"><span>Volume Tier</span><span>Rate per kg (3:1 / 2:1)</span></div>
          <div class="flex justify-between p-2 border-t border-surface-container"><span>12 kg Commercial Barrel</span><span class="font-spec-numeral font-bold">₹833 / kg</span></div>
          <div class="flex justify-between p-2 border-t border-surface-container"><span>36 kg Master Bulk Pack</span><span class="font-spec-numeral font-bold">₹740 / kg</span></div>
          <div class="flex justify-between p-2 border-t border-surface-container"><span>200 kg Industrial Drum</span><span class="font-spec-numeral font-bold">₹645 / kg</span></div>
        </div>
      `;
    } else {
      title.textContent = 'Technical Data Sheet (TDS) — Batch #VK-26-C38';
      body.innerHTML = `
        <p class="text-xs text-on-surface-variant"><strong>Optical Transmission:</strong> 99.4% per ASTM D1003 • <strong>Shore D Hardness:</strong> 82D–85D</p>
        <ul class="list-disc pl-5 space-y-1 text-xs text-on-surface mt-2">
          <li><strong>Weighing Protocol:</strong> Always weigh Part A and Part B on a digital gram scale (3:1 by weight or 2:1 for Deep Pour).</li>
          <li><strong>Mixing Cadence:</strong> Stir slowly for 3–4 minutes scraping beaker walls and base corners twice.</li>
          <li><strong>Ambient Cure Window:</strong> Ideal curing temperature 22°C – 30°C with &lt; 65% relative humidity.</li>
        </ul>
      `;
    }
    modal.classList.remove('hidden');
    syncBodyModalLock();
  };

  window.closeTdsModal = function () {
    window.closeModalById('tds-spec-modal');
  };

  // Share Your Memory Upload Modal
  window.openShareMemoryModal = function () {
    document.getElementById('share-memory-modal')?.classList.remove('hidden');
    syncBodyModalLock();
  };

  window.submitShareMemoryForm = function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    clearFormInlineErrors('share-memory-form');
    const nameEl = document.getElementById('mem-author-name');
    const captionEl = document.getElementById('mem-caption');
    let authorName = (nameEl?.value || '').trim();
    let handle = (document.getElementById('mem-author-handle')?.value || '').trim();
    const tag = document.getElementById('mem-tag')?.value || 'ClientLove';
    let caption = (captionEl?.value || '').trim();
    const productId = document.getElementById('mem-product')?.value || 'vk-cat-res-301';

    if (!authorName) {
      setInlineFieldError(nameEl, 'Enter your name.');
      nameEl?.focus?.();
      return;
    }
    if (!caption) {
      setInlineFieldError(captionEl, 'Enter a short memory or caption.');
      captionEl?.focus?.();
      return;
    }

    if (typeof window !== 'undefined' && window.ContentModeration) {
      const captionCheck = window.ContentModeration.moderateContent(caption, { vertical: 'memory_caption' });
      if (!captionCheck.isSafe) {
        setInlineFieldError(captionEl, captionCheck.reason || 'Remove prohibited language or external links.');
        captionEl?.focus?.();
        return;
      }
      caption = captionCheck.cleanText;
      authorName = window.ContentModeration.sanitizeRecipientName(authorName);
    }

    Store.addCustomerPost({
      authorName,
      handle,
      tag,
      caption,
      productId,
      image: Store.IMAGES.resin301
    });
    document.getElementById('share-memory-modal')?.classList.add('hidden');
    syncBodyModalLock();
    window.navigateTo('social');
    window.showToast('Your Memory is Live!', 'Published to @resin.art.memories community feed');
  };

  // Customer Account, Order Lookup, Mockup Approval & GST Invoice Handlers
  window.toggleAccountProfileEdit = function () {
    AppState.editingAccountProfile = !AppState.editingAccountProfile;
    renderActiveView();
  };

  window.syncAutoGrowTextarea = function (el) {
    if (!el) return;
    const minH = 40;
    const maxH = 132;
    el.style.height = minH + 'px';
    const contentH = el.scrollHeight + 2;
    el.style.height = Math.min(maxH, Math.max(minH, contentH)) + 'px';
    el.style.overflowY = contentH > maxH ? 'auto' : 'hidden';
  };

  window.saveAccountProfile = function (ev) {
    if (ev) ev.preventDefault();
    clearFormInlineErrors('account-profile-form');
    const nameEl = document.getElementById('acc-prof-name');
    const phoneEl = document.getElementById('acc-prof-phone');
    const emailEl = document.getElementById('acc-prof-email');
    const addrEl = document.getElementById('acc-prof-address');
    const cityEl = document.getElementById('acc-prof-city');
    const pinEl = document.getElementById('acc-prof-pincode');
    const name = nameEl?.value.trim() || '';
    const phone = phoneEl?.value.trim() || '';
    const email = emailEl?.value.trim() || '';
    const defaultAddress = addrEl?.value.trim() || '';
    const city = cityEl?.value.trim() || '';
    const pincode = (pinEl?.value || '').replace(/\D/g, '').slice(0, 6);
    let hasErr = false;
    if (!name) {
      setInlineFieldError(nameEl, 'Enter your full name.');
      hasErr = true;
    }
    if (!phone) {
      setInlineFieldError(phoneEl, 'Enter your mobile number.');
      hasErr = true;
    }
    if (!email || !isValidEmailFormat(email)) {
      setInlineFieldError(emailEl, 'Enter a valid email address.');
      hasErr = true;
    }
    if (!defaultAddress) {
      setInlineFieldError(addrEl, 'Enter your street address.');
      hasErr = true;
    }
    if (!city) {
      setInlineFieldError(cityEl, 'Enter your city.');
      hasErr = true;
    }
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      setInlineFieldError(pinEl, 'Enter a valid 6-digit PIN code.');
      hasErr = true;
    }
    if (hasErr) return;
    Store.savePatronProfile({ name, phone, email, defaultAddress, address: defaultAddress, city, pincode });
    if (typeof Store.clearCheckoutDraft === 'function') {
      Store.clearCheckoutDraft();
    }
    AppState.editingAccountProfile = false;
    updateGlobalBadges();
    renderActiveView();
    window.showToast('Profile Saved!', `${name} • Delivery address updated`);
  };

  // Top-Bar Account & Saved Shipping Popup Drawer Controllers
  window.openAccountBarModal = function () {
    updateGlobalBadges();
    const modal = document.getElementById('account-bar-modal');
    if (modal) modal.classList.remove('hidden');
    if (typeof window !== 'undefined' && window.visualViewport) {
      const formEl = document.getElementById('checkout-form');
      const syncViewportHeight = () => {
        if (!formEl || !modal || modal.classList.contains('hidden')) return;
        const h = Math.max(260, Math.round(window.visualViewport.height - 16));
        formEl.style.maxHeight = `${h}px`;
      };
      syncViewportHeight();
      if (!window.__vkCheckoutViewportBound) {
        window.__vkCheckoutViewportBound = true;
        window.visualViewport.addEventListener('resize', syncViewportHeight);
      }
    }
    syncBodyModalLock();
  };

  window.saveBarAccountDetails = function (ev) {
    if (ev) ev.preventDefault();
    clearFormInlineErrors('bar-account-form');
    const nameEl = document.getElementById('bar-prof-name');
    const phoneEl = document.getElementById('bar-prof-phone');
    const emailEl = document.getElementById('bar-prof-email');
    const addrEl = document.getElementById('bar-prof-address');
    const cityEl = document.getElementById('bar-prof-city');
    const pinEl = document.getElementById('bar-prof-pincode');
    const name = nameEl?.value.trim() || '';
    const phone = phoneEl?.value.trim() || '';
    const email = emailEl?.value.trim() || '';
    const defaultAddress = addrEl?.value.trim() || '';
    const city = cityEl?.value.trim() || '';
    const pincode = (pinEl?.value || '').replace(/\D/g, '').slice(0, 6);
    let hasErr = false;
    if (!name) {
      setInlineFieldError(nameEl, 'Enter your full name.');
      hasErr = true;
    }
    if (email && !isValidEmailFormat(email)) {
      setInlineFieldError(emailEl, 'Enter a valid email address.');
      hasErr = true;
    }
    if (!defaultAddress) {
      setInlineFieldError(addrEl, 'Enter your street address.');
      hasErr = true;
    }
    if (!city) {
      setInlineFieldError(cityEl, 'Enter your city.');
      hasErr = true;
    }
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      setInlineFieldError(pinEl, 'Enter a valid 6-digit PIN code.');
      hasErr = true;
    }
    if (hasErr) return;
    Store.savePatronProfile({ name, phone, email, defaultAddress, address: defaultAddress, city, pincode });
    if (typeof Store.clearCheckoutDraft === 'function') {
      Store.clearCheckoutDraft();
    }
    updateGlobalBadges();
    renderActiveView();
    window.showToast('Account & Shipping Updated!', `${name} • Saved to session`);
  };

  // Authentication Controllers (Step 1: 1-Click Google, Apple, or Email Sign-In / Create Account)
  let gisInitialized = false;
  let appleSdkInitialized = false;
  let lastGisCredential = '';
  let activeOAuthChooserProvider = 'google';

  function isPlaceholderClientId(clientId) {
    const val = String(clientId || '').trim();
    if (!val) return true;
    const upper = val.toUpperCase();
    return (
      upper.startsWith('YOUR_') ||
      upper.startsWith('DEV_') ||
      upper.startsWith('CLIENT_') ||
      upper.startsWith('REPLACE_WITH_') ||
      upper.includes('REPLACE_WITH_REAL_CLIENT_ID')
    );
  }

  function getOAuthProviderConfig(provider) {
    const root = window.VistaraCloudflareConfig || {};
    if (provider === 'apple') {
      return (root.oauth && root.oauth.apple) || root.appleOAuth || null;
    }
    return (root.oauth && root.oauth.google) || root.googleOAuth || null;
  }

  function initGoogleIdentityServicesIfConfigured() {
    try {
      const cfg = getOAuthProviderConfig('google');
      if (!cfg || cfg.enabled === false || isPlaceholderClientId(cfg.clientId)) {
        return false;
      }
      if (!document.getElementById('vk-google-gis-script')) {
        const script = document.createElement('script');
        script.id = 'vk-google-gis-script';
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = () => setupGoogleGisClient(cfg.clientId);
        document.head.appendChild(script);
      } else if (window.google && window.google.accounts && window.google.accounts.id) {
        setupGoogleGisClient(cfg.clientId);
      }
      return true;
    } catch (_e) {
      return false;
    }
  }

  function setupGoogleGisClient(clientId) {
    if (gisInitialized || !(window.google && window.google.accounts && window.google.accounts.id)) return;
    gisInitialized = true;
    window.google.accounts.id.initialize({
      client_id: clientId,
      context: 'signin',
      ux_mode: 'popup',
      auto_select: false,
      itp_support: true,
      callback: (response) => {
        if (response && response.credential) {
          lastGisCredential = response.credential;
          try {
            const parts = response.credential.split('.');
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            if (payload && payload.email) {
              window.completeOAuthChooserAccount('google', payload.email, payload.name || '');
              return;
            }
          } catch (_e) { /* ignore */ }
        }
      }
    });
    const slot = document.getElementById('cf-google-gis-button-slot');
    if (slot) {
      slot.classList.remove('hidden');
      slot.classList.add('flex');
      window.google.accounts.id.renderButton(slot, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        width: 280
      });
    }
  }

  let isForgotAuthMode = false;

  window.toggleAuthPasswordVisibility = function () {
    const pwd = document.getElementById('cf-auth-password');
    const icon = document.getElementById('cf-auth-pwd-toggle-icon');
    if (!pwd) return;
    if (pwd.type === 'password') {
      pwd.type = 'text';
      if (icon) icon.textContent = 'visibility_off';
    } else {
      pwd.type = 'password';
      if (icon) icon.textContent = 'visibility';
    }
  };

  window.toggleAuthRememberMe = function () {
    const input = document.getElementById('cf-auth-remember');
    const box = document.getElementById('cf-auth-remember-box');
    const btn = document.getElementById('cf-auth-remember-btn');
    if (!input || !box) return;
    const isChecked = input.value === '1';
    if (isChecked) {
      input.value = '0';
      box.textContent = '';
      box.className = 'w-4 h-4 rounded border border-[#e4e0d8] bg-white flex items-center justify-center text-[10px]';
      if (btn) btn.setAttribute('aria-checked', 'false');
    } else {
      input.value = '1';
      box.textContent = '✓';
      box.className = 'w-4 h-4 rounded border border-primary bg-primary text-white flex items-center justify-center text-[10px] font-black leading-none';
      if (btn) btn.setAttribute('aria-checked', 'true');
    }
  };

  window.setAuthForgotMode = function (enable) {
    isForgotAuthMode = Boolean(enable);
    const regWrap = document.getElementById('cf-register-fields-wrap');
    const pwdWrap = document.getElementById('cf-auth-password-wrap');
    const rememberRow = document.getElementById('cf-auth-remember-row');
    const personaBox = document.getElementById('cf-auth-persona-box');
    const socialDivider = document.getElementById('cf-auth-social-divider');
    const socialRow = document.getElementById('cf-auth-social-row');
    const titleEl = document.getElementById('cloudflare-auth-modal-title');
    const subtitleEl = document.getElementById('cloudflare-auth-modal-subtitle');
    const submitBtn = document.getElementById('cf-auth-submit-btn');
    const footerText = document.getElementById('cf-auth-footer-text');
    const footerBtn = document.getElementById('cf-auth-footer-btn');
    const errEl = document.getElementById('cf-auth-error');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }

    if (isForgotAuthMode) {
      if (titleEl) titleEl.textContent = 'Forgot Password?';
      if (subtitleEl) subtitleEl.textContent = "Enter your email address and we'll send a password recovery link.";
      if (regWrap) regWrap.classList.add('hidden');
      if (pwdWrap) pwdWrap.classList.add('hidden');
      if (rememberRow) rememberRow.classList.add('hidden');
      if (personaBox) personaBox.classList.add('hidden');
      if (socialDivider) socialDivider.classList.add('hidden');
      if (socialRow) socialRow.classList.add('hidden');
      if (submitBtn) submitBtn.textContent = 'Send Reset Link';
      if (footerText) footerText.textContent = 'Remembered your password?';
      if (footerBtn) footerBtn.textContent = 'Sign In';
    } else {
      if (socialDivider) socialDivider.classList.remove('hidden');
      if (socialRow) socialRow.classList.remove('hidden');
      window.setEmailAuthTab('signin');
    }
  };

  window.handleAuthFooterSwitch = function () {
    if (isForgotAuthMode) {
      window.setAuthForgotMode(false);
    } else {
      const mode = document.getElementById('cf-auth-mode')?.value;
      window.setEmailAuthTab(mode === 'register' ? 'signin' : 'register');
    }
  };

  window.handleAuthModalBack = function () {
    if (isForgotAuthMode) {
      window.setAuthForgotMode(false);
    } else {
      const mode = document.getElementById('cf-auth-mode')?.value;
      if (mode === 'register') {
        window.setEmailAuthTab('signin');
      } else {
        window.closeModalById('cloudflare-auth-modal');
      }
    }
  };

  window.setEmailAuthTab = function (mode) {
    isForgotAuthMode = false;
    window.clearAuthError?.();
    const cleanMode = mode === 'register' ? 'register' : 'signin';
    const modeInput = document.getElementById('cf-auth-mode');
    if (modeInput) modeInput.value = cleanMode;

    const provInput = document.getElementById('cf-auth-provider');
    if (provInput) provInput.value = 'email';

    const tabSignin = document.getElementById('cf-tab-signin');
    const tabRegister = document.getElementById('cf-tab-register');
    const regWrap = document.getElementById('cf-register-fields-wrap');
    const nameInput = document.getElementById('cf-auth-name');
    const submitBtn = document.getElementById('cf-auth-submit-btn');
    const titleEl = document.getElementById('cloudflare-auth-modal-title');
    const subtitleEl = document.getElementById('cloudflare-auth-modal-subtitle');
    const pwdWrap = document.getElementById('cf-auth-password-wrap');
    const rememberRow = document.getElementById('cf-auth-remember-row');
    const personaBox = document.getElementById('cf-auth-persona-box');
    const socialDivider = document.getElementById('cf-auth-social-divider');
    const socialRow = document.getElementById('cf-auth-social-row');
    const footerText = document.getElementById('cf-auth-footer-text');
    const footerBtn = document.getElementById('cf-auth-footer-btn');

    if (tabSignin && tabRegister) {
      if (cleanMode === 'signin') {
        tabSignin.className = 'min-h-[44px] h-11 rounded-lg bg-primary text-white text-xs font-bold shadow-xs transition cursor-pointer';
        tabRegister.className = 'min-h-[44px] h-11 rounded-lg bg-transparent text-primary hover:bg-white/70 text-xs font-bold transition cursor-pointer';
      } else {
        tabRegister.className = 'min-h-[44px] h-11 rounded-lg bg-primary text-white text-xs font-bold shadow-xs transition cursor-pointer';
        tabSignin.className = 'min-h-[44px] h-11 rounded-lg bg-transparent text-primary hover:bg-white/70 text-xs font-bold transition cursor-pointer';
      }
    }

    if (pwdWrap) pwdWrap.classList.remove('hidden');
    if (personaBox) personaBox.classList.remove('hidden');
    if (socialDivider) socialDivider.classList.remove('hidden');
    if (socialRow) socialRow.classList.remove('hidden');

    if (regWrap) {
      if (cleanMode === 'register') {
        regWrap.classList.remove('hidden');
        regWrap.classList.add('grid');
      } else {
        regWrap.classList.add('hidden');
        regWrap.classList.remove('grid');
      }
    }
    if (nameInput) {
      nameInput.required = cleanMode === 'register';
    }

    if (cleanMode === 'signin') {
      if (titleEl) titleEl.textContent = AppState.pendingCheckoutAfterAuth ? 'Sign in to continue checkout' : 'Welcome Back!';
      if (subtitleEl) {
        subtitleEl.textContent = AppState.pendingCheckoutAfterAuth
          ? 'Your bag items and quantities are saved. Sign in to complete delivery & payment.'
          : 'Sign in to view your orders, saved items, and personalized picks.';
      }
      if (submitBtn) submitBtn.textContent = 'Sign In';
      if (rememberRow) rememberRow.classList.remove('hidden');
      if (footerText) footerText.textContent = "Don't have an account?";
      if (footerBtn) footerBtn.textContent = 'Sign Up';
    } else {
      if (titleEl) titleEl.textContent = 'Create Your Account';
      if (subtitleEl) subtitleEl.textContent = 'Join Vistāra Krafts to unlock tailored keepsake collections.';
      if (submitBtn) submitBtn.textContent = 'Create Account';
      if (rememberRow) rememberRow.classList.add('hidden');
      if (footerText) footerText.textContent = 'Already have an account?';
      if (footerBtn) footerBtn.textContent = 'Sign In';
    }
  };

  window.closeOAuthChooser = function () {
    const sheet = document.getElementById('cf-oauth-chooser-sheet');
    if (sheet) sheet.classList.add('hidden');
  };

  window.completeOAuthChooserAccount = function (provider, email, name) {
    const cleanProvider = 'google';
    const personaPreference = document.getElementById('cf-auth-selected-persona')?.value || 'all';
    const res = Store.loginPatron({
      provider: cleanProvider,
      email: String(email || '').trim(),
      name: String(name || '').trim(),
      personaPreference,
      credential: lastGisCredential
    });
    const errEl = document.getElementById('cf-auth-error');
    if (!res.valid) {
      window.showAuthError(res.message);
      return;
    }
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    window.closeOAuthChooser();

    const shouldOpenCheckout = AppState.pendingCheckoutAfterAuth;
    if (shouldOpenCheckout) {
      AppState.pendingCheckoutAfterAuth = false;
      document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
      syncBodyModalLock();
      AppState.feedPersona = Store.getPersonaPreference() || personaPreference;
      updateGlobalBadges();
      renderActiveView();
      window.showToast(`Signed in as ${res.session.name}`, `Verified via Google`);
      window.openCheckoutModal();
      return;
    }

    window.showToast(`Signed in as ${res.session.name}! ✨`, `Verified via Google`);
    if (typeof window.finishLoginAndNavigate === 'function') {
      window.finishLoginAndNavigate(res.session);
    } else {
      document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
      syncBodyModalLock();
      updateGlobalBadges();
      renderActiveView();
    }
  };

  window.submitOAuthChooserCustom = function () {
    window.closeOAuthChooser();
  };

  window.onAuthEmailInput = function (emailInput) {
    if (typeof Store.lookupSavedPatronByEmail !== 'function') return;
    const saved = Store.lookupSavedPatronByEmail(emailInput);
    if (!saved) return;
    const nameEl = document.getElementById('cf-auth-name');
    const phoneEl = document.getElementById('cf-auth-phone');
    if (nameEl && !nameEl.value && saved.name) nameEl.value = saved.name;
    if (phoneEl && !phoneEl.value && saved.phone) phoneEl.value = saved.phone;
  };

  window.finishLoginAndNavigate = function (userSession) {
    document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
    syncBodyModalLock();

    if (AppState.pendingCheckoutAfterAuth) {
      AppState.pendingCheckoutAfterAuth = false;
      updateGlobalBadges();
      renderActiveView({ preserveScroll: true });
      window.openCheckoutModal();
      return;
    }

    let targetRoute = window.location.hash || '#/home';
    try {
      const saved = sessionStorage.getItem('vk_route_before_auth');
      if (saved && saved !== '#' && saved !== '#/' && !saved.includes('access_token=') && !saved.includes('error=')) {
        targetRoute = saved;
      }
      sessionStorage.removeItem('vk_route_before_auth');
    } catch (_e) {}

    const currentHash = window.location.hash || '#/home';
    if (currentHash !== targetRoute) {
      updateGlobalBadges();
      window.location.hash = targetRoute;
    } else {
      renderActiveView({ preserveScroll: true });
      updateNavHighlight();
      syncAdaptiveNavigation();
      updateGlobalBadges();
    }
  };

  function clearInlineFieldError(inputOrId) {
    if (typeof document === 'undefined') return;
    const el = typeof inputOrId === 'string' ? document.getElementById(inputOrId) : inputOrId;
    if (!el) return;
    el.removeAttribute('aria-invalid');
    el.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-200');
    const fieldId = el.id || '';
    const scope = (el.parentElement && el.parentElement.classList.contains('relative') && el.parentElement.parentElement)
      ? el.parentElement.parentElement
      : el.parentElement;
    if (scope) {
      const existing = fieldId
        ? scope.querySelector(`[data-inline-field-error="${fieldId}"]`)
        : scope.querySelector('[data-inline-field-error]');
      if (existing) existing.remove();
    }
  }

  function setInlineFieldError(inputOrId, message) {
    if (typeof document === 'undefined') return;
    const el = typeof inputOrId === 'string' ? document.getElementById(inputOrId) : inputOrId;
    if (!el) return;
    clearInlineFieldError(el);
    el.setAttribute('aria-invalid', 'true');
    el.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-200');

    const scope = (el.parentElement && el.parentElement.classList.contains('relative') && el.parentElement.parentElement)
      ? el.parentElement.parentElement
      : el.parentElement;
    if (scope) {
      const errEl = document.createElement('p');
      errEl.setAttribute('data-inline-field-error', el.id || 'field');
      errEl.setAttribute('role', 'alert');
      errEl.className = 'text-[11px] text-[#b91c1c] font-medium mt-1 leading-snug';
      errEl.textContent = message;
      scope.appendChild(errEl);
    }

    if (!el.dataset.inlineErrClearBound) {
      el.dataset.inlineErrClearBound = '1';
      el.addEventListener('input', () => clearInlineFieldError(el));
    }
  }

  function clearFormInlineErrors(formOrId) {
    if (typeof document === 'undefined') return;
    const form = typeof formOrId === 'string' ? document.getElementById(formOrId) : formOrId;
    if (!form) return;
    form.querySelectorAll('[data-inline-field-error]').forEach((n) => n.remove());
    form.querySelectorAll('[aria-invalid="true"]').forEach((el) => {
      el.removeAttribute('aria-invalid');
      el.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-200');
    });
  }

  function isValidEmailFormat(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function validateStrongPassword(password) {
    const pwd = String(password || '');
    if (pwd.length < 8) return 'Password must be at least 8 characters.';
    if (!/[A-Z]/.test(pwd)) return 'Password must include at least 1 uppercase letter.';
    if (!/[a-z]/.test(pwd)) return 'Password must include at least 1 lowercase letter.';
    if (!/[0-9]/.test(pwd)) return 'Password must include at least 1 number.';
    return null;
  }

  function mapSupabasePasswordError(rawMsg) {
    const lower = String(rawMsg || '').toLowerCase();
    if (lower.includes('upper')) return 'Password must include at least 1 uppercase letter.';
    if (lower.includes('lower')) return 'Password must include at least 1 lowercase letter.';
    if (lower.includes('digit') || lower.includes('number')) return 'Password must include at least 1 number.';
    if (lower.includes('8') || lower.includes('short') || lower.includes('length') || lower.includes('weak')) {
      return 'Password must be at least 8 characters.';
    }
    return 'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number.';
  }

  window.submitFooterNewsletter = function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const input = document.getElementById('footer-newsletter-email');
    const errEl = document.getElementById('footer-newsletter-err');
    const email = (input?.value || '').trim();
    if (!email || !isValidEmailFormat(email)) {
      if (input) {
        input.setAttribute('aria-invalid', 'true');
        input.classList.add('border-red-500');
      }
      if (errEl) {
        errEl.textContent = 'Enter a valid email address.';
        errEl.classList.remove('hidden');
      }
      input?.focus?.();
      return;
    }
    if (input) {
      input.removeAttribute('aria-invalid');
      input.classList.remove('border-red-500');
      input.value = '';
    }
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
    window.showToast('Subscribed!', 'Use coupon code KRAFTFIRST for ₹150 off your order');
  };

  window.showAuthError = function (msg) {
    const box = document.getElementById('cf-auth-error-box');
    const errEl = document.getElementById('cf-auth-error');
    if (errEl) errEl.textContent = msg;
    if (box) box.classList.remove('hidden');
    else if (errEl) errEl.classList.remove('hidden');
  };

  window.clearAuthError = function () {
    clearFormInlineErrors('cloudflare-auth-form');
    const box = document.getElementById('cf-auth-error-box');
    const errEl = document.getElementById('cf-auth-error');
    if (errEl) errEl.textContent = '';
    if (box) box.classList.add('hidden');
    else if (errEl) errEl.classList.add('hidden');
  };

  window.showOtpError = function (msg) {
    const box = document.getElementById('cf-auth-otp-error-box');
    const errEl = document.getElementById('cf-auth-otp-error');
    if (errEl) errEl.textContent = msg;
    if (box) box.classList.remove('hidden');
    else if (errEl) errEl.classList.remove('hidden');
  };

  window.clearOtpError = function () {
    const box = document.getElementById('cf-auth-otp-error-box');
    const errEl = document.getElementById('cf-auth-otp-error');
    if (errEl) errEl.textContent = '';
    if (box) box.classList.add('hidden');
    else if (errEl) errEl.classList.add('hidden');
  };

  window.openCloudflareAuthModal = function (fromCheckout = false) {
    AppState.pendingCheckoutAfterAuth = Boolean(fromCheckout);
    isForgotAuthMode = false;
    const currentHash = window.location.hash || '#/home';
    if (!currentHash.includes('access_token=') && !currentHash.includes('error=')) {
      try { sessionStorage.setItem('vk_route_before_auth', currentHash); } catch (_e) {}
    }
    window.showAuthStep('credentials');
    const pwd = document.getElementById('cf-auth-password');
    const icon = document.getElementById('cf-auth-pwd-toggle-icon');
    if (pwd) pwd.type = 'password';
    if (icon) icon.textContent = 'visibility';

    window.clearAuthError();
    window.closeOAuthChooser();
    window.setEmailAuthTab('signin');

    try {
      const curHash = window.location.hash || '#/home';
      if (!curHash.includes('access_token=') && !curHash.includes('error=')) {
        sessionStorage.setItem('vk_route_before_auth', curHash);
      }
    } catch (_e) {}

    // Pre-fill remembered email for fast 1-click return experience
    try {
      const remembered = localStorage.getItem('vk_remembered_email');
      const emailInput = document.getElementById('cf-auth-email');
      if (remembered && emailInput && !emailInput.value) {
        emailInput.value = remembered;
        if (window.innerWidth >= 640) {
          setTimeout(() => { if (typeof pwd?.focus === 'function') pwd.focus(); }, 240);
        }
      } else if (emailInput && !emailInput.value && window.innerWidth >= 640) {
        setTimeout(() => { if (typeof emailInput.focus === 'function') emailInput.focus(); }, 240);
      }
    } catch (_e) {}

    if (typeof window.setAuthPersona === 'function') {
      window.setAuthPersona(Store.getPersonaPreference() || AppState.feedPersona || 'all');
    }
    initGoogleIdentityServicesIfConfigured();

    const bannerEl = document.getElementById('cloudflare-auth-reason-banner');
    if (bannerEl) {
      bannerEl.innerHTML = fromCheckout
        ? '🔒 <strong>Sign In to Continue:</strong> Sign in with <strong>Google</strong> or your <strong>Email</strong>. You will add your delivery address next.'
        : 'Sign in with <strong>Google</strong> or your <strong>Email</strong> to save your favorites, personalize your feed, and track orders.';
    }

    if (typeof window.resetGoogleOAuthButtonState === 'function') {
      window.resetGoogleOAuthButtonState();
    }
    const modal = document.getElementById('cloudflare-auth-modal');
    if (modal) modal.classList.remove('hidden');
    syncBodyModalLock();
  };

  let isGoogleOAuthPending = false;
  let defaultGoogleBtnHtml = '';
  let googlePopupPollTimer = null;

  const FALLBACK_GOOGLE_BTN_HTML = `
    <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
    </svg>
    <span>Continue with Google</span>
  `.trim();

  function captureDefaultGoogleBtnHtml() {
    const googleBtn = document.getElementById('cf-oauth-google-btn');
    if (googleBtn && !defaultGoogleBtnHtml && !googleBtn.innerHTML.includes('Connecting to Google')) {
      defaultGoogleBtnHtml = googleBtn.innerHTML;
    }
  }

  window.resetGoogleOAuthButtonState = function () {
    isGoogleOAuthPending = false;
    if (googlePopupPollTimer) {
      clearInterval(googlePopupPollTimer);
      googlePopupPollTimer = null;
    }
    const googleBtn = document.getElementById('cf-oauth-google-btn');
    if (googleBtn) {
      captureDefaultGoogleBtnHtml();
      googleBtn.disabled = false;
      googleBtn.removeAttribute('aria-busy');
      googleBtn.classList.remove('opacity-75', 'cursor-wait');
      if (googleBtn.innerHTML.includes('Connecting to Google')) {
        googleBtn.innerHTML = defaultGoogleBtnHtml || FALLBACK_GOOGLE_BTN_HTML;
      }
    }
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', captureDefaultGoogleBtnHtml);
    } else {
      captureDefaultGoogleBtnHtml();
    }
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pageshow', () => {
      // Clear local Google OAuth spinner when browser restores login page (e.g. Back button / bfcache)
      window.resetGoogleOAuthButtonState();
    });
  }

  window.redirectToGoogleOAuth = async function (opts = {}) {
    if (isGoogleOAuthPending) return false;
    isGoogleOAuthPending = true;

    const googleBtn = document.getElementById('cf-oauth-google-btn');
    const errEl = document.getElementById('cf-auth-error');
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }

    if (googleBtn) {
      if (!defaultGoogleBtnHtml && !googleBtn.innerHTML.includes('Connecting to Google')) {
        defaultGoogleBtnHtml = googleBtn.innerHTML;
      }
      googleBtn.disabled = true;
      googleBtn.setAttribute('aria-busy', 'true');
      googleBtn.classList.add('opacity-75', 'cursor-wait');
      googleBtn.innerHTML = `
        <span class="inline-block w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" aria-hidden="true"></span>
        <span class="truncate">Connecting to Google...</span>
      `;
    }

    const currentHash = window.location.hash || '#/home';
    if (!currentHash.includes('access_token=') && !currentHash.includes('error=')) {
      try { sessionStorage.setItem('vk_route_before_auth', currentHash); } catch (_e) {}
    }

    const sb = window.VistaraSupabase?.getClient?.() || (typeof window.supabase !== 'undefined' ? window.supabase : null);
    if (sb && sb.auth && typeof sb.auth.signInWithOAuth === 'function') {
      try {
        const cleanPath = window.location.pathname === '/index.html' ? '/' : window.location.pathname;
        const redirectUri = window.location.origin + cleanPath;
        const usePopup = Boolean(opts && opts.usePopup);
        const { data, error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: redirectUri,
            ...(usePopup ? { skipBrowserRedirect: true } : {})
          }
        });
        if (!error && data && data.url) {
          if (usePopup && typeof window.open === 'function') {
            const popup = window.open(data.url, 'vk-google-oauth', 'width=500,height=640,scrollbars=yes,resizable=yes');
            if (popup) {
              googlePopupPollTimer = setInterval(async () => {
                if (popup.closed) {
                  window.resetGoogleOAuthButtonState();
                  // Existing Supabase session handler determines whether sign-in succeeded
                  try { await sb.auth.getSession(); } catch (_e) {}
                }
              }, 250);
              return true;
            }
          }
          window.location.href = data.url;
          return true;
        } else if (!error && data && data.session) {
          window.resetGoogleOAuthButtonState();
          return true;
        } else if (error) {
          console.warn('[Vistāra Auth] Supabase Google OAuth error:', error);
          const friendlyError = error.message || 'Google sign-in could not be initiated. Please try again.';
          if (errEl) {
            errEl.textContent = friendlyError;
            errEl.classList.remove('hidden');
          }
          if (typeof window.showToast === 'function') {
            window.showToast('Google Sign-In Error', friendlyError);
          }
        }
      } catch (err) {
        console.warn('[Vistāra Auth] OAuth error:', err);
        if (errEl) {
          errEl.textContent = 'Connection error while starting Google login. Please retry.';
          errEl.classList.remove('hidden');
        }
      }
    } else {
      if (errEl) {
        errEl.textContent = 'Authentication service is initializing. Please try again in a moment.';
        errEl.classList.remove('hidden');
      }
    }

    window.resetGoogleOAuthButtonState();
    return false;
  };

  window.startCloudflareOAuth = function (provider) {
    const cleanProvider = provider === 'email' ? 'email' : 'google';
    const provInput = document.getElementById('cf-auth-provider');
    if (provInput) provInput.value = cleanProvider;

    if (cleanProvider === 'email') {
      window.closeOAuthChooser();
      const emailEl = document.getElementById('cf-auth-email');
      if (emailEl && typeof emailEl.focus === 'function') emailEl.focus();
      return;
    }

    // Authentic Supabase Google OAuth
    window.closeOAuthChooser();
    window.redirectToGoogleOAuth();
  };

  let pendingEmailOtpPayload = null;
  let otpListenersAttached = false;
  let resendCooldownTimer = null;

  window.openEmailOtpStep = function (email, meta = {}) {
    pendingEmailOtpPayload = { email, ...meta };
    const label = document.getElementById('cf-auth-otp-email-label');
    if (label) label.textContent = email;
    const otpInput = document.getElementById('cf-auth-otp-input');
    if (otpInput) {
      otpInput.value = '';
      if (!otpListenersAttached) {
        otpListenersAttached = true;
        // Auto-advance / Auto-submit on typing all 6 digits
        otpInput.addEventListener('input', () => {
          const digits = otpInput.value.replace(/\D/g, '').slice(0, 6);
          if (otpInput.value !== digits) otpInput.value = digits;
          if (digits.length === 6) {
            window.clearOtpError();
            setTimeout(() => {
              if (otpInput.value.length === 6) window.submitEmailOtp();
            }, 60);
          }
        });
        // Auto-paste clean-up and auto-submit
        otpInput.addEventListener('paste', (e) => {
          e.preventDefault();
          const paste = (e.clipboardData || window.clipboardData)?.getData('text') || '';
          const digits = paste.replace(/\D/g, '').slice(0, 6);
          if (digits) {
            otpInput.value = digits;
            if (digits.length === 6) {
              window.clearOtpError();
              setTimeout(() => window.submitEmailOtp(), 60);
            }
          }
        });
      }
      setTimeout(() => { if (typeof otpInput.focus === 'function') otpInput.focus(); }, 120);
    }
    window.clearOtpError();
    window.showAuthStep('otp');
  };

  window.submitEmailOtp = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const otpInput = document.getElementById('cf-auth-otp-input');
    const submitBtn = document.getElementById('cf-auth-otp-submit-btn');
    const token = (otpInput?.value || '').trim();

    if (!token || token.length < 6) {
      window.showOtpError('Please enter the complete 6-digit code sent to your email.');
      return;
    }

    window.clearOtpError();

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `
        <span class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0 mr-2 align-middle"></span>
        <span>Verifying Code...</span>
      `;
    }

    const email = pendingEmailOtpPayload?.email || document.getElementById('cf-auth-email')?.value.trim() || '';
    const name = pendingEmailOtpPayload?.name || email.split('@')[0];
    const phone = pendingEmailOtpPayload?.phone || '';
    const password = pendingEmailOtpPayload?.password || '';

    let verifySuccess = false;
    let verifyErrorMsg = '';
    let verifyRes = null;

    const sb = window.VistaraSupabase?.getClient?.();
    if (sb && sb.auth && typeof sb.auth.verifyOtp === 'function') {
      try {
        verifyRes = await sb.auth.verifyOtp({ email, token, type: 'signup' });
        if (verifyRes.error) {
          verifyRes = await sb.auth.verifyOtp({ email, token, type: 'email' });
        }
        if (!verifyRes.error && verifyRes.data) {
          verifySuccess = true;
        } else {
          verifyErrorMsg = verifyRes.error?.message || '';
        }
      } catch (err) {
        verifyErrorMsg = err?.message || '';
      }
    } else {
      verifySuccess = true;
    }

    // Fallback & Guarantee: Verify through Vistāra Resend OTP verification service
    if (!verifySuccess) {
      try {
        const apiRes = await fetch('/api/verify-email-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, code: token, password })
        });
        const apiData = await apiRes.json();
        if (apiData && apiData.success) {
          verifySuccess = true;
          verifyErrorMsg = '';
          if (apiData.session) {
            verifyRes = { data: { session: apiData.session, user: apiData.session.user } };
            if (sb && sb.auth && typeof sb.auth.setSession === 'function') {
              try { await sb.auth.setSession(apiData.session); } catch (_e) {}
            }
          } else if (password && sb && sb.auth && typeof sb.auth.signInWithPassword === 'function') {
            try {
              const signInRes = await sb.auth.signInWithPassword({ email, password });
              if (signInRes.data?.session) {
                verifyRes = signInRes;
              }
            } catch (_e) {}
          }
        } else if (apiData && apiData.error) {
          verifyErrorMsg = apiData.error;
        }
      } catch (apiErr) {
        if (!verifyErrorMsg) verifyErrorMsg = apiErr?.message || 'Verification failed. Please retry.';
      }
    }

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verify & Continue';
    }

    if (!verifySuccess) {
      let friendlyOtpError = verifyErrorMsg || 'The 6-digit verification code is invalid.';
      const lower = friendlyOtpError.toLowerCase();
      if (lower.includes('invalid') || lower.includes('not match') || lower.includes('wrong')) {
        friendlyOtpError = 'The 6-digit code does not match. Please check your latest email from team@vistarakrafts.com and try again.';
      } else if (lower.includes('expired') || lower.includes('no active')) {
        friendlyOtpError = 'This verification code has expired (valid for 15 minutes). Tap "Resend Code" below to receive a new one.';
      } else if (lower.includes('too many') || lower.includes('attempts')) {
        friendlyOtpError = 'Too many incorrect attempts. For your security, this code was locked. Tap "Resend Code" below to receive a fresh one.';
      }
      window.showOtpError(friendlyOtpError);
      return;
    }

    const verifiedUser = typeof verifyRes !== 'undefined' ? verifyRes?.data?.user : null;
    const verifiedUserId = verifiedUser?.id || '';
    if (verifiedUserId && window.VistaraSupabase && typeof window.VistaraSupabase.upsertProfile === 'function') {
      try {
        window.VistaraSupabase.upsertProfile({
          id: verifiedUserId,
          email,
          full_name: name || verifiedUser.user_metadata?.full_name || '',
          phone: phone || verifiedUser.user_metadata?.phone || ''
        });
      } catch (_e) {}
    }

    // Trigger welcome email delivery via Resend now that email registration is verified
    const accessToken = verifyRes?.data?.session?.access_token;
    if (accessToken) {
      fetch('/api/send-welcome-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        }
      }).then(r => r.json()).then(resData => {
        if (resData && resData.success && !resData.already_sent) {
          console.log('[Vistāra Email] Welcome email dispatched via Resend (ID:', resData.id, ')');
        }
      }).catch(err => {
        console.warn('[Vistāra Email] Welcome email delivery notice:', err);
      });
    }

    const res = Store.loginPatron({
      provider: 'email',
      mode: 'signin',
      email,
      name,
      phone,
      password,
      userId: verifiedUserId
    });

    if (typeof Store.syncOrdersFromSupabase === 'function') {
      try { Store.syncOrdersFromSupabase(); } catch (_e) {}
    }

    window.showToast('Email Verified! ✨', `Welcome, ${res.session.name || 'Friend'}`);

    const shouldOpenCheckout = AppState.pendingCheckoutAfterAuth;
    if (shouldOpenCheckout) {
      AppState.pendingCheckoutAfterAuth = false;
      document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
      syncBodyModalLock();
      updateGlobalBadges();
      renderActiveView();
      window.openCheckoutModal();
      return;
    }

    if (typeof window.finishLoginAndNavigate === 'function') {
      window.finishLoginAndNavigate(res.session);
    } else {
      document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
      syncBodyModalLock();
      updateGlobalBadges();
      renderActiveView();
    }
  };

  // =========================================================================
  // UNBYPASSABLE ACCOUNT SUSPENSION & ANTI-TAMPER SECURITY ENGINE
  // =========================================================================
  let isAccountSuspendedActive = false;
  let suspendedUserEmail = '';
  let suspensionAntiTamperObserver = null;
  let suspensionAntiTamperInterval = null;

  window.triggerAccountSuspension = function (email, reason) {
    isAccountSuspendedActive = true;
    suspendedUserEmail = (email || '').trim().toLowerCase();

    // 1. Immediately revoke credentials & active sessions
    try {
      if (typeof Store?.logoutPatron === 'function') Store.logoutPatron();
      if (typeof Store?.clearCart === 'function') Store.clearCart();
      const sb = window.VistaraSupabase?.getClient?.();
      if (sb && sb.auth && typeof sb.auth.signOut === 'function') {
        sb.auth.signOut().catch(() => {});
      }
    } catch (_e) {}

    // 2. Wipe tokens from storage so client-side state cannot be restored
    try {
      localStorage.removeItem('vk_supabase_auth_token');
      localStorage.removeItem('vk_patron_session_v1');
      localStorage.removeItem('vk_cart_items_v1');
      localStorage.removeItem('vk_remembered_email');
      sessionStorage.clear();
    } catch (_e) {}

    // 3. Close any open dialogs/drawers
    try {
      document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
      document.getElementById('checkout-modal')?.classList.add('hidden');
      document.getElementById('side-nav')?.classList.add('hidden');
    } catch (_e) {}

    // 4. Render and lock the UI
    window.renderSuspensionLockoutScreen(suspendedUserEmail, reason);

    // 5. Start Anti-Tamper DevTools Defense
    window.startSuspensionAntiTamperGuard();
  };

  window.renderSuspensionLockoutScreen = function (email, reason) {
    let screen = document.getElementById('vk-account-suspended-screen');
    if (!screen) {
      screen = document.createElement('aside');
      screen.id = 'vk-account-suspended-screen';
      screen.setAttribute('role', 'alertdialog');
      screen.setAttribute('aria-modal', 'true');
      screen.setAttribute('aria-labelledby', 'vk-suspended-title');
      document.body.appendChild(screen);
    }

    screen.className = 'fixed inset-0 z-[999999] bg-[#07070a]/96 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-6 pointer-events-auto select-none';
    screen.style.display = 'flex';
    screen.style.visibility = 'visible';
    screen.style.opacity = '1';
    screen.style.zIndex = '999999';

    const safeEmail = email ? String(email).replace(/[<>&"']/g, '') : 'your registered email';
    const mailSubject = encodeURIComponent('Account Suspension Review Request - Vistāra Krafts');
    const mailBody = encodeURIComponent(`Hello Vistāra Krafts Support Team,\n\nMy account (${safeEmail}) has been suspended. If this was done in error or if we have made any mistake, please review my account privileges.\n\nThank you.`);

    screen.innerHTML = `
      <div class="max-w-lg w-full bg-gradient-to-b from-[#161622] via-[#0f0f18] to-[#0a0a10] border border-red-500/30 rounded-3xl p-6 sm:p-8 shadow-[0_25px_60px_-15px_rgba(239,68,68,0.35)] text-center text-white relative overflow-hidden animate-in fade-in zoom-in-95 duration-300">
        <div class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full bg-red-600/20 blur-3xl"></div>
        <div class="relative z-10">
          <div class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-red-950/70 border border-red-500/50 flex items-center justify-center text-red-400 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)]">
            <span class="material-symbols-outlined text-3xl" aria-hidden="true">gavel</span>
          </div>
          <span class="inline-block px-3 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-[11px] font-bold uppercase tracking-widest mb-2">
            Account Suspended
          </span>
          <h2 id="vk-suspended-title" class="font-headline text-xl sm:text-2xl font-bold tracking-tight text-white mb-3">
            Account Access Suspended
          </h2>
          <div class="text-xs sm:text-sm text-white/85 leading-relaxed space-y-3 mb-6">
            <p>
              Your Vistāra Krafts atelier account associated with <strong class="text-amber-300 font-mono underline">${safeEmail}</strong> has been suspended by administration.
            </p>
            <div class="p-3.5 rounded-2xl bg-red-950/30 border border-red-500/20 text-red-200/90 text-xs text-left space-y-1">
              <span class="font-bold flex items-center gap-1 text-red-300">
                <span class="material-symbols-outlined text-sm" aria-hidden="true">block</span>
                <span>Active Restrictions:</span>
              </span>
              <p class="text-[11px] leading-normal text-white/70">
                All shopping privileges, custom casting inquiries, and order placements are strictly disabled for this account.
              </p>
            </div>
            <p class="text-xs text-white/80 pt-1">
              If you believe this was done in error or if we have made any mistake, please reach out to our team directly at
              <a href="mailto:support@vistarakrafts.com?subject=${mailSubject}&body=${mailBody}" class="text-amber-400 hover:text-amber-300 font-bold underline transition-colors">support@vistarakrafts.com</a>.
            </p>
          </div>
          <div class="space-y-2.5">
            <a href="mailto:support@vistarakrafts.com?subject=${mailSubject}&body=${mailBody}" class="w-full min-h-[48px] py-3.5 px-6 rounded-2xl bg-gradient-to-r from-red-600 via-[#9e3322] to-amber-600 hover:brightness-110 text-white font-bold text-xs sm:text-sm tracking-wide shadow-lg flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer">
              <span class="material-symbols-outlined text-base" aria-hidden="true">mail</span>
              <span>Email support@vistarakrafts.com</span>
            </a>
            <button type="button" onclick="window.dismissSuspensionAndContinueAsGuest()" class="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border border-white/10 text-xs font-medium tracking-wide transition cursor-pointer flex items-center justify-center gap-1.5">
              <span class="material-symbols-outlined text-sm" aria-hidden="true">logout</span>
              <span>Sign Out &amp; Continue as Guest</span>
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.style.setProperty('overflow', 'hidden', 'important');
  };

  window.startSuspensionAntiTamperGuard = function () {
    if (suspensionAntiTamperObserver) suspensionAntiTamperObserver.disconnect();
    
    // DevTools Anti-Tamper: Detect if user deletes the element, modifies display, or removes overflow
    suspensionAntiTamperObserver = new MutationObserver(() => {
      if (!isAccountSuspendedActive) return;
      const screen = document.getElementById('vk-account-suspended-screen');
      if (!screen || !document.body.contains(screen) || screen.style.display === 'none' || screen.style.opacity === '0' || screen.style.visibility === 'hidden') {
        window.renderSuspensionLockoutScreen(suspendedUserEmail);
      }
      if (document.body.style.overflow !== 'hidden') {
        document.body.style.setProperty('overflow', 'hidden', 'important');
      }
    });

    try {
      suspensionAntiTamperObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
    } catch (_e) {}

    if (suspensionAntiTamperInterval) clearInterval(suspensionAntiTamperInterval);
    suspensionAntiTamperInterval = setInterval(() => {
      if (!isAccountSuspendedActive) {
        clearInterval(suspensionAntiTamperInterval);
        return;
      }
      const screen = document.getElementById('vk-account-suspended-screen');
      if (!screen || !document.body.contains(screen)) {
        window.renderSuspensionLockoutScreen(suspendedUserEmail);
      }
    }, 500);
  };

  window.dismissSuspensionAndContinueAsGuest = function () {
    isAccountSuspendedActive = false;
    suspendedUserEmail = '';
    if (suspensionAntiTamperObserver) {
      suspensionAntiTamperObserver.disconnect();
      suspensionAntiTamperObserver = null;
    }
    if (suspensionAntiTamperInterval) {
      clearInterval(suspensionAntiTamperInterval);
      suspensionAntiTamperInterval = null;
    }
    document.body.style.removeProperty('overflow');
    const screen = document.getElementById('vk-account-suspended-screen');
    if (screen) screen.remove();
    window.location.hash = '#/home';
    window.location.reload();
  };

  window.resendEmailOtp = async function () {
    const email = pendingEmailOtpPayload?.email || document.getElementById('cf-auth-email')?.value.trim() || '';
    if (!email) return;
    const name = pendingEmailOtpPayload?.name || '';

    const resendBtn = document.getElementById('cf-auth-otp-resend-btn');
    if (resendBtn && resendBtn.disabled) return;

    if (resendBtn) {
      resendBtn.disabled = true;
      resendBtn.classList.add('opacity-50', 'cursor-not-allowed');
      let countdown = 30;
      resendBtn.textContent = `Resend in ${countdown}s`;
      if (resendCooldownTimer) clearInterval(resendCooldownTimer);
      resendCooldownTimer = setInterval(() => {
        countdown--;
        if (countdown > 0) {
          resendBtn.textContent = `Resend in ${countdown}s`;
        } else {
          clearInterval(resendCooldownTimer);
          resendCooldownTimer = null;
          resendBtn.disabled = false;
          resendBtn.classList.remove('opacity-50', 'cursor-not-allowed');
          resendBtn.textContent = 'Resend Code';
        }
      }, 1000);
    }

    window.clearOtpError();

    // 1. Dispatch 6-digit OTP code directly to user's inbox via Resend with rate limit handling
    try {
      fetch('/api/send-verification-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name })
      }).then(async r => {
        const resData = await r.json().catch(() => ({}));
        if (!r.ok || resData?.rateLimited || !resData?.success) {
          const waitTime = resData?.retryAfter ? Math.ceil(resData.retryAfter / 60) : 15;
          const msg = resData?.error || `You have reached the maximum of 5 verification requests. For security and to protect against abuse, please wait ${waitTime} minutes before requesting another code.`;
          window.showOtpError(msg);
          if (resendCooldownTimer) {
            clearInterval(resendCooldownTimer);
            resendCooldownTimer = null;
          }
          if (resendBtn) {
            resendBtn.disabled = true;
            resendBtn.classList.add('opacity-50', 'cursor-not-allowed');
            resendBtn.textContent = 'Limit reached';
          }
          return;
        }

        console.log('[Vistāra OTP] Fresh 6-digit code dispatched via Resend to', email);
        window.showToast('Code Resent', `A fresh 6-digit verification code has been dispatched to ${email}`);

        // Also trigger Supabase native resend in background if available
        const sb = window.VistaraSupabase?.getClient?.();
        if (sb && sb.auth) {
          try {
            await sb.auth.resend({ type: 'signup', email });
          } catch (_e) {
            try { if (typeof sb.auth.signInWithOtp === 'function') await sb.auth.signInWithOtp({ email }); } catch (_err) {}
          }
        }
      }).catch(err => console.warn('[Vistāra OTP] Resend dispatch notice:', err));
    } catch (_e) {}
  };

  let isSubmittingEmailAuth = false;

  window.submitCloudflareAuthForm = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (isForgotAuthMode) {
      const email = document.getElementById('cf-auth-email')?.value.trim() || '';
      if (!email || !isValidEmailFormat(email)) {
        setInlineFieldError('cf-auth-email', 'Enter a valid email address.');
        document.getElementById('cf-auth-email')?.focus?.();
        return;
      }
      const sb = window.VistaraSupabase?.getClient?.();
      if (sb && sb.auth && typeof sb.auth.resetPasswordForEmail === 'function') {
        try {
          const cleanPath = window.location.pathname === '/index.html' ? '/' : window.location.pathname;
          await sb.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + cleanPath
          });
        } catch (_e) {}
      }
      window.showToast('Recovery Link Sent', `If an account exists for ${email}, password reset instructions have been sent.`);
      window.setAuthForgotMode(false);
      return;
    }

    const provider = document.getElementById('cf-auth-provider')?.value || 'email';
    const mode = document.getElementById('cf-auth-mode')?.value || 'signin';
    const email = document.getElementById('cf-auth-email')?.value.trim() || '';
    const password = document.getElementById('cf-auth-password')?.value || '';
    let name = document.getElementById('cf-auth-name')?.value.trim() || '';
    let phone = document.getElementById('cf-auth-phone')?.value.trim() || '';
    let address = document.getElementById('cf-auth-address')?.value.trim() || '';
    let pincode = document.getElementById('cf-auth-pincode')?.value.trim() || '';
    const personaPreference = document.getElementById('cf-auth-selected-persona')?.value || 'all';

    window.clearAuthError();

    // Short, unambiguous inline field validation (zero browser popups or error toasts)
    if (!email || !isValidEmailFormat(email)) {
      setInlineFieldError('cf-auth-email', 'Enter a valid email address.');
      document.getElementById('cf-auth-email')?.focus?.();
      return;
    }

    if (mode === 'register' && !name) {
      setInlineFieldError('cf-auth-name', 'Enter your full name.');
      document.getElementById('cf-auth-name')?.focus?.();
      return;
    }

    if (mode === 'register') {
      const pwdRuleErr = validateStrongPassword(password);
      if (pwdRuleErr) {
        setInlineFieldError('cf-auth-password', pwdRuleErr);
        document.getElementById('cf-auth-password')?.focus?.();
        return;
      }
    } else if (!password) {
      setInlineFieldError('cf-auth-password', 'Enter your password.');
      document.getElementById('cf-auth-password')?.focus?.();
      return;
    }

    // Remember Me persistence
    const rememberMeVal = document.getElementById('cf-auth-remember')?.value;
    if (rememberMeVal === '1') {
      try { localStorage.setItem('vk_remembered_email', email); } catch (_e) {}
    } else {
      try { localStorage.removeItem('vk_remembered_email'); } catch (_e) {}
    }

    const submitBtn = document.getElementById('cf-auth-submit-btn');
    const originalBtnText = submitBtn ? submitBtn.innerHTML : (mode === 'register' ? 'Create Account' : 'Sign In');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-85', 'cursor-wait');
      submitBtn.innerHTML = `
        <span class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0 mr-2 align-middle"></span>
        <span>${mode === 'register' ? 'Creating Account...' : 'Signing In...'}</span>
      `;
    }

    try {
      isSubmittingEmailAuth = true;
      // Live Supabase Auth Integration for Email & 6-Digit OTP Verification
      if (provider === 'email' && !window.__VK_TEST_ENV__ && typeof window.process === 'undefined') {
        const sb = window.VistaraSupabase?.getClient?.();
        if (sb && sb.auth) {
          if (mode === 'register') {
            const { data, error } = await sb.auth.signUp({
              email,
              password,
              options: {
                data: { full_name: name, phone }
              }
            });
            if (error) {
              const msg = String(error.message || '').toLowerCase();
              if (msg.includes('password') || msg.includes('weak')) {
                setInlineFieldError('cf-auth-password', mapSupabasePasswordError(error.message));
                return;
              }
              let friendlyError = error.message;
              if (msg.includes('already registered') || msg.includes('already exists')) {
                friendlyError = 'An account with this email already exists. Sign in below.';
                window.setEmailAuthTab('signin');
              } else if (msg.includes('rate limit') || msg.includes('too many')) {
                friendlyError = 'Too many attempts. Please wait 60 seconds before trying again.';
              }
              window.showAuthError(friendlyError);
              return;
            }
            if (data && data.user && !data.session) {
              window.openEmailOtpStep(email, { name, phone, password });
              // Dispatch 6-digit OTP code directly to user's inbox via Resend
              try {
                fetch('/api/send-verification-otp', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ email, name })
                }).then(async r => {
                  const resData = await r.json().catch(() => ({}));
                  if (!r.ok || resData?.rateLimited || !resData?.success) {
                    window.showOtpError(resData?.error || 'Rate limit reached (5 verification attempts maximum). Please wait before requesting another code.');
                  } else if (resData?.success) {
                    console.log('[Vistāra OTP] 6-digit verification code sent via Resend to', email);
                  }
                }).catch(e => console.warn('[Vistāra OTP] Dispatch notice:', e));
              } catch (_e) {}

              window.showToast('Verification Code Sent', `We sent a 6-digit OTP code to ${email}`);
              return;
            }
          } else {
            // Sign In mode: verify credentials with Supabase
            const { data, error } = await sb.auth.signInWithPassword({ email, password });
            if (error) {
              const errMsg = String(error.message || '').toLowerCase();
              if (errMsg.includes('email not confirmed') || errMsg.includes('not verified')) {
                window.openEmailOtpStep(email, { password });
                // Dispatch 6-digit OTP code directly via Resend so patron receives the code immediately
                try {
                  fetch('/api/send-verification-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                  }).then(async r => {
                    const resData = await r.json().catch(() => ({}));
                    if (!r.ok || resData?.rateLimited || !resData?.success) {
                      window.showOtpError(resData?.error || 'Rate limit reached (5 verification attempts maximum). Please wait before requesting another code.');
                    }
                  }).catch(() => {});
                } catch (_e) {}
                try { await sb.auth.resend({ type: 'signup', email }); } catch (_e) {}
                window.showToast('Verification Required', `Please enter the 6-digit OTP code sent to ${email}`);
                return;
              }
              let friendlyMsg = error.message;
              if (errMsg.includes('invalid login credentials') || errMsg.includes('invalid credentials') || errMsg.includes('invalid password')) {
                friendlyMsg = 'Incorrect email or password.';
              } else if (errMsg.includes('rate limit') || errMsg.includes('too many')) {
                friendlyMsg = 'Too many sign-in attempts. Please wait 60 seconds before trying again.';
              }
              window.showAuthError(friendlyMsg);
              return;
            }
            if (data && data.user) {
              let userProfile = null;
              try {
                if (window.VistaraSupabase && typeof window.VistaraSupabase.fetchProfile === 'function') {
                  userProfile = await window.VistaraSupabase.fetchProfile(data.user.id);
                }
              } catch (_e) {}
              if (userProfile) {
                if (userProfile.is_blocked || userProfile.status === 'blocked') {
                  window.triggerAccountSuspension(email, userProfile.blocked_reason);
                  return;
                }
                if (!name && userProfile.full_name) name = userProfile.full_name;
                if (!phone && userProfile.phone) phone = userProfile.phone;
                if (!address && userProfile.address) address = userProfile.address;
                if (!pincode && userProfile.pincode) pincode = userProfile.pincode;
              }
            }
          }
        }
      }

      const res = Store.loginPatron({
        provider,
        mode,
        email,
        password,
        name,
        phone,
        address,
        pincode,
        personaPreference,
        userId: (typeof data !== 'undefined' && data?.user?.id) || '',
        credential: lastGisCredential
      });

      if (typeof Store.syncOrdersFromSupabase === 'function') {
        try { Store.syncOrdersFromSupabase(); } catch (_e) {}
      }

      if (!res.valid) {
        window.showAuthError(res.message);
        return;
      }

      window.clearAuthError();
      window.closeOAuthChooser();

      const shouldOpenCheckout = AppState.pendingCheckoutAfterAuth;
      if (shouldOpenCheckout) {
        AppState.pendingCheckoutAfterAuth = false;
        document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
        syncBodyModalLock();
        AppState.feedPersona = Store.getPersonaPreference() || personaPreference;
        updateGlobalBadges();
        renderActiveView();
        window.showToast(`Signed in as ${res.session.name}`, `Verified via ${provider.toUpperCase()}`);
        window.openCheckoutModal();
        return;
      }

      window.showToast(mode === 'register' ? `Account Created, ${res.session.name}! ✨` : `Signed in as ${res.session.name}! ✨`);
      if (typeof window.finishLoginAndNavigate === 'function') {
        window.finishLoginAndNavigate(res.session);
      } else {
        document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
        syncBodyModalLock();
        updateGlobalBadges();
        renderActiveView();
      }
    } finally {
      isSubmittingEmailAuth = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-85', 'cursor-wait');
        submitBtn.innerHTML = originalBtnText;
      }
    }
  };

  window.handlePatronLogout = async function () {
    Store.logoutPatron({ keepSupabaseSession: true });
    AppState.pendingCheckoutAfterAuth = false;
    lastGisCredential = '';
    window.closeOAuthChooser();
    document.getElementById('account-bar-modal')?.classList.add('hidden');
    document.getElementById('mobile-menu-drawer')?.classList.add('hidden');
    // Clear checkout & auth modal inputs so no stale customer details remain after sign-out
    const inputIdsToClear = [
      'chk-name',
      'chk-phone',
      'chk-address',
      'chk-pincode',
      'cf-auth-email',
      'cf-auth-password',
      'cf-auth-name',
      'cf-auth-phone',
      'cf-oauth-custom-email',
      'cf-oauth-custom-name'
    ];
    inputIdsToClear.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    syncBodyModalLock();
    updateGlobalBadges();
    renderActiveView();
    window.showToast('Signed Out', 'You are now browsing in Guest Mode');
    const sb = window.VistaraSupabase?.getClient?.();
    if (sb && sb.auth && typeof sb.auth.signOut === 'function') {
      try {
        await sb.auth.signOut({ scope: 'global' });
      } catch (_e) {
        try { await sb.auth.signOut(); } catch (_err) {}
      }
    }
  };

  let orderSearchDebounceTimer = null;
  window.setAccountOrderSearch = function (val, immediate = false) {
    AppState.orderSearchQuery = val;
    clearTimeout(orderSearchDebounceTimer);
    const updateOrders = () => {
      renderActiveView({ preserveScroll: true });
      const input = document.getElementById('account-order-search');
      if (input && document.activeElement !== input) {
        if (typeof input.focus === 'function') input.focus();
        if (typeof input.setSelectionRange === 'function') input.setSelectionRange(input.value.length, input.value.length);
      }
    };
    const isTest = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__)) ||
                   (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__));
    if (immediate || !val || isTest) {
      updateOrders();
    } else {
      orderSearchDebounceTimer = setTimeout(updateOrders, 250);
    }
  };

  window.handleApproveOrderMockup = function (orderId) {
    const updated = Store.approveOrderMockup(orderId);
    updateGlobalBadges();
    renderActiveView();
    if (updated) {
      window.showToast(`Order #${orderId} Layout Approved! ✨`, 'Moved to Stage 4: Multi-Layer Crystal Resin Pour');
    }
  };

  window.openOrderInvoiceModal = function (orderId) {
    const ord = Store.getOrders().find(o => o.orderId === orderId || o.orderNumber === orderId || o.id === orderId);
    if (!ord) return;
    const modal = document.getElementById('tds-spec-modal');
    const title = document.getElementById('tds-modal-title');
    const body = document.getElementById('tds-modal-body');
    if (!modal || !title || !body) return;

    const totalNum = Number(ord.total ?? ord.totalAmount ?? 0);
    const itemsList = Array.isArray(ord.items) ? ord.items : [];
    const computedItemsSubtotal = itemsList.reduce((acc, it) => {
      const lineTotal = Number(it.totalPrice ?? ((Number(it.price ?? it.unitPrice ?? 0)) * Number(it.qty ?? it.quantity ?? 1)));
      return acc + (isNaN(lineTotal) ? 0 : lineTotal);
    }, 0);
    const subtotalNum = (ord.subtotal != null && Number(ord.subtotal) > 0) ? Number(ord.subtotal) : computedItemsSubtotal;
    const discountNum = Number(ord.discount ?? ord.discountAmount ?? 0);
    const rawShipping = ord.shippingFee ?? ord.shipping_fee;
    const shippingFeeNum = (rawShipping !== undefined && rawShipping !== null && !isNaN(Number(rawShipping)))
      ? Number(rawShipping)
      : Math.max(0, Number((totalNum - Math.max(0, subtotalNum - discountNum)).toFixed(2)));
    const historicalGstAmt = Number(ord.gstAmount ?? ord.gst_amount ?? 0);
    const cleanId = String(ord.orderId || ord.orderNumber || ord.id || '').replace(/^#/, '');
    title.textContent = `Tax Invoice — Order #${cleanId}`;
    body.innerHTML = `
      <div class="flex flex-col gap-3 text-xs text-primary">
        <div class="flex flex-wrap justify-between gap-2 p-3 rounded-lg bg-surface-container-low border border-[#e4e0d8]">
          <div>
            <p class="font-bold">Vistāra Krafts Keepsake Atelier</p>
            <p class="text-[11px] text-on-surface-variant">Handcrafted Resin Crafts &amp; Botanical Keepsakes</p>
          </div>
          <div class="text-right">
            <p class="font-spec-numeral font-bold">Date: ${esc(ord.date)}</p>
            <p class="text-[11px] text-on-surface-variant font-medium">B2C Retail Tax Invoice</p>
          </div>
        </div>
        <div class="border border-[#e4e0d8] rounded-lg overflow-hidden">
          <div class="flex justify-between p-2.5 bg-surface-container-low font-bold">
            <span>Item Description</span>
            <span>Amount</span>
          </div>
          ${itemsList.map(it => `
            <div class="flex justify-between p-2.5 border-t border-surface-container">
              <div>
                <span>${it.qty || it.quantity || 1}× ${esc(it.name || it.productName || 'Artisan Item')}</span>
                ${(it.color || it.shape || it.size) ? `
                  <p class="text-[10px] text-on-surface-variant font-medium mt-0.5">
                    ${[it.color ? 'Color: ' + esc(it.color) : '', it.shape ? 'Shape: ' + esc(it.shape) : '', it.size ? 'Size: ' + esc(it.size) : ''].filter(Boolean).join(' • ')}
                  </p>
                ` : ''}
              </div>
              <span class="font-spec-numeral font-semibold">${formatINR(it.totalPrice ?? ((it.price || it.unitPrice || totalNum) * (it.qty || it.quantity || 1)))}</span>
            </div>
          `).join('')}
          <div class="flex justify-between p-2.5 border-t border-surface-container bg-surface-container-low/40 text-on-surface-variant">
            <span>Items Subtotal</span>
            <span class="font-spec-numeral">${formatINR(subtotalNum)}</span>
          </div>
          ${discountNum > 0 ? `
          <div class="flex justify-between p-2.5 border-t border-surface-container bg-surface-container-low/40 text-[#266b4e]">
            <span>Discount (${esc(ord.couponCode || 'Applied')})</span>
            <span class="font-spec-numeral">-${formatINR(discountNum)}</span>
          </div>
          ` : ''}
          <div class="flex justify-between p-2.5 border-t border-surface-container bg-surface-container-low/40 ${shippingFeeNum === 0 ? 'text-[#266b4e]' : 'text-primary'}">
            <span>Delivery Charges (${shippingFeeNum === 0 ? 'Free Delivery' : esc(ord.courier || 'Express Insured Shipping')})</span>
            <span class="font-spec-numeral font-semibold">${shippingFeeNum === 0 ? 'FREE (₹0.00)' : formatINR(shippingFeeNum)}</span>
          </div>
          ${historicalGstAmt > 0 ? `
          <div class="flex justify-between p-2.5 border-t border-surface-container bg-surface-container-low/50 text-on-surface-variant">
            <span>Recorded Tax Component (Inclusive)</span>
            <span class="font-spec-numeral">₹${historicalGstAmt.toFixed(2)}</span>
          </div>
          ` : ''}
          <div class="flex justify-between p-2.5 border-t border-[#e4e0d8] bg-surface-container-low font-bold text-sm">
            <span>Total Paid (${esc(ord.paymentMethod || 'UPI Instant')})</span>
            <span class="font-spec-numeral text-secondary">${formatINR(totalNum)}</span>
          </div>
        </div>
        <p class="text-[10.5px] text-on-surface-variant italic">All product prices are inclusive of applicable GST under Indian retail tax invoicing rules.</p>
        <p class="text-[11px] text-on-surface-variant">Shipped to: <strong>${esc(ord.customerName || 'Verified Buyer')}</strong> — ${esc(ord.address || 'Guwahati, Assam 781001')} (${esc(ord.courier || 'DTDC Express')})</p>
      </div>
    `;
    modal.classList.remove('hidden');
    syncBodyModalLock();
  };

  window.handleReorder = function (orderId) {
    const ord = Store.getOrders().find(o => o.orderId === orderId);
    if (!ord || !ord.items) return;
    const catalog = Store.getProducts();
    ord.items.forEach(it => {
      const match = catalog.find(p => p.id === it.productId || p.name === it.name || p.shortName === it.name) || catalog[0];
      if (match) {
        Store.addToCart({
          productId: match.id,
          sku: match.sku,
          name: match.name,
          variantLabel: it.variantLabel || (match.variants && match.variants[0] ? match.variants[0].label : 'Standard Edition'),
          color: it.color,
          shape: it.shape,
          size: it.size,
          price: it.price || match.price,
          regularPrice: match.regularPrice,
          qty: it.qty || 1,
          image: match.image
        });
      }
    });
    updateGlobalBadges();
    window.showToast(`Reordered #${orderId} Items to Bag!`);
    window.navigateTo('cart');
  };

  // Helpers for Checkout Form Validation & Draft Persistence
  function persistCurrentCheckoutDraft() {
    if (typeof document === 'undefined' || !Store || typeof Store.saveCheckoutDraft !== 'function') return;
    const name = document.getElementById('chk-name')?.value || '';
    const phone = document.getElementById('chk-phone')?.value || '';
    const address = document.getElementById('chk-address')?.value || '';
    const city = document.getElementById('chk-city')?.value || '';
    const pincode = document.getElementById('chk-pincode')?.value || '';
    const paymentMethod = document.getElementById('chk-payment')?.value || 'UPI Instant (GPay / PhonePe)';
    const giftWrap = false;
    Store.saveCheckoutDraft({ name, phone, address, city, pincode, paymentMethod, giftWrap });
  }

  function clearCheckoutFieldError(inputId, errId) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) {
      if (typeof input.removeAttribute === 'function') {
        input.removeAttribute('aria-invalid');
      }
      if (input.classList && typeof input.classList.remove === 'function') {
        input.classList.remove('border-[#9e3322]', 'focus:border-[#9e3322]', 'focus:ring-[#9e3322]');
        input.classList.add('border-[#e4e0d8]');
      }
    }
    if (err) {
      err.textContent = '';
      if (err.classList && typeof err.classList.add === 'function') {
        err.classList.add('hidden');
      }
    }
  }

  function setCheckoutFieldError(inputId, errId, message) {
    const input = document.getElementById(inputId);
    const err = document.getElementById(errId);
    if (input) {
      if (typeof input.setAttribute === 'function') {
        input.setAttribute('aria-invalid', 'true');
      }
      if (input.classList && typeof input.classList.add === 'function') {
        input.classList.remove('border-[#e4e0d8]');
        input.classList.add('border-[#9e3322]');
      }
    }
    if (err) {
      err.textContent = message;
      if (err.classList && typeof err.classList.remove === 'function') {
        err.classList.remove('hidden');
      }
    }
  }

  // Checkout Modal (Step 2: Collect Delivery Address & Confirm Payment after Sign-In)
  window.openCheckoutModal = function (opts = {}) {
    if (isAccountSuspendedActive) {
      window.renderSuspensionLockoutScreen(suspendedUserEmail);
      return;
    }
    const isTest = (typeof global !== 'undefined' && (global.__VK_TEST_ENV__ || global.__VK_TEST_FIXTURES__)) ||
                   (typeof window !== 'undefined' && (window.__VK_TEST_ENV__ || window.__VK_TEST_FIXTURES__));
    if (!isTest && Store && typeof Store.verifyCheckoutProducts === 'function') {
      Store.verifyCheckoutProducts().catch(() => {});
    }

    const isStudioCheckout = (opts && opts.mode === 'custom_studio') || (AppState.checkoutMode === 'custom_studio' && Boolean(AppState.checkoutStudioRequest));
    const studioReq = isStudioCheckout ? ((opts && opts.studioRequest) || AppState.checkoutStudioRequest) : null;
    const isBuyNow = !isStudioCheckout && ((opts && opts.mode === 'buy_now') || (AppState.checkoutMode === 'buy_now' && Boolean(AppState.buyNowItem)));
    if (isStudioCheckout && studioReq) {
      AppState.checkoutMode = 'custom_studio';
      AppState.checkoutStudioRequest = studioReq;
      AppState.buyNowItem = null;
    } else if (!isBuyNow) {
      AppState.checkoutMode = 'cart';
      AppState.buyNowItem = null;
      AppState.checkoutStudioRequest = null;
    }

    let summary;
    if (isStudioCheckout && studioReq) {
      const studioUnitPrice = Math.max(0, Number(studioReq.quotedPrice || 0) > 0 ? Number(studioReq.quotedPrice) : Number(studioReq.pieceSnapshot?.basePrice || 0));
      const shippingFee = studioUnitPrice >= 999 ? 0 : 99;
      summary = {
        itemsCount: 1,
        subtotal: studioUnitPrice,
        discount: 0,
        shippingFee,
        payable: studioUnitPrice + shippingFee,
        hasOutOfStock: false,
        cart: [{
          productId: studioReq.pieceId || `studio_${studioReq.id}`,
          name: studioReq.pieceSnapshot?.title || 'Custom Studio Commission',
          qty: 1,
          price: studioUnitPrice
        }]
      };
    } else {
      summary = isBuyNow
        ? Store.getCartSummary([AppState.buyNowItem])
        : Store.getCartSummary();
    }

    if (summary.itemsCount === 0) {
      window.showToast(isBuyNow ? 'Item Unavailable for Instant Checkout' : 'Your Bag is Empty');
      return;
    }

    if (summary.hasOutOfStock) {
      window.showToast('Out-of-Stock Items in Bag', 'Please remove out-of-stock items to continue to checkout.');
      return;
    }

    if (typeof Store.isAuthenticated === 'function' && !Store.isAuthenticated()) {
      window.openCloudflareAuthModal(true);
      return;
    }

    const auth = (typeof Store.getAuthSession === 'function' && Store.getAuthSession()) || {};
    const profile = Store.getPatronProfile();
    const draft = (typeof Store.getCheckoutDraft === 'function' && Store.getCheckoutDraft()) || {};

    const nameEl = document.getElementById('chk-name');
    const phoneEl = document.getElementById('chk-phone');
    const addrEl = document.getElementById('chk-address');
    const cityEl = document.getElementById('chk-city');
    const pinEl = document.getElementById('chk-pincode');
    const payEl = document.getElementById('chk-payment');

    // Clear previous inline errors
    clearCheckoutFieldError('chk-name', 'chk-name-err');
    clearCheckoutFieldError('chk-phone', 'chk-phone-err');
    clearCheckoutFieldError('chk-address', 'chk-address-err');
    clearCheckoutFieldError('chk-city', 'chk-city-err');
    clearCheckoutFieldError('chk-pincode', 'chk-pincode-err');

    // 1. Authoritative Account Section Address takes strict priority over any stale cached draft
    const accountAddr = (auth.address || profile.defaultAddress || profile.address || (studioReq && studioReq.shippingAddress) || '').trim();
    const accountPin = (auth.pincode || profile.pincode || (studioReq && studioReq.pincode) || '').trim();
    const accountName = (auth.name && auth.name !== 'Vistāra Studio Guest' ? auth.name : '') || 
                        (profile.name && profile.name !== 'Vistāra Studio Guest' ? profile.name : '') ||
                        (studioReq && studioReq.customerName) || '';
    const accountPhone = (auth.phone || profile.phone || (studioReq && studioReq.phone) || '').trim();

    // If account has an address saved in the account section, it strictly takes precedence over any draft cache
    const resolvedAddr = accountAddr || draft.address || '';
    const pinMatch = resolvedAddr.match(/\b([1-9][0-9]{5})\b/);
    const resolvedPin = accountPin || (accountAddr && pinMatch ? pinMatch[1] : '') || draft.pincode || (pinMatch ? pinMatch[1] : '') || '';
    const resolvedName = accountName || draft.name || '';
    const resolvedPhone = accountPhone || draft.phone || '';
    const resolvedCity = (auth.city || profile.city || draft.city || '').trim();

    if (typeof window.__vkOpenReactCheckoutSheet !== 'function' && typeof window.__vkLoadCheckoutSheet === 'function') {
      window.__vkLoadCheckoutSheet().then(() => {
        if (typeof window.__vkOpenReactCheckoutSheet === 'function') {
          const shipLabel = summary.shippingFee > 0 ? `Delivery ${formatINR(summary.shippingFee)}` : 'Free delivery';
          const itemsLine = `${summary.itemsCount} ${summary.itemsCount === 1 ? 'item' : 'items'} · ${shipLabel}`;
          const showEditPersonalization = Boolean(isBuyNow && AppState.buyNowItem && Array.isArray(AppState.buyNowItem.personalization) && AppState.buyNowItem.personalization.length > 0);
          window.__vkEditCheckoutPersonalization = () => {
            const pendingBuyNow = AppState.buyNowItem;
            window.closeModalById('checkout-modal');
            AppState.buyNowItem = pendingBuyNow;
            AppState.checkoutMode = 'buy_now';
            const prod = Store.getProductById(pendingBuyNow?.productId);
            if (prod) window.openCustomOrderModal(prod, pendingBuyNow);
          };
          window.__vkOpenReactCheckoutSheet({
            title: 'Confirm delivery',
            subtitle: isStudioCheckout
              ? `${studioReq?.pieceSnapshot?.title || 'Custom Commission'} (${studioReq?.requestNumber || ''})`
              : 'Check your address before paying',
            itemsLine,
            payableFormatted: formatINR(summary.payable),
            name: resolvedName,
            phone: resolvedPhone,
            address: resolvedAddr,
            city: resolvedCity,
            pincode: resolvedPin,
            showEditPersonalization
          });
          if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackInitiateCheckout === 'function') {
            window.VistaraAnalytics.trackInitiateCheckout(summary);
          }
        } else if (typeof window.showToast === 'function') {
          window.showToast('Checkout Unavailable', 'Please try again in a moment.');
        }
      }).catch((err) => {
        console.error('Lazy checkout load failed:', err);
        if (typeof window.showToast === 'function') {
          window.showToast('Unable to Open Checkout', 'Please check your connection and tap Checkout again.');
        }
      });
      return;
    }

    if (typeof window.__vkOpenReactCheckoutSheet === 'function') {
      const shipLabel = summary.shippingFee > 0 ? `Delivery ${formatINR(summary.shippingFee)}` : 'Free delivery';
      const itemsLine = `${summary.itemsCount} ${summary.itemsCount === 1 ? 'item' : 'items'} · ${shipLabel}`;
      const showEditPersonalization = Boolean(isBuyNow && AppState.buyNowItem && Array.isArray(AppState.buyNowItem.personalization) && AppState.buyNowItem.personalization.length > 0);
      window.__vkEditCheckoutPersonalization = () => {
        const pendingBuyNow = AppState.buyNowItem;
        window.closeModalById('checkout-modal');
        AppState.buyNowItem = pendingBuyNow;
        AppState.checkoutMode = 'buy_now';
        const prod = Store.getProductById(pendingBuyNow?.productId);
        if (prod) window.openCustomOrderModal(prod, pendingBuyNow);
      };
      window.__vkOpenReactCheckoutSheet({
        title: 'Confirm delivery',
        subtitle: isStudioCheckout
          ? `${studioReq?.pieceSnapshot?.title || 'Custom Commission'} (${studioReq?.requestNumber || ''})`
          : 'Check your address before paying',
        itemsLine,
        payableFormatted: formatINR(summary.payable),
        name: resolvedName,
        phone: resolvedPhone,
        address: resolvedAddr,
        city: resolvedCity,
        pincode: resolvedPin,
        showEditPersonalization
      });
      if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackInitiateCheckout === 'function') {
        window.VistaraAnalytics.trackInitiateCheckout(summary);
      }
      return;
    }

    if (nameEl) nameEl.value = resolvedName;
    if (phoneEl) phoneEl.value = resolvedPhone;
    if (addrEl) {
      addrEl.value = resolvedAddr;
    }
    if (cityEl) cityEl.value = resolvedCity;
    if (pinEl) pinEl.value = resolvedPin;
    if (payEl && draft.paymentMethod) payEl.value = draft.paymentMethod;

    // Attach real-time input listeners to persist draft and clear errors as customer types
    [
      { inputId: 'chk-name', errId: 'chk-name-err' },
      { inputId: 'chk-phone', errId: 'chk-phone-err' },
      { inputId: 'chk-address', errId: 'chk-address-err' },
      { inputId: 'chk-city', errId: 'chk-city-err' },
      { inputId: 'chk-pincode', errId: 'chk-pincode-err' }
    ].forEach(({ inputId, errId }) => {
      const el = document.getElementById(inputId);
      if (el && !el.dataset.draftBound) {
        el.dataset.draftBound = 'true';
        el.addEventListener('input', () => {
          clearCheckoutFieldError(inputId, errId);
          if (inputId === 'chk-address' && typeof window.syncAutoGrowTextarea === 'function') {
            window.syncAutoGrowTextarea(el);
          }
          persistCurrentCheckoutDraft();
        });
      }
    });

    if (payEl && !payEl.dataset.draftBound) {
      payEl.dataset.draftBound = 'true';
      payEl.addEventListener('change', persistCurrentCheckoutDraft);
    }

    const modal = document.getElementById('checkout-modal');
    const titleEl = document.getElementById('checkout-modal-title');
    const subtitleEl = document.getElementById('checkout-modal-subtitle');
    if (titleEl) {
      titleEl.textContent = 'Confirm delivery';
    }
    if (subtitleEl) {
      subtitleEl.textContent = isStudioCheckout
        ? `${studioReq?.pieceSnapshot?.title || 'Custom Commission'} (${studioReq?.requestNumber || ''})`
        : 'Check your address before paying';
      const existingBackBtn = document.getElementById('checkout-edit-personalization-btn');
      if (existingBackBtn) existingBackBtn.remove();
      if (isBuyNow && AppState.buyNowItem && Array.isArray(AppState.buyNowItem.personalization) && AppState.buyNowItem.personalization.length > 0) {
        const backBtn = document.createElement('button');
        backBtn.id = 'checkout-edit-personalization-btn';
        backBtn.type = 'button';
        backBtn.className = 'mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#9e3322] hover:underline cursor-pointer';
        backBtn.textContent = '← Edit Personalization';
        backBtn.onclick = () => {
          const pendingBuyNow = AppState.buyNowItem;
          window.closeModalById('checkout-modal');
          AppState.buyNowItem = pendingBuyNow;
          AppState.checkoutMode = 'buy_now';
          const prod = Store.getProductById(pendingBuyNow?.productId);
          if (prod) window.openCustomOrderModal(prod, pendingBuyNow);
        };
        subtitleEl.insertAdjacentElement('afterend', backBtn);
      }
    }
    const amountEl = document.getElementById('checkout-modal-payable');
    if (amountEl) amountEl.textContent = formatINR(summary.payable);
    const submitBtnText = document.getElementById('checkout-submit-btn-text');
    if (submitBtnText) submitBtnText.textContent = `Pay ${formatINR(summary.payable)}`;
    const itemsCountEl = document.getElementById('checkout-modal-items-count');
    if (itemsCountEl) {
      const shipLabel = summary.shippingFee > 0 ? `Delivery ${formatINR(summary.shippingFee)}` : 'Free delivery';
      itemsCountEl.textContent = `${summary.itemsCount} ${summary.itemsCount === 1 ? 'item' : 'items'} · ${shipLabel}`;
    }

    const prevOpener = (typeof document !== 'undefined' && document.activeElement && document.activeElement !== document.body)
      ? document.activeElement
      : null;

    if (modal) modal.classList.remove('hidden');

    if (typeof window !== 'undefined') {
      const formEl = document.getElementById('checkout-form');
      const scrollBody = document.getElementById('checkout-scroll-body');
      const footerEl = document.getElementById('checkout-footer');
      const privacyEl = document.getElementById('checkout-footer-privacy');
      const itemsLineEl = document.getElementById('checkout-modal-items-count');

      const ensureFieldVisible = (targetEl) => {
        if (!scrollBody || !targetEl || !scrollBody.contains(targetEl)) return;
        const group = targetEl.closest('.vk-chk-group') || targetEl;
        const bodyRect = scrollBody.getBoundingClientRect();
        const groupRect = group.getBoundingClientRect();
        if (groupRect.top < bodyRect.top + 8) {
          scrollBody.scrollTop += groupRect.top - (bodyRect.top + 8);
        } else if (groupRect.bottom > bodyRect.bottom - 8) {
          scrollBody.scrollTop += groupRect.bottom - (bodyRect.bottom - 8);
        }
      };
      window.__vkEnsureCheckoutFieldVisible = ensureFieldVisible;

      const syncCheckoutViewport = () => {
        if (!modal || modal.classList.contains('hidden') || !formEl) return;
        const isMobile = window.innerWidth < 640;
        const vv = window.visualViewport;
        if (isMobile) {
          const availH = vv ? Math.max(240, Math.round(vv.height)) : window.innerHeight;
          const offsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
          modal.style.top = `${offsetTop}px`;
          modal.style.height = `${availH}px`;
          modal.style.bottom = 'auto';
          formEl.style.maxHeight = `${availH}px`;

          const isKbOpen = Boolean(vv && vv.height < window.innerHeight * 0.78);
          if (itemsLineEl) itemsLineEl.classList.toggle('hidden', isKbOpen);
          if (privacyEl) privacyEl.classList.toggle('hidden', isKbOpen);

          if (footerEl && scrollBody) {
            const needInlineFooter = isKbOpen && availH < 430;
            if (needInlineFooter && footerEl.parentElement !== scrollBody) {
              footerEl.classList.remove('border-t', 'border-gray-100', 'px-4');
              footerEl.classList.add('pt-2');
              scrollBody.appendChild(footerEl);
            } else if (!needInlineFooter && footerEl.parentElement !== formEl) {
              footerEl.classList.add('border-t', 'border-gray-100', 'px-4');
              footerEl.classList.remove('pt-2');
              formEl.appendChild(footerEl);
            }
          }
        } else {
          modal.style.top = '';
          modal.style.height = '';
          modal.style.bottom = '';
          formEl.style.maxHeight = '';
          if (itemsLineEl) itemsLineEl.classList.remove('hidden');
          if (privacyEl) privacyEl.classList.remove('hidden');
          if (footerEl && formEl && footerEl.parentElement !== formEl) {
            footerEl.classList.add('border-t', 'border-gray-100', 'px-4');
            footerEl.classList.remove('pt-2');
            formEl.appendChild(footerEl);
          }
        }
        const activeEl = document.activeElement;
        if (activeEl && scrollBody && scrollBody.contains(activeEl)) {
          requestAnimationFrame(() => ensureFieldVisible(activeEl));
        }
      };

      const onFocusIn = (ev) => {
        const target = ev?.target;
        if (!target || !scrollBody || !scrollBody.contains(target)) return;
        setTimeout(() => {
          syncCheckoutViewport();
          ensureFieldVisible(target);
        }, 60);
      };

      if (window.__vkCleanupCheckoutSheet) {
        window.__vkCleanupCheckoutSheet({ skipFocusRestore: true });
      }
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncCheckoutViewport);
        window.visualViewport.addEventListener('scroll', syncCheckoutViewport);
      }
      window.addEventListener('resize', syncCheckoutViewport);
      if (scrollBody) scrollBody.addEventListener('focusin', onFocusIn);

      window.__vkCleanupCheckoutSheet = (cleanOpts = {}) => {
        if (window.visualViewport) {
          window.visualViewport.removeEventListener('resize', syncCheckoutViewport);
          window.visualViewport.removeEventListener('scroll', syncCheckoutViewport);
        }
        window.removeEventListener('resize', syncCheckoutViewport);
        if (scrollBody) scrollBody.removeEventListener('focusin', onFocusIn);
        if (modal) {
          modal.style.top = '';
          modal.style.height = '';
          modal.style.bottom = '';
        }
        if (formEl) formEl.style.maxHeight = '';
        if (itemsLineEl) itemsLineEl.classList.remove('hidden');
        if (privacyEl) privacyEl.classList.remove('hidden');
        if (footerEl && formEl && footerEl.parentElement !== formEl) {
          footerEl.classList.add('border-t', 'border-gray-100', 'px-4');
          footerEl.classList.remove('pt-2');
          formEl.appendChild(footerEl);
        }
        if (!cleanOpts.skipFocusRestore && prevOpener && typeof prevOpener.focus === 'function' && document.contains(prevOpener)) {
          try { prevOpener.focus(); } catch (_e) {}
        }
      };

      syncCheckoutViewport();
    }
    if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackInitiateCheckout === 'function') {
      window.VistaraAnalytics.trackInitiateCheckout(summary);
    }
    syncBodyModalLock();
  };

  let activePaymentTimeoutId = null;
  let isPaymentSubmissionPending = false;
  let lastCheckoutSubmissionPayload = null;

  window.clearActivePaymentTimeout = function () {
    if (activePaymentTimeoutId) {
      clearTimeout(activePaymentTimeoutId);
      activePaymentTimeoutId = null;
    }
    const timeoutBox = document.getElementById('pay-timeout-actions');
    if (timeoutBox) timeoutBox.classList.add('hidden');
  };

  window.startVerificationTimeout = function (ms = 30000) {
    window.clearActivePaymentTimeout();
    const timeoutBox = document.getElementById('pay-timeout-actions');
    const statusEl = document.getElementById('pay-proc-status');
    activePaymentTimeoutId = setTimeout(() => {
      if (isPaymentSubmissionPending && timeoutBox) {
        timeoutBox.classList.remove('hidden');
        if (statusEl) {
          statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-[#9e3322] animate-ping"></span><span class="text-[#9e3322]">Gateway Response Delayed</span>';
        }
      }
    }, ms);
  };

  function showPersistentCheckoutBanner(kind, title, message, actions = []) {
    const form = document.getElementById('checkout-form');
    if (!form) return;
    let banner = document.getElementById('checkout-payment-error-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'checkout-payment-error-banner';
      banner.setAttribute('role', 'alert');
      const submitAnchor = form.querySelector('button[type="submit"]');
      if (submitAnchor && submitAnchor.parentNode) {
        submitAnchor.parentNode.insertBefore(banner, submitAnchor);
      } else {
        form.prepend(banner);
      }
    }
    const isWarn = kind === 'cancelled' || kind === 'pending';
    banner.className = isWarn
      ? 'mb-2.5 p-3 rounded-xl bg-[#fdf6f3] border border-[#e8d8b8] text-primary text-xs flex flex-col gap-2'
      : 'mb-2.5 p-3 rounded-xl bg-[#fdf6f3] border border-[#f5c2b7] text-[#9e3322] text-xs flex flex-col gap-2';
    banner.innerHTML = `
      <div class="font-bold leading-snug">${esc(title)}</div>
      <p class="text-[11px] leading-relaxed text-primary/85">${esc(message)}</p>
      ${actions.length ? `
        <div class="flex flex-wrap items-center gap-2 pt-0.5">
          ${actions.map(a => `<button type="button" onclick="${a.onclick}" class="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${a.primary ? 'bg-primary text-white hover:bg-primary-container' : 'bg-white border border-[#e4e0d8] text-primary hover:border-primary'}">${esc(a.label)}</button>`).join('')}
        </div>
      ` : ''}
    `;
    banner.classList.remove('hidden');
  }

  window.submitCheckoutOrder = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (isPaymentSubmissionPending) return;

    const modal = document.getElementById('checkout-modal');
    const submitBtn = modal ? modal.querySelector('button[type="submit"]') : null;

    if (typeof Store.isAuthenticated === 'function' && !Store.isAuthenticated()) {
      if (modal) modal.classList.add('hidden');
      syncBodyModalLock();
      window.openCloudflareAuthModal(true);
      return;
    }

    const auth = (typeof Store.getAuthSession === 'function' && Store.getAuthSession()) || {};
    const profile = Store.getPatronProfile();
    const chkNameEl = document.getElementById('chk-name');
    const chkPhoneEl = document.getElementById('chk-phone');
    const chkAddressEl = document.getElementById('chk-address');
    const chkCityEl = document.getElementById('chk-city');
    const chkPinEl = document.getElementById('chk-pincode');
    let name = chkNameEl ? chkNameEl.value.trim() : (auth.name || profile.name || '');
    let phone = chkPhoneEl ? chkPhoneEl.value.trim() : (auth.phone || profile.phone || '');
    let address = chkAddressEl ? chkAddressEl.value.trim() : (auth.address || profile.defaultAddress || '');
    let city = chkCityEl ? chkCityEl.value.trim() : (auth.city || profile.city || '');
    let pincode = chkPinEl ? chkPinEl.value.trim() : (auth.pincode || profile.pincode || '');
    const paymentMethod = document.getElementById('chk-payment')?.value || 'UPI Instant (GPay / PhonePe)';
    const giftWrap = false;

    if (typeof window !== 'undefined' && window.ContentModeration) {
      name = window.ContentModeration.sanitizeRecipientName(name);
      address = window.ContentModeration.sanitizeDeliveryAddress(address);
    }

    // Validate inputs with accessible inline errors
    let hasError = false;
    let firstInvalidEl = null;

    if (!name || name.length < 2) {
      setCheckoutFieldError('chk-name', 'chk-name-err', 'Please enter recipient name (at least 2 letters)');
      hasError = true;
      if (!firstInvalidEl) firstInvalidEl = document.getElementById('chk-name');
    } else {
      clearCheckoutFieldError('chk-name', 'chk-name-err');
    }

    const phoneClean = phone.replace(/[\s\-\+]/g, '');
    const isPhoneValid = /^(91)?[6-9]\d{9}$/.test(phoneClean) || /^\d{10}$/.test(phoneClean);
    if (!phone || !isPhoneValid) {
      setCheckoutFieldError('chk-phone', 'chk-phone-err', 'Please enter a valid 10-digit mobile number');
      hasError = true;
      if (!firstInvalidEl) firstInvalidEl = document.getElementById('chk-phone');
    } else {
      clearCheckoutFieldError('chk-phone', 'chk-phone-err');
    }

    if (!address || address.length < 6) {
      setCheckoutFieldError('chk-address', 'chk-address-err', 'Please enter your street address and building/landmark');
      hasError = true;
      if (!firstInvalidEl) firstInvalidEl = document.getElementById('chk-address');
    } else {
      clearCheckoutFieldError('chk-address', 'chk-address-err');
    }

    if (!city || city.length < 2) {
      setCheckoutFieldError('chk-city', 'chk-city-err', 'Please enter your city or town');
      hasError = true;
      if (!firstInvalidEl) firstInvalidEl = document.getElementById('chk-city');
    } else {
      clearCheckoutFieldError('chk-city', 'chk-city-err');
    }

    if (!pincode || !/^[1-9][0-9]{5}$/.test(pincode)) {
      setCheckoutFieldError('chk-pincode', 'chk-pincode-err', 'Please enter a valid 6-digit Indian PIN code');
      hasError = true;
      if (!firstInvalidEl) firstInvalidEl = document.getElementById('chk-pincode');
    } else {
      clearCheckoutFieldError('chk-pincode', 'chk-pincode-err');
    }

    if (hasError) {
      persistCurrentCheckoutDraft();
      if (firstInvalidEl) {
        if (typeof window.__vkEnsureCheckoutFieldVisible === 'function') {
          window.__vkEnsureCheckoutFieldVisible(firstInvalidEl);
        }
        try { firstInvalidEl.focus({ preventScroll: true }); } catch (_e) { firstInvalidEl.focus(); }
      }
      window.showToast('Incomplete Address Details', 'Please correct the highlighted fields.');
      return;
    }

    // Persist draft & sync updated customer delivery address to DB immediately without delay
    persistCurrentCheckoutDraft();
    if (typeof Store.savePatronProfile === 'function') {
      const addressChanged = address !== (profile.defaultAddress || profile.address || '') ||
        city !== (profile.city || '') ||
        pincode !== (profile.pincode || '') ||
        name !== (profile.name || '') ||
        phone !== (profile.phone || '');
      if (addressChanged) {
        try {
          Store.savePatronProfile({ name, phone, defaultAddress: address, address, city, pincode });
        } catch (profErr) {
          console.warn('Address sync warning:', profErr);
        }
      }
    }
    const isStudioCheckout = AppState.checkoutMode === 'custom_studio' && Boolean(AppState.checkoutStudioRequest);
    const studioReq = isStudioCheckout ? AppState.checkoutStudioRequest : null;
    const isBuyNow = !isStudioCheckout && AppState.checkoutMode === 'buy_now' && Boolean(AppState.buyNowItem);
    const payload = {
      name,
      phone,
      email: (auth && auth.email) || (studioReq && studioReq.customerEmail) || profile.email || '',
      address,
      city,
      pincode,
      paymentMethod,
      giftWrap,
      isBuyNow,
      buyNowItem: isBuyNow ? AppState.buyNowItem : null,
      studioRequestId: studioReq ? studioReq.id : null,
      pieceId: studioReq ? studioReq.pieceId : null,
      pieceTitle: studioReq ? (studioReq.pieceSnapshot?.title || 'Custom Studio Commission') : null,
      studioPrice: studioReq ? (Number(studioReq.quotedPrice || 0) > 0 ? Number(studioReq.quotedPrice) : Number(studioReq.pieceSnapshot?.basePrice || 0)) : 0
    };
    lastCheckoutSubmissionPayload = payload;

    const prevPayErr = document.getElementById('checkout-payment-error-banner');
    if (prevPayErr) prevPayErr.classList.add('hidden');

    // Show Payment Processing State & disable submit to prevent duplicate submissions
    isPaymentSubmissionPending = true;
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
    }

    if (modal) modal.classList.add('hidden');
    const procModal = document.getElementById('payment-processing-modal');
    const timeoutBox = document.getElementById('pay-timeout-actions');
    const statusEl = document.getElementById('pay-proc-status');
    if (timeoutBox) timeoutBox.classList.add('hidden');
    if (statusEl) {
      statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-secondary animate-ping"></span><span>Verifying Order...</span>';
    }
    if (procModal) procModal.classList.remove('hidden');
    syncBodyModalLock();

    // Safety timeout for order preparation & gateway initialization (30 seconds)
    window.startVerificationTimeout(30000);

    try {
      const placeFn = (Store && typeof Store.placeOrderAsync === 'function')
        ? Store.placeOrderAsync.bind(Store)
        : async () => ({ success: false, message: 'Checkout service unavailable. Please refresh and try again.' });

      const res = await placeFn(payload);

      if (activePaymentTimeoutId) {
        clearTimeout(activePaymentTimeoutId);
        activePaymentTimeoutId = null;
      }
      isPaymentSubmissionPending = false;

      // Close processing modal
      if (procModal) procModal.classList.add('hidden');
      syncBodyModalLock();

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
      }

      if (res.success) {
        AppState.checkoutMode = 'cart';
        AppState.buyNowItem = null;
        AppState.checkoutStudioRequest = null;
        if (modal) modal.classList.add('hidden');
        if (procModal) procModal.classList.add('hidden');
        if (typeof window.closeModalById === 'function') {
          window.closeModalById('checkout-modal');
        }
        syncBodyModalLock();

        if (typeof window !== 'undefined' && window.VistaraAnalytics && typeof window.VistaraAnalytics.trackPurchase === 'function') {
          window.VistaraAnalytics.trackPurchase(res.order);
        }
        if (Store && typeof Store.clearCheckoutDraft === 'function') {
          Store.clearCheckoutDraft();
        }
        updateGlobalBadges();

        if (res.isOfflineBackup || !res.order || !(res.order.orderNumber || res.order.orderId)) {
          AppState.justConfirmedOrderId = null;
          window.navigateTo('orders');
        } else {
          const canonicalNum = res.order.orderNumber || res.order.orderId;
          AppState.confirmedOrderId = canonicalNum;
          window.location.hash = `#/order-confirmed/${encodeURIComponent(canonicalNum)}`;
          handleRouteChange(true);
        }
      } else if (res.paymentVerified && !res.orderCreated) {
        if (modal) modal.classList.add('hidden');
        syncBodyModalLock();
        AppState.confirmedOrderId = res.razorpayOrderId || res.orderId || '';
        AppState.orderReconcilePending = true;
        window.location.hash = `#/order-confirmed/${encodeURIComponent(AppState.confirmedOrderId || 'pending')}?reconciling=1`;
        handleRouteChange(true);
      } else if (res.paymentFailed) {
        AppState.paymentFailureReason = res.message || 'Your payment failed at the gateway. No order was placed and your bag items remain saved.';
        if (typeof window.closeModalById === 'function') {
          window.closeModalById('checkout-modal', { skipFocusRestore: true });
        } else if (modal) {
          modal.classList.add('hidden');
        }
        syncBodyModalLock();
        window.location.hash = '#/payment-failed';
        handleRouteChange(true);
      } else if (res.cancelled) {
        if (modal) modal.classList.remove('hidden');
        syncBodyModalLock();
        showPersistentCheckoutBanner(
          'cancelled',
          'Payment cancelled',
          'Payment was cancelled before completion. Your bag items and address remain saved.',
          [{ label: 'Resume Payment', primary: true, onclick: "document.getElementById('checkout-submit-btn')?.click()" }]
        );
      } else if (res.pending || res.status === 'pending') {
        if (modal) modal.classList.remove('hidden');
        syncBodyModalLock();
        showPersistentCheckoutBanner(
          'pending',
          'Payment pending confirmation',
          res.message || 'Your bank or gateway has not confirmed the payment yet. Check your orders before trying again.',
          [{ label: 'Check Order Status', primary: true, onclick: "window.closeModalById('checkout-modal'); window.navigateTo('orders');" }]
        );
      } else if (res.requiresAuth) {
        if (modal) modal.classList.remove('hidden');
        syncBodyModalLock();
        window.openCloudflareAuthModal(true);
      } else {
        if (modal) modal.classList.remove('hidden');
        syncBodyModalLock();
        showPersistentCheckoutBanner(
          'error',
          'Order could not be finalized',
          res.message || 'Please review your delivery details and try again. Your bag and address remain saved.',
          [{ label: 'Try Again', primary: true, onclick: "document.getElementById('checkout-submit-btn')?.click()" }]
        );
      }
    } catch (_err) {
      if (activePaymentTimeoutId) {
        clearTimeout(activePaymentTimeoutId);
        activePaymentTimeoutId = null;
      }
      isPaymentSubmissionPending = false;
      if (procModal) procModal.classList.add('hidden');
      if (modal) modal.classList.remove('hidden');
    if (typeof window !== 'undefined' && window.visualViewport) {
      const formEl = document.getElementById('checkout-form');
      const syncViewportHeight = () => {
        if (!formEl || !modal || modal.classList.contains('hidden')) return;
        const h = Math.max(260, Math.round(window.visualViewport.height - 16));
        formEl.style.maxHeight = `${h}px`;
      };
      syncViewportHeight();
      if (!window.__vkCheckoutViewportBound) {
        window.__vkCheckoutViewportBound = true;
        window.visualViewport.addEventListener('resize', syncViewportHeight);
      }
    }
      syncBodyModalLock();
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
      }
      window.showToast('Payment / Network Issue', 'We could not complete your transaction right now. Your cart & draft address are safely preserved.');
    }
  };

  window.retryPaymentSubmission = function () {
    if (lastCheckoutSubmissionPayload) {
      const timeoutBox = document.getElementById('pay-timeout-actions');
      if (timeoutBox) timeoutBox.classList.add('hidden');
      const statusEl = document.getElementById('pay-proc-status');
      if (statusEl) {
        statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-secondary animate-ping"></span><span>Re-attempting Edge Verification...</span>';
      }
      isPaymentSubmissionPending = false;
      window.submitCheckoutOrder(new Event('submit'));
    } else {
      window.cancelPaymentSubmission();
      window.openCheckoutModal();
    }
  };

  window.cancelPaymentSubmission = function () {
    if (activePaymentTimeoutId) {
      clearTimeout(activePaymentTimeoutId);
      activePaymentTimeoutId = null;
    }
    isPaymentSubmissionPending = false;
    const procModal = document.getElementById('payment-processing-modal');
    if (procModal) procModal.classList.add('hidden');
    const modal = document.getElementById('checkout-modal');
    if (modal) {
      modal.classList.remove('hidden');
      const submitBtn = modal.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
      }
    }
    syncBodyModalLock();
    window.showToast('Payment Cancelled', 'Your bag items and address entries are preserved.');
  };

  // Network Offline / Online Monitor with Retry and Auto-Recovery
  let wasNetworkOffline = false;

  function showOfflineBanner() {
    const banner = document.getElementById('offline-atelier-banner');
    if (!banner) return;
    banner.classList.remove('hidden');
    requestAnimationFrame(() => {
      banner.classList.remove('is-hidden');
    });
  }

  function hideOfflineBanner() {
    const banner = document.getElementById('offline-atelier-banner');
    if (!banner) return;
    banner.classList.add('is-hidden');
    setTimeout(() => {
      if (banner.classList.contains('is-hidden')) {
        banner.classList.add('hidden');
      }
    }, 400);
  }

  window.dismissOfflineBanner = function () {
    hideOfflineBanner();
  };

  window.retryConnection = async function () {
    const btn = document.getElementById('offline-retry-btn');
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="material-symbols-outlined text-sm animate-spin" aria-hidden="true">sync</span><span>Checking...</span>';
    }

    let isConnected = typeof navigator !== 'undefined' ? navigator.onLine : true;
    if (isConnected && typeof window !== 'undefined' && typeof fetch === 'function') {
      try {
        await fetch(window.location.origin + '/?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
        isConnected = true;
      } catch (_e) {
        if (!navigator.onLine) isConnected = false;
      }
    }

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origHtml || '<span class="material-symbols-outlined text-sm" aria-hidden="true">refresh</span><span>Retry Connection</span>';
    }

    if (isConnected) {
      hideOfflineBanner();
      wasNetworkOffline = false;
      window.showToast('Connection Restored', 'Back online. Syncing your cart with the server.');
      if (Store && typeof Store.syncPendingEdgeState === 'function') {
        Store.syncPendingEdgeState();
      }
    } else {
      window.showToast('Still Offline', 'Internet connection not detected yet. Operating in local resilient cache mode.');
    }
  };

  function initNetworkMonitor() {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      wasNetworkOffline = true;
      showOfflineBanner();
      window.showToast('Offline Mode', 'Changes saved locally. Bag will sync once reconnected.', {
        type: 'offline',
        icon: 'wifi_off',
        duration: 3500
      });
    };

    const handleOnline = () => {
      hideOfflineBanner();
      if (wasNetworkOffline) {
        wasNetworkOffline = false;
        window.showToast('Back Online', 'Reconnected. Your cart and orders are up to date.', {
          type: 'online',
          icon: 'wifi',
          duration: 3000
        });
        if (Store && typeof Store.syncPendingEdgeState === 'function') {
          Store.syncPendingEdgeState();
        }
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      handleOffline();
    }
  }
  window.initNetworkMonitor = initNetworkMonitor;

  // Programmatic Bridge Live Catalog / Social Drop Helper (Zero owner/admin UI strings)
  window.simulateExternalStudioPush = function () {
    const newId = 'ram-lotus-drop-' + Math.floor(100 + Math.random() * 899);
    Store.receiveStudioPush({
      type: 'STUDIO_LIVE_DROP',
      summary: `Limited Edition "Rose-Gold Anniversary Lotus Clock (${newId})" + New Reel`,
      product: {
        id: newId,
        sku: 'RAM-LOTUS-' + Math.floor(10 + Math.random() * 89),
        name: '24K Rose-Gold Preserved Lotus & Pearl Wall Clock (Atelier Edition)',
        shortName: 'Rose-Gold Lotus Clock',
        subtitle: 'Limited Atelier Edition • Real Preserved Pink Lotus in 3:1 Crystal Resin',
        category: 'keepsakes',
        subCategory: 'floral_preservation',
        relatedCategories: ['casting', 'deep_pour'],
        badge: 'Limited Edition',
        price: 3499,
        regularPrice: 4299,
        unitPriceLabel: '16" Brass Sweep',
        ratio: '3:1',
        viscosity: 'low',
        pourDepth: '20mm',
        cureTime: '24h',
        potLife: '45m',
        rating: 0,
        reviewsCount: 0,
        inStock: true,
        isCustomizable: true,
        image: Store.IMAGES.jewelryBezel,
        gallery: [Store.IMAGES.jewelryBezel, Store.IMAGES.floralCube, Store.IMAGES.coasterSet, Store.IMAGES.geodeCanvas],
        variants: [
          { id: 'lotus-16', label: '16" Lotus Keepsake Clock', desc: 'Silent sweep brass hands + real preserved lotus', price: 3499, regularPrice: 4299, unitPrice: '16 inch', popular: true }
        ],
        specs: {
          mixRatioWeight: '3 : 1 Optical Cast',
          mixRatioVolume: '2.6 : 1',
          workingPotLife: '45 Minutes',
          demoldDuration: '24 Hours',
          fullGlassCure: '72 Hours',
          dynamicViscosity: '650 mPa·s',
          maxDepth: '20mm',
          hardness: '83D',
          uvStability: 'HALS 5+ Yrs'
        }
      },
      socialPost: {
        id: 'post-studio-' + Date.now(),
        handle: '@resin.art.memories',
        authorName: 'Resin Art Memories Atelier',
        avatar: Store.IMAGES.avatarPatron,
        location: 'Guwahati Preservation Lab',
        timeAgo: 'Just now',
        tag: 'BridalVarmala',
        badge: 'New Reel',
        image: Store.IMAGES.jewelryBezel,
        caption: '✨ NEW ATELIER EDITION: Just finished curing this 24K Rose-Gold Lotus & Bridal Pearl keepsake clock! Available immediately in our catalogue.',
        likes: 128,
        saved: false,
        liked: true,
        productId: newId,
        comments: []
      }
    });
    renderActiveView();
    window.showToast('New Edition Live!', 'Rose-Gold Lotus Clock added to catalog');
  };

  window.simulateExternalAdminPush = window.simulateExternalStudioPush;

  // Subscribe to StorefrontBridge programmatic events so external cross-tab / postMessage updates re-render live
  if (Store && typeof Store.subscribe === 'function') {
    Store.subscribe((event) => {
      if (event === 'coupons_updated') {
        if (AppState.currentRoute === 'cart') {
          renderActiveView({ preserveScroll: true, resetScroll: false });
        }
        updateGlobalBadges();
      } else if (event === 'studio_push_received' || event === 'admin_push_received' || event === 'catalog_reset') {
        renderActiveView({ preserveScroll: true, resetScroll: false });
        updateGlobalBadges();
      }
    });
  }

  // Vistāra Krafts Splash Screen Removed (No-op shims for compatibility)
  window.dismissVkSplash = function () {};
  window.replayVkSplash = function () {};

  // Digital Personal Data Protection (DPDP) Act 2023 Controller Functions
  window.openDpdpModal = function (tab) {
    ['dpdp-notice-modal', 'dpdp-preferences-modal', 'dpdp-grievance-modal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });

    const targetId = tab === 'preferences' ? 'dpdp-preferences-modal' :
                     tab === 'grievance' ? 'dpdp-grievance-modal' : 'dpdp-notice-modal';
    const modal = document.getElementById(targetId);
    if (!modal) return;

    if (tab === 'preferences') {
      const consent = ResinStore.getDpdpConsent();
      const analyticsEl = document.getElementById('dpdp-pref-analytics');
      const marketingEl = document.getElementById('dpdp-pref-marketing');
      const ageEl = document.getElementById('dpdp-pref-age');
      if (analyticsEl) analyticsEl.checked = Boolean(consent.categories && consent.categories.analyticsSession);
      if (marketingEl) marketingEl.checked = Boolean(consent.categories && consent.categories.marketingPromos);
      if (ageEl) ageEl.checked = Boolean(consent.age18PlusVerified);
    }

    if (tab === 'grievance') {
      window.populateDpdpGrievanceForm();
      window.renderDpdpTickets();
    }

    modal.classList.remove('hidden');
    syncBodyModalLock();
  };

  window.acceptAllCookies = function () {
    ResinStore.acceptAllCookies();
    if (window.VistaraAnalytics && typeof window.VistaraAnalytics.setConsent === 'function') {
      window.VistaraAnalytics.setConsent('all');
    }
    const banner = document.getElementById('dpdp-consent-banner');
    if (banner) banner.classList.add('hidden');
    window.showToast('Preferences Saved', 'All cookies accepted. Full atelier experience and analytics enabled.');
  };

  window.acceptEssentialCookies = function () {
    ResinStore.acceptEssentialCookies();
    if (window.VistaraAnalytics && typeof window.VistaraAnalytics.setConsent === 'function') {
      window.VistaraAnalytics.setConsent('essential');
    }
    const banner = document.getElementById('dpdp-consent-banner');
    if (banner) banner.classList.add('hidden');
    window.showToast('Essential Cookies Only', 'Advertising & analytics disabled. Cart, wishlist & auth remain active.');
  };

  window.acceptDpdpBanner = function (choice = 'all') {
    if (choice === 'essential') {
      window.acceptEssentialCookies();
    } else {
      window.acceptAllCookies();
    }
  };

  window.saveDpdpPreferencesForm = function (ev) {
    if (ev) ev.preventDefault();
    const analyticsEl = document.getElementById('dpdp-pref-analytics');
    const marketingEl = document.getElementById('dpdp-pref-marketing');
    const ageEl = document.getElementById('dpdp-pref-age');
    const isAnalytics = Boolean(analyticsEl ? analyticsEl.checked : true);

    ResinStore.saveDpdpConsent({
      choice: isAnalytics ? 'all' : 'essential',
      categories: {
        orderFulfillment: true,
        analyticsSession: isAnalytics,
        marketingPromos: Boolean(marketingEl ? marketingEl.checked : false)
      },
      age18PlusVerified: Boolean(ageEl ? ageEl.checked : true)
    });

    if (window.VistaraAnalytics && typeof window.VistaraAnalytics.setConsent === 'function') {
      window.VistaraAnalytics.setConsent(isAnalytics ? 'all' : 'essential');
    }

    window.closeModalById('dpdp-preferences-modal');
    const banner = document.getElementById('dpdp-consent-banner');
    if (banner) banner.classList.add('hidden');
    window.showToast('Preferences Saved', 'Privacy and cookie preferences updated.');
  };

  window.withdrawDpdpConsent = function () {
    ResinStore.acceptEssentialCookies();
    if (window.VistaraAnalytics && typeof window.VistaraAnalytics.setConsent === 'function') {
      window.VistaraAnalytics.setConsent('essential');
    }
    const analyticsEl = document.getElementById('dpdp-pref-analytics');
    const marketingEl = document.getElementById('dpdp-pref-marketing');
    if (analyticsEl) analyticsEl.checked = false;
    if (marketingEl) marketingEl.checked = false;

    window.closeModalById('dpdp-preferences-modal');
    window.showToast('Consents Withdrawn', 'Optional tracking & processing consents have been revoked.');
  };

  window.toggleDpdpNoticeLang = function (lang) {
    const enContainer = document.getElementById('dpdp-notice-content-en');
    const hiContainer = document.getElementById('dpdp-notice-content-hi');
    const enBtn = document.getElementById('dpdp-lang-en-btn');
    const hiBtn = document.getElementById('dpdp-lang-hi-btn');

    if (lang === 'hi') {
      if (enContainer) enContainer.classList.add('hidden');
      if (hiContainer) hiContainer.classList.remove('hidden');
      if (enBtn) {
        enBtn.className = 'min-h-[36px] px-3 rounded-lg bg-white border border-[#e4e0d8] text-primary hover:bg-surface-container text-[11px] font-bold cursor-pointer transition';
      }
      if (hiBtn) {
        hiBtn.className = 'min-h-[36px] px-3 rounded-lg bg-primary text-white text-[11px] font-bold cursor-pointer transition';
      }
    } else {
      if (hiContainer) hiContainer.classList.add('hidden');
      if (enContainer) enContainer.classList.remove('hidden');
      if (hiBtn) {
        hiBtn.className = 'min-h-[36px] px-3 rounded-lg bg-white border border-[#e4e0d8] text-primary hover:bg-surface-container text-[11px] font-bold cursor-pointer transition';
      }
      if (enBtn) {
        enBtn.className = 'min-h-[36px] px-3 rounded-lg bg-primary text-white text-[11px] font-bold cursor-pointer transition';
      }
    }
  };

  window.populateDpdpGrievanceForm = function () {
    const nameEl = document.getElementById('dpdp-req-name');
    const emailEl = document.getElementById('dpdp-req-email');
    const mobileEl = document.getElementById('dpdp-req-mobile');
    const orderIdEl = document.getElementById('dpdp-req-orderid');
    const authStatusBadge = document.getElementById('dpdp-auth-autofill-badge');

    const auth = (typeof ResinStore !== 'undefined' && ResinStore.getAuthSession) ? ResinStore.getAuthSession() : null;
    const profile = (typeof ResinStore !== 'undefined' && ResinStore.getPatronProfile) ? ResinStore.getPatronProfile() : {};
    const isAuth = Boolean(auth && auth.email);

    if (isAuth) {
      const curName = auth.name || profile.name || '';
      const curEmail = auth.email || profile.email || '';
      const curPhone = auth.phone || profile.phone || '';

      if (nameEl && !nameEl.value.trim()) nameEl.value = curName;
      if (emailEl && !emailEl.value.trim()) emailEl.value = curEmail;
      if (mobileEl && !mobileEl.value.trim()) mobileEl.value = curPhone;

      // Auto-populate latest order if available
      if (orderIdEl && !orderIdEl.value.trim()) {
        try {
          const orders = ResinStore.getOrders ? ResinStore.getOrders() : [];
          const userEmail = (curEmail || '').toLowerCase();
          const userOrders = orders.filter(o =>
            (o.customerEmail && o.customerEmail.toLowerCase() === userEmail) ||
            (o.customerPhone && o.customerPhone === curPhone)
          );
          const latestOrder = userOrders[0];
          if (latestOrder) {
            orderIdEl.value = latestOrder.orderNumber || latestOrder.orderId || latestOrder.id || '';
          }
        } catch (_e) {}
      }

      if (authStatusBadge) {
        authStatusBadge.classList.remove('hidden');
        authStatusBadge.innerHTML = `
          <div class="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center gap-1.5 truncate">
              <span class="material-symbols-outlined text-sm text-emerald-600 shrink-0" aria-hidden="true">verified_user</span>
              <span class="truncate">Verified Patron: <strong>${esc(curName || curEmail)}</strong> (${esc(curEmail)})</span>
            </div>
            <span class="text-[9.5px] uppercase font-bold tracking-wider bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded shrink-0">Auto-Filled</span>
          </div>
        `;
      }
    } else {
      if (authStatusBadge) {
        authStatusBadge.classList.add('hidden');
        authStatusBadge.innerHTML = '';
      }
    }
  };

  window.submitDpdpGrievanceForm = function (ev) {
    if (ev) ev.preventDefault();
    clearFormInlineErrors('dpdp-grievance-form');
    const typeEl = document.getElementById('dpdp-req-type');
    const nameEl = document.getElementById('dpdp-req-name');
    const emailEl = document.getElementById('dpdp-req-email');
    const mobileEl = document.getElementById('dpdp-req-mobile');
    const orderIdEl = document.getElementById('dpdp-req-orderid');
    const detailsEl = document.getElementById('dpdp-req-details');

    const fullName = nameEl?.value.trim() || '';
    const email = emailEl?.value.trim() || '';
    const details = detailsEl?.value.trim() || '';
    let dpdpErr = false;
    if (!fullName) {
      setInlineFieldError(nameEl, 'Enter your full name.');
      dpdpErr = true;
    }
    if (!email || !isValidEmailFormat(email)) {
      setInlineFieldError(emailEl, 'Enter a valid email address.');
      dpdpErr = true;
    }
    if (!details) {
      setInlineFieldError(detailsEl, 'Enter details for your request.');
      dpdpErr = true;
    }
    if (dpdpErr) return;

    const ticket = ResinStore.submitDpdpTicket({
      requestType: typeEl ? typeEl.value : 'Grievance Redressal',
      fullName: nameEl ? nameEl.value : '',
      email: emailEl ? emailEl.value : '',
      mobile: mobileEl ? mobileEl.value : '',
      orderId: orderIdEl ? orderIdEl.value : '',
      details: detailsEl ? detailsEl.value : ''
    });

    window.renderDpdpTickets();
    window.showToast('Grievance Ticket Raised', `Ticket ${ticket.ticketId} assigned (7-Day SLA)`);
    if (detailsEl) detailsEl.value = '';
    // Re-populate verified patron fields if authenticated
    window.populateDpdpGrievanceForm();
  };

  window.renderDpdpTickets = function () {
    const listEl = document.getElementById('dpdp-ticket-list');
    const slotEl = document.getElementById('dpdp-ticket-history-slot');
    if (!listEl || !slotEl) return;

    const tickets = ResinStore.getDpdpTickets();
    if (tickets.length === 0) {
      slotEl.classList.add('hidden');
      return;
    }

    slotEl.classList.remove('hidden');
    listEl.innerHTML = tickets.map(t => {
      const isResolved = t.status === 'resolved' || String(t.status).toLowerCase().includes('resolved');
      const isInProgress = t.status === 'in_progress' || String(t.status).toLowerCase().includes('progress');
      const badgeClass = isResolved
        ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
        : (isInProgress ? 'text-blue-800 bg-blue-50 border-blue-200' : 'text-amber-800 bg-amber-50 border-amber-200');
      const displayStatus = isResolved ? 'Resolved' : (isInProgress ? 'In Review' : (t.statusDisplay || t.status || 'Open (SLA 7d)'));

      return `
      <div class="p-3 rounded-xl bg-surface-container-low border border-[#e4e0d8] space-y-1">
        <div class="flex items-center justify-between gap-2">
          <span class="font-bold text-primary text-xs font-spec-numeral">${esc(t.ticketId)}</span>
          <span class="text-[10px] uppercase font-bold px-2 py-0.5 rounded border shrink-0 ${badgeClass}">${esc(displayStatus)}</span>
        </div>
        <p class="text-[11px] font-semibold text-primary truncate">${esc(t.requestType)}</p>
        <p class="text-[10px] text-on-surface-variant line-clamp-2">${esc(t.details)}</p>
        ${t.resolutionNotes ? `<p class="text-[10px] text-emerald-800 bg-emerald-50/70 p-1.5 rounded border border-emerald-200/60 mt-1"><strong>Atelier Resolution:</strong> ${esc(t.resolutionNotes)}</p>` : ''}
        <div class="text-[10px] text-on-surface-variant/80 pt-1 border-t border-surface-container flex items-center justify-between gap-2">
          <span>Submitted: ${esc(t.timestamp || (t.createdAtIso ? new Date(t.createdAtIso).toLocaleDateString() : 'Recent'))}</span>
          <span>DPO SLA: 7 Days</span>
        </div>
      </div>
      `;
    }).join('');
  };

  window.exportDpdpUserData = function () {
    const data = ResinStore.exportUserDataSummary();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vistara_krafts_dpdp_user_data_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    window.showToast('Data Export Complete', 'Downloaded your DPDP Act 2023 summary file.');
  };

  window.eraseDpdpUserData = function () {
    if (!confirm('DPDP Section 12 Deletion Confirmation:\nAre you sure you want to erase all your saved profile details, cart, and wishlist from this browser session?')) {
      return;
    }
    ResinStore.eraseUserData();
    window.closeModalById('dpdp-grievance-modal');
    const banner = document.getElementById('dpdp-consent-banner');
    if (banner) banner.classList.remove('hidden');
    window.showToast('Personal Data Erased', 'Your local session profile & saved items were cleared.');
  };

  // Global Escape key listener + Keyboard Tab Focus Trap inside active modals
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const splash = document.getElementById('vkSplashContainer');
      if (splash && !splash.classList.contains('splash-dismissed')) {
        window.dismissVkSplash();
        return;
      }
      if (typeof window.closeHeaderSearch === 'function') {
        window.closeHeaderSearch();
      }
      let closedAny = false;
      MODAL_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) {
          el.classList.add('hidden');
          closedAny = true;
        }
      });
      if (closedAny) syncBodyModalLock();
      return;
    }

    if (ev.key === 'Tab') {
      const openModalId = MODAL_IDS.find(id => {
        const el = document.getElementById(id);
        return el && !el.classList.contains('hidden');
      });
      if (!openModalId) return;
      const modalEl = document.getElementById(openModalId);
      if (!modalEl) return;
      const focusable = Array.from(
        modalEl.querySelectorAll(
          'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      );
      if (focusable.length === 0) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (ev.shiftKey) {
        if (document.activeElement === firstEl || !modalEl.contains(document.activeElement)) {
          ev.preventDefault();
          lastEl.focus({ preventScroll: true });
        }
      } else {
        if (document.activeElement === lastEl || !modalEl.contains(document.activeElement)) {
          ev.preventDefault();
          firstEl.focus({ preventScroll: true });
        }
      }
    }
  });

  // Global image fallback handler to prevent raw broken image icons
  document.addEventListener('error', (ev) => {
    const target = ev.target;
    if (target && target.tagName === 'IMG' && !target.dataset.fallbackApplied) {
      target.dataset.fallbackApplied = 'true';
      target.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23f4f0e8'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='serif' font-size='20' fill='%23002444'%3EVist%C4%81ra Krafts%3C/text%3E%3C/svg%3E";
    }
  }, true);

  // Dynamic Storefront Settings Applier
  window.applyStorefrontSettings = function (settings) {
    if (!settings || typeof settings !== 'object') return;

    const cleanBrandName = String(settings.storeName || 'Vistāra Krafts').replace(/\s+Studio$/i, '').trim() || 'Vistāra Krafts';

    // Header & Mobile Top Bar
    const headerName = document.getElementById('header-brand-name');
    const headerTagline = document.getElementById('header-brand-tagline');
    if (headerName && settings.storeName) headerName.textContent = cleanBrandName;
    if (headerTagline && settings.brandTagline) headerTagline.textContent = settings.brandTagline;

    // Drawer Menu
    const drawerName = document.getElementById('drawer-brand-name');
    const drawerTagline = document.getElementById('drawer-brand-tagline');
    const drawerInsta = document.getElementById('drawer-instagram-link');
    if (drawerName && settings.storeName) drawerName.textContent = cleanBrandName;
    if (drawerTagline && settings.brandTagline) drawerTagline.textContent = settings.brandTagline;
    if (drawerInsta && settings.instagramHandle) {
      const cleanHandle = settings.instagramHandle.replace(/^@/, '');
      drawerInsta.href = `https://www.instagram.com/${cleanHandle}?utm_source=qr`;
      drawerInsta.textContent = `instagram.com/${cleanHandle} →`;
    }

    // Footer
    const footerName = document.getElementById('footer-brand-name');
    const footerDesc = document.getElementById('footer-brand-description');
    const footerInsta = document.getElementById('footer-instagram-link');
    const footerHandle = document.getElementById('footer-instagram-handle');
    const footerEmail = document.getElementById('footer-support-email');
    const footerPhone = document.getElementById('footer-support-phone');

    if (footerName && settings.storeName) footerName.textContent = cleanBrandName;
    if (footerDesc && (settings.brandTagline || settings.storeName)) {
      footerDesc.textContent = `${cleanBrandName} (${settings.brandTagline || '@resin.art.memories'}) — India’s trusted wedding varmala and flower preservation studio, plus clear resin supplies.`;
    }
    if (settings.instagramHandle) {
      const cleanHandle = settings.instagramHandle.replace(/^@/, '');
      if (footerInsta) footerInsta.href = `https://www.instagram.com/${cleanHandle}?utm_source=qr`;
      if (footerHandle) footerHandle.textContent = `@${cleanHandle}`;
    }
    const resolvedEmail = settings.contactEmail || settings.supportEmail || settings.email || settings.support_email || settings.contact_email;
    const resolvedPhone = settings.contactPhone || settings.supportPhone || settings.phone || settings.support_phone || settings.contact_phone;

    if (footerEmail && resolvedEmail) {
      footerEmail.innerHTML = `Email: <a href="mailto:${esc(resolvedEmail)}" class="text-primary font-semibold hover:underline">${esc(resolvedEmail)}</a>`;
    }
    if (footerPhone && resolvedPhone) {
      const cleanPhone = resolvedPhone.replace(/\s+/g, '');
      footerPhone.innerHTML = `Phone: <a href="tel:${esc(cleanPhone)}" class="text-primary font-semibold hover:underline">${esc(resolvedPhone)}</a>`;
    }

    const drawerEmail = document.getElementById('drawer-support-email');
    const drawerPhone = document.getElementById('drawer-support-phone');
    if (drawerEmail && resolvedEmail) {
      drawerEmail.innerHTML = `Email: <a href="mailto:${esc(resolvedEmail)}" class="text-primary font-semibold hover:underline">${esc(resolvedEmail)}</a>`;
    }
    if (drawerPhone && resolvedPhone) {
      const cleanPhone = resolvedPhone.replace(/\s+/g, '');
      drawerPhone.innerHTML = `Phone: <a href="tel:${esc(cleanPhone)}" class="text-primary font-semibold hover:underline">${esc(resolvedPhone)}</a>`;
    }

    const threshold = settings.freeShippingThreshold != null ? Number(settings.freeShippingThreshold) : (typeof Store !== 'undefined' && typeof Store.getSettings === 'function' ? Number(Store.getSettings()?.freeShippingThreshold || 999) : 999);
    if (typeof Store !== 'undefined' && typeof Store.applyAnnouncementBar === 'function') {
      Store.applyAnnouncementBar(threshold);
    }

    const defaultCourier = settings.defaultCourier || (typeof Store !== 'undefined' && typeof Store.getSettings === 'function' ? Store.getSettings()?.defaultCourier : null) || 'DTDC Express';

    // 1. Dynamic Empty Cart Banner
    const cartEmptyCourier = document.getElementById('cart-empty-courier-name');
    const cartEmptyThreshold = document.getElementById('cart-empty-threshold');
    if (cartEmptyCourier) cartEmptyCourier.textContent = defaultCourier;
    if (cartEmptyThreshold) cartEmptyThreshold.textContent = Number(threshold).toLocaleString('en-IN');

    // 2. Dynamic Checkout DPDP Consent Notice
    const dpdpConsentEl = document.getElementById('chk-dpdp-consent-text');
    if (dpdpConsentEl) {
      dpdpConsentEl.textContent = `I consent to processing my address & contact for ${defaultCourier} delivery & order invoicing under the Digital Personal Data Protection (DPDP) Act 2023.`;
    }

    // 3. Dynamic Modal & Home Pincode Explainers
    const pincodeModalExplainer = document.getElementById('modal-pincode-explainer');
    if (pincodeModalExplainer) {
      pincodeModalExplainer.textContent = `Check ${defaultCourier} transit & 24-hour bridal floral pickup availability:`;
    }
    const homeDeliveryExplainer = document.getElementById('home-delivery-explainer');
    if (homeDeliveryExplainer) {
      homeDeliveryExplainer.textContent = `Check ${defaultCourier} transit days & 24h floral pickup across India:`;
    }

    // 4. Reconcile Cart summary & progression if cart is open or rendered
    if (typeof reconcileCartInvoiceDom === 'function' && typeof Store !== 'undefined' && typeof Store.getCartSummary === 'function') {
      try {
        reconcileCartInvoiceDom(Store.getCartSummary());
      } catch (_e) {}
    }

    // 5. Re-render Orders view if customer is currently viewing #orders
    if (AppState.currentRoute === 'orders') {
      const root = document.getElementById('app-view-root');
      if (root && typeof renderOrdersView === 'function') {
        root.innerHTML = renderOrdersView();
      }
    }
  };

  let pendingRecoverySession = null;
  let pendingRecoveryResumeFn = null;

  window.closeAccountDeletionModal = function () {
    const modal = document.getElementById('account-deletion-confirm-modal');
    if (modal) modal.remove();
    if (typeof syncBodyModalLock === 'function') syncBodyModalLock();
  };

  window.openAccountDeletionModal = function () {
    if (typeof document === 'undefined') return;
    window.closeAccountDeletionModal();
    const modal = document.createElement('div');
    modal.id = 'account-deletion-confirm-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'acc-del-modal-title');
    modal.className = 'fixed inset-0 z-[90] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="w-full max-w-md bg-white rounded-2xl border border-[#e4e0d8] shadow-2xl p-5 sm:p-6 space-y-4">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-xl bg-red-50 text-[#9e3322] flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-xl" aria-hidden="true">warning</span>
          </div>
          <div>
            <h3 id="acc-del-modal-title" class="text-base font-bold text-gray-900">Request Account Deletion</h3>
            <p class="text-xs text-gray-500 mt-0.5">Please review what happens when you delete your account:</p>
          </div>
        </div>
        <ul class="space-y-2 text-xs sm:text-[13px] text-gray-700 bg-[#faf8f5] p-3.5 rounded-xl border border-[#eee9de] list-disc pl-6">
          <li><strong>The account will be permanently deleted after 90 days.</strong></li>
          <li><strong>You can restore your account within this period</strong> by signing back in before the 90-day countdown ends.</li>
          <li><strong>Our support team will contact you regarding your request.</strong></li>
        </ul>
        <p class="text-[11.5px] text-gray-500">
          Confirming will immediately start your 90-day countdown, end all active sessions, and sign you out.
        </p>
        <div id="acc-del-modal-error" class="hidden p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"></div>
        <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button type="button" onclick="window.closeAccountDeletionModal()" class="min-h-[42px] px-4 py-2 rounded-xl border border-[#d1d1d6] text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer">
            Cancel
          </button>
          <button id="confirm-account-deletion-btn" type="button" onclick="window.submitAccountDeletionRequest()" class="min-h-[42px] px-4 py-2 rounded-xl bg-[#9e3322] hover:bg-[#7d2618] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-sm" aria-hidden="true">delete_forever</span>
            <span>Confirm Account Deletion</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.submitAccountDeletionRequest = async function () {
    const btn = document.getElementById('confirm-account-deletion-btn');
    const errEl = document.getElementById('acc-del-modal-error');
    if (errEl) errEl.classList.add('hidden');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting Request...';
    }

    try {
      const sb = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
        ? window.VistaraSupabase.getClient()
        : null;
      if (!sb || typeof sb.rpc !== 'function') {
        throw new Error('Authentication service is unavailable. Please try again.');
      }

      const { data, error } = await sb.rpc('request_account_deletion');
      if (error || !data || data.success === false) {
        throw new Error((error && error.message) || (data && data.error) || 'Could not submit account deletion request.');
      }

      try {
        await sb.auth.signOut({ scope: 'global' });
      } catch (_signOutErr) {
        try { await sb.auth.signOut(); } catch (_e) {}
      }
      if (Store && typeof Store.logoutPatron === 'function') {
        Store.logoutPatron();
      }
      window.closeAccountDeletionModal();
      if (typeof updateGlobalBadges === 'function') updateGlobalBadges();
      window.navigateTo('home');
      if (typeof window.showToast === 'function') {
        window.showToast(
          'Account Deletion Scheduled',
          `Your 90-day countdown has started (${data.remaining_days || 90} days to restore). You have been signed out.`
        );
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = (err && err.message) || 'Could not register deletion request. Please try again.';
        errEl.classList.remove('hidden');
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Confirm Account Deletion';
      }
    }
  };

  window.openAccountRecoveryModal = function (statusData, session, resumeFn) {
    if (typeof document === 'undefined') return;
    pendingRecoverySession = session;
    pendingRecoveryResumeFn = resumeFn;

    const existing = document.getElementById('account-recovery-modal');
    if (existing) existing.remove();

    const remainingDays = Math.max(0, Number(statusData?.remaining_days ?? 0));
    const scheduledStr = statusData?.scheduled_deletion_at
      ? new Date(statusData.scheduled_deletion_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : '';

    const modal = document.createElement('div');
    modal.id = 'account-recovery-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'acc-rec-modal-title');
    modal.className = 'fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4';
    modal.innerHTML = `
      <div class="w-full max-w-md bg-white rounded-2xl border border-[#e4e0d8] shadow-2xl p-5 sm:p-6 space-y-4">
        <div class="flex items-start gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-50 text-[#8a611c] flex items-center justify-center shrink-0">
            <span class="material-symbols-outlined text-xl" aria-hidden="true">restore_from_trash</span>
          </div>
          <div>
            <h3 id="acc-rec-modal-title" class="text-base font-bold text-gray-900">Restore your account?</h3>
            <p class="text-xs text-gray-600 mt-1 leading-relaxed">
              Your account is scheduled for permanent deletion. You can restore your account before the remaining recovery period ends.
            </p>
          </div>
        </div>
        <div class="p-3.5 rounded-xl bg-[#fcf8ef] border border-[#e8d8b8] flex items-center justify-between gap-2">
          <div>
            <span class="text-[10.5px] uppercase tracking-wider font-bold text-[#8a611c] block">Remaining Recovery Period</span>
            ${scheduledStr ? `<span class="text-[11px] text-gray-600">Scheduled deletion: ${esc(scheduledStr)}</span>` : ''}
          </div>
          <span id="acc-rec-remaining-days" class="px-3 py-1 rounded-full bg-[#8a611c] text-white text-xs font-bold shrink-0">
            ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} left
          </span>
        </div>
        <div id="acc-rec-modal-error" class="hidden p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium"></div>
        <div class="flex flex-col gap-2 pt-1">
          <button id="restore-account-btn" type="button" onclick="window.confirmRestoreAccount()" class="min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-primary hover:bg-[#06244c] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs">
            <span class="material-symbols-outlined text-base" aria-hidden="true">check_circle</span>
            <span>Restore My Account</span>
          </button>
          <button id="continue-deletion-btn" type="button" onclick="window.continueWithAccountDeletion()" class="min-h-[42px] w-full px-4 py-2 rounded-xl border border-[#d1d1d6] hover:bg-red-50 hover:border-red-200 text-gray-700 hover:text-[#9e3322] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <span>Continue with Account Deletion</span>
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  };

  window.confirmRestoreAccount = async function () {
    const btn = document.getElementById('restore-account-btn');
    const errEl = document.getElementById('acc-rec-modal-error');
    if (errEl) errEl.classList.add('hidden');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Restoring Account...';
    }
    try {
      const sb = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
        ? window.VistaraSupabase.getClient()
        : null;
      if (!sb || typeof sb.rpc !== 'function') throw new Error('Authentication service unavailable.');

      // Fallback safeguard: ensure Supabase JWT session is active before calling restore_deleted_account
      if (sb.auth && typeof sb.auth.getSession === 'function') {
        const { data: sessData } = await sb.auth.getSession();
        if ((!sessData || !sessData.session) && pendingRecoverySession?.access_token && pendingRecoverySession?.refresh_token && typeof sb.auth.setSession === 'function') {
          await sb.auth.setSession({
            access_token: pendingRecoverySession.access_token,
            refresh_token: pendingRecoverySession.refresh_token
          });
        }
      }

      const { data, error } = await sb.rpc('restore_deleted_account');
      if (error || !data || data.success === false) {
        throw new Error((error && error.message) || (data && data.error) || 'Could not restore account.');
      }

      const modal = document.getElementById('account-recovery-modal');
      if (modal) modal.remove();
      const session = pendingRecoverySession;
      const resumeFn = pendingRecoveryResumeFn;
      pendingRecoverySession = null;
      pendingRecoveryResumeFn = null;

      if (typeof window.showToast === 'function') {
        window.showToast('Account Restored ✨', 'Your deletion request has been cancelled and full access is restored.');
      }
      if (typeof resumeFn === 'function' && session) {
        await resumeFn(session);
      }
    } catch (err) {
      if (errEl) {
        errEl.textContent = (err && err.message) || 'Failed to restore account.';
        errEl.classList.remove('hidden');
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Restore My Account';
      }
    }
  };

  window.continueWithAccountDeletion = async function () {
    const modal = document.getElementById('account-recovery-modal');
    if (modal) modal.remove();
    pendingRecoverySession = null;
    pendingRecoveryResumeFn = null;
    try {
      const sb = window.VistaraSupabase && typeof window.VistaraSupabase.getClient === 'function'
        ? window.VistaraSupabase.getClient()
        : null;
      if (sb && sb.auth) await sb.auth.signOut();
    } catch (_e) {}
    if (Store && typeof Store.logoutPatron === 'function') {
      Store.logoutPatron();
    }
    if (typeof updateGlobalBadges === 'function') updateGlobalBadges();
    if (typeof renderActiveView === 'function') renderActiveView();
    if (typeof window.showToast === 'function') {
      window.showToast('Deletion Remains Scheduled', 'Your account remains scheduled for deletion. You have been signed out.');
    }
  };

  // Initialize Supabase Auth Session listener (for Google OAuth redirects and active sessions)
  function initSupabaseAuthListener() {
    try {
      const currentHash = window.location.hash || '#/home';
    if (!currentHash.includes('access_token=') && !currentHash.includes('error=')) {
      try { sessionStorage.setItem('vk_route_before_auth', currentHash); } catch (_e) {}
    }

    const sb = window.VistaraSupabase?.getClient?.() || (typeof window.supabase !== 'undefined' ? window.supabase : null);
      if (!sb || !sb.auth) return;

      // 1. Detect OAuth return error or cancellation in query string or hash
      const urlParams = new URLSearchParams(window.location.search);
      const hashString = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
      const hashParams = new URLSearchParams(hashString);

      const oauthErrorDesc = urlParams.get('error_description') || hashParams.get('error_description');
      const oauthErrorCode = urlParams.get('error_code') || hashParams.get('error_code');
      const oauthError = urlParams.get('error') || hashParams.get('error');

      if (oauthError || oauthErrorDesc) {
        console.warn('[Vistāra Auth] OAuth callback error detected:', { error: oauthError, description: oauthErrorDesc });
        const isExpiredOtp = String(oauthErrorDesc || oauthErrorCode || '').toLowerCase().includes('expired') ||
                             String(oauthErrorDesc || '').toLowerCase().includes('link is invalid') ||
                             oauthErrorCode === 'otp_expired';
        const isCancel = String(oauthErrorDesc || oauthError || '').toLowerCase().includes('denied') ||
                         String(oauthErrorDesc || oauthError || '').toLowerCase().includes('cancel');
        const userMsg = isExpiredOtp
          ? 'Your email verification link expired. Please enter the 6-digit verification code sent to your email to complete registration.'
          : (isCancel
              ? 'Google sign-in was cancelled. You can sign in anytime using Google or your email.'
              : (oauthErrorDesc || 'Sign-in could not be completed. Please try again.'));

        const errEl = document.getElementById('cf-auth-error');
        if (errEl) {
          errEl.textContent = userMsg;
          errEl.classList.remove('hidden');
        }
        if (typeof window.showToast === 'function') {
          window.showToast(isExpiredOtp ? 'Verification Link Notice' : 'Sign-In Notice', userMsg);
        }

        if (isExpiredOtp) {
          setTimeout(() => {
            if (typeof window.openCloudflareAuthModal === 'function') {
              window.openCloudflareAuthModal();
            }
          }, 200);
        }

        try {
          const cleanSearch = window.location.search.replace(/[?&]error[^&]*/g, '').replace(/^&/, '?');
          const cleanHash = window.location.hash.replace(/[#&]error[^&]*/g, '').replace(/^&/, '#');
          window.history.replaceState(null, document.title, window.location.pathname + cleanSearch + cleanHash);
        } catch (_e) {}
      }

      const hasAuthHash = window.location.hash && (window.location.hash.includes('access_token=') || window.location.hash.includes('error_description='));

      const completePatronLogin = async (session) => {
        if (!session || !session.user || !session.user.email) return;
        const u = session.user;

        // Strict account suspension check on session processing
        if (window.VistaraSupabase && typeof window.VistaraSupabase.fetchProfile === 'function') {
          try {
            const profile = await window.VistaraSupabase.fetchProfile(u.id);
            if (profile && (profile.is_blocked || profile.status === 'blocked')) {
              window.triggerAccountSuspension(u.email, profile.blocked_reason);
              return;
            }
          } catch (_e) {}
        }

        const currentPatron = typeof Store.getAuthSession === 'function' ? Store.getAuthSession() : (typeof Store.getPatronSession === 'function' ? Store.getPatronSession() : null);
        if (!currentPatron || currentPatron.email !== u.email) {
          let fullName = u.user_metadata?.full_name || u.user_metadata?.name || '';
          let phone = u.user_metadata?.phone || '';
          let address = '';
          let pincode = '';
          let memberTier = 'Verified Vistāra Patron';
          let loyaltyPoints = 250;

          let wishlist = [];
          if (window.VistaraSupabase && typeof window.VistaraSupabase.fetchProfile === 'function') {
            try {
              const profile = await window.VistaraSupabase.fetchProfile(u.id);
              if (profile) {
                if (profile.is_blocked || profile.status === 'blocked') {
                  window.triggerAccountSuspension(u.email, profile.blocked_reason);
                  return;
                }
                if (profile.full_name) fullName = profile.full_name;
                if (profile.phone) phone = profile.phone;
                if (profile.address) address = profile.address;
                if (profile.pincode) pincode = profile.pincode;
                if (profile.member_tier) memberTier = profile.member_tier;
                if (profile.loyalty_points) loyaltyPoints = profile.loyalty_points;
                if (Array.isArray(profile.wishlist)) wishlist = profile.wishlist;
              }
            } catch (_e) {}
          }

          if (!fullName) {
            fullName = u.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
          }

          const avatar = u.user_metadata?.avatar_url || u.user_metadata?.picture || '';
          Store.loginPatron({
            provider: u.app_metadata?.provider === 'google' ? 'google' : 'email',
            mode: 'signin',
            email: u.email,
            name: fullName,
            phone,
            address,
            pincode,
            avatar,
            userId: u.id,
            memberTier,
            loyaltyPoints,
            wishlist
          });

          if (typeof Store.syncOrdersFromSupabase === 'function') {
            try { Store.syncOrdersFromSupabase(); } catch (_e) {}
          }

          // Dispatch welcome email via Resend for Google patron if not yet received (server enforces strict database idempotency)
          if (session.access_token && u.app_metadata?.provider === 'google') {
            fetch('/api/send-welcome-email', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`
              }
            }).then(r => r.json()).then(resData => {
              if (resData && resData.success && !resData.already_sent) {
                console.log('[Vistāra Email] Google registration welcome email dispatched via Resend (ID:', resData.id, ')');
              }
            }).catch(() => {});
          }

          if (typeof window.showToast === 'function') {
            window.showToast('Welcome! ✨', `Signed in as ${fullName}`);
          }
          if (typeof window.finishLoginAndNavigate === 'function') {
            window.finishLoginAndNavigate({ name: fullName, email: u.email });
          } else {
            if (typeof updateGlobalBadges === 'function') updateGlobalBadges();
            if (typeof renderActiveView === 'function') renderActiveView();
            document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
            if (typeof syncBodyModalLock === 'function') syncBodyModalLock();
          }
        }
        if (hasAuthHash || (window.location.search && window.location.search.includes('code='))) {
          try {
            const cleanSearch = window.location.search.replace(/[?&]code=[^&]*/g, '').replace(/^&/, '?');
            const targetHash = window.location.hash && !window.location.hash.includes('access_token=') && !window.location.hash.includes('error=') ? window.location.hash : '#/home';
            window.history.replaceState(null, document.title, window.location.pathname + cleanSearch + targetHash);
          } catch (_e) {}
        }
      };

      const processSupabaseSession = async (session) => {
        if (!session || !session.user || !session.user.email) return;
        if (isSubmittingEmailAuth) return;
        // Check server-authoritative 90-day deletion status BEFORE granting normal account access
        try {
          if (typeof sb.rpc === 'function') {
            const { data: delStatus } = await sb.rpc('get_account_deletion_status');
            if (delStatus && delStatus.status === 'pending_deletion') {
              // Keep Supabase JWT alive so the user can tap "Restore My Account" without losing auth.uid()
              if (Store && typeof Store.logoutPatron === 'function') {
                Store.logoutPatron({ keepSupabaseSession: true });
              }
              document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
              window.openAccountRecoveryModal(delStatus, session, completePatronLogin);
              return;
            }
            if (delStatus && delStatus.status === 'expired_pending_cleanup') {
              try { await sb.auth.signOut(); } catch (_e) {}
              if (Store && typeof Store.logoutPatron === 'function') Store.logoutPatron();
              if (typeof window.showToast === 'function') {
                window.showToast('Recovery Period Expired', 'Your 90-day recovery window has ended and your account is being permanently removed.');
              }
              return;
            }
          }
        } catch (_delCheckErr) {}

        await completePatronLogin(session);
      };

      let isClearingStaleAuth = false;
      const clearStaleSupabaseAuth = async (reason, sbClient) => {
        if (isClearingStaleAuth) return;
        isClearingStaleAuth = true;
        try {
          const wasAuthenticated = Boolean(Store && typeof Store.isAuthenticated === 'function' && Store.isAuthenticated());
          if (wasAuthenticated && typeof Store.logoutPatron === 'function') {
            Store.logoutPatron({ keepSupabaseSession: true });
          }
          if (sbClient && sbClient.auth && typeof sbClient.auth.signOut === 'function') {
            try {
              await sbClient.auth.signOut({ scope: 'local' });
            } catch (_localSignOutErr) {}
          }
          if (wasAuthenticated) {
            if (typeof updateGlobalBadges === 'function') updateGlobalBadges();
            if (typeof renderActiveView === 'function') renderActiveView({ preserveScroll: true });
          }
          console.info('[Vistāra Auth] Reconciled signed-out state:', reason);
        } finally {
          isClearingStaleAuth = false;
        }
      };

      const verifySupabaseSessionActive = async (sbClient) => {
        if (!sbClient || !sbClient.auth || typeof sbClient.auth.getUser !== 'function') return true;
        try {
          const { data, error } = await sbClient.auth.getUser();
          if (error) {
            const msg = String(error.message || error.code || '');
            const status = Number(error.status || 0);
            const isAuthRejection =
              status === 401 ||
              status === 403 ||
              /session_not_found|user_not_found|invalid jwt|jwt expired|invalid claim|bad_jwt|session from session_id claim/i.test(msg);
            if (isAuthRejection) {
              await clearStaleSupabaseAuth('server_session_revoked', sbClient);
              return false;
            }
            return true;
          }
          if (!data || !data.user) {
            await clearStaleSupabaseAuth('missing_server_user', sbClient);
            return false;
          }
          return true;
        } catch (_verifyErr) {
          return true;
        }
      };

      if (typeof sb.auth.getSession === 'function') {
        sb.auth.getSession().then(async ({ data, error }) => {
          if (data && data.session) {
            await processSupabaseSession(data.session);
            await verifySupabaseSessionActive(sb);
          } else if ((error || !data || !data.session) && Store && typeof Store.isAuthenticated === 'function' && Store.isAuthenticated()) {
            await clearStaleSupabaseAuth('missing_supabase_session', sb);
          }
        }).catch(err => console.warn('[Vistāra Auth] getSession error:', err));
      }

      if (typeof sb.auth.onAuthStateChange === 'function') {
        sb.auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
            if (session) processSupabaseSession(session);
          } else if (event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !session)) {
            clearStaleSupabaseAuth(event, sb);
          }
        });

        let lastVisibilityVerifyAt = 0;
        const reconcileOnReturn = async () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
          if (!Store || typeof Store.isAuthenticated !== 'function' || !Store.isAuthenticated()) return;
          const now = Date.now();
          if (now - lastVisibilityVerifyAt < 15000) return;
          lastVisibilityVerifyAt = now;
          try {
            if (typeof sb.auth.getSession === 'function') {
              const { data } = await sb.auth.getSession();
              if (!data || !data.session) {
                await clearStaleSupabaseAuth('visibility_missing_session', sb);
                return;
              }
            }
            await verifySupabaseSessionActive(sb);
          } catch (_reconcileErr) {}
        };
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('visibilitychange', reconcileOnReturn);
        }
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('focus', reconcileOnReturn);
        }

        // Realtime security guard: instantly lock out active user if administrator suspends their account
        try {
          if (typeof sb.channel === 'function') {
            sb.channel('realtime:customer_block_guard')
              .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles' }, (payload) => {
                const current = typeof Store.getAuthSession === 'function' ? Store.getAuthSession() : (typeof Store.getPatronSession === 'function' ? Store.getPatronSession() : null);
                if (current && payload && payload.new) {
                  const isTarget = (payload.new.id && payload.new.id === current.userId) || (payload.new.email && payload.new.email.toLowerCase() === (current.email || '').toLowerCase());
                  if (isTarget && (payload.new.is_blocked || payload.new.status === 'blocked')) {
                    window.triggerAccountSuspension(current.email, payload.new.blocked_reason);
                  }
                }
              })
              .subscribe();
          }
        } catch (_e) {}
      }
    } catch (e) {
      console.warn('[Vistāra Auth] initSupabaseAuthListener error:', e);
    }
  }

  function enforceCatalogScrollTop() {
    const forceTop = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('vk_force_scroll_top') === 'true';
    if (forceTop) {
      try {
        sessionStorage.removeItem('vk_force_scroll_top');
        sessionStorage.removeItem('vk_catalog_scrollY');
        sessionStorage.removeItem('vk_last_viewed_product_id');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          if (document.documentElement) document.documentElement.scrollTop = 0;
          if (document.body) document.body.scrollTop = 0;
        }
      } catch (_e) {
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
      }
    }
  }

  // Robust Application Boot Controller
  function bootApplication() {
    // Purge any legacy mock user accounts or test keys from localStorage
    try {
      localStorage.removeItem('ram_vk_cf_users_v2');
      localStorage.removeItem('vk_mock_users');
    } catch (_e) {}

    // Only override browser scrollRestoration for catalog back-navigation or explicit catalog reload;
    // preserve native scroll position on refresh for Bag, Orders, Home, and PDP.
    try {
      if (typeof window !== 'undefined' && window.history && 'scrollRestoration' in window.history) {
        const hasCatalogState = Boolean(window.history.state && window.history.state.vkCatalogPlace);
        window.history.scrollRestoration = hasCatalogState ? 'manual' : 'auto';
      }
    } catch (_e) {}

    // On browser refresh of the catalogue, clear any saved history place and start at the top
    let isPageReload = false;
    try {
      if (typeof performance !== 'undefined') {
        const navEntries = typeof performance.getEntriesByType === 'function' ? performance.getEntriesByType('navigation') : null;
        if (navEntries && navEntries[0]) {
          isPageReload = navEntries[0].type === 'reload';
        } else if (performance.navigation) {
          isPageReload = performance.navigation.type === 1;
        }
      }
    } catch (_e) {}
    if (isPageReload && parseHash().route === 'catalog') {
      clearCatalogHistoryPlace();
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
      } catch (_e) {
        if (typeof window !== 'undefined') window.scrollTo(0, 0);
      }
    }
    try {
      initNetworkMonitor();
    } catch (_e) {
      console.warn('Network monitor init:', _e);
    }

    try {
      initSupabaseAuthListener();
    } catch (_e) {
      console.warn('Supabase auth init:', _e);
    }

    // Reconcile external Razorpay / bank redirect return parameters (must verify with server first)
    try {
      if (typeof window !== 'undefined' && window.location) {
        const searchParams = new URLSearchParams(window.location.search);
        const rzpPayId = searchParams.get('razorpay_payment_id') || searchParams.get('payment_id');
        const rzpOrdId = searchParams.get('razorpay_order_id') || searchParams.get('order_id');
        const rzpSig = searchParams.get('razorpay_signature') || '';
        if (rzpPayId) {
          const cleanUrl = window.location.pathname + (window.location.hash || '#/home');
          if (window.history && typeof window.history.replaceState === 'function') {
            window.history.replaceState({}, document.title, cleanUrl);
          }
          if (rzpOrdId && rzpSig) {
            fetch('/api/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: rzpOrdId,
                razorpay_payment_id: rzpPayId,
                razorpay_signature: rzpSig
              })
            }).then(r => r.json().catch(() => ({}))).then(vData => {
              if (vData && vData.success && vData.verified && vData.status === 'paid') {
                const cid = vData.orderNumber || vData.order_number || vData.orderId || (vData.order && (vData.order.order_number || vData.order.orderNumber)) || '';
                if (Store && typeof Store.clearCart === 'function') Store.clearCart();
                if (Store && typeof Store.clearCheckoutDraft === 'function') Store.clearCheckoutDraft();
                if (Store && typeof Store.syncOrdersFromSupabase === 'function') Store.syncOrdersFromSupabase({ force: true });
                if (cid) {
                  AppState.confirmedOrderId = cid;
                  window.location.hash = `#/order-confirmed/${encodeURIComponent(cid)}`;
                } else {
                  AppState.confirmedOrderId = rzpOrdId || '';
                  window.location.hash = `#/order-confirmed/${encodeURIComponent(rzpOrdId || 'pending')}?reconciling=1`;
                }
                handleRouteChange(true);
              } else {
                window.openCheckoutModal();
                showPersistentCheckoutBanner(
                  'failed',
                  'Payment not confirmed',
                  (vData && vData.error) || 'Payment verification failed. Your bag items have been preserved.',
                  [{ label: 'Try Again', primary: true, onclick: "document.getElementById('checkout-submit-btn')?.click()" }]
                );
              }
            }).catch(() => {
              window.location.hash = `#/order-confirmed/${encodeURIComponent(rzpOrdId || 'pending')}?reconciling=1`;
              handleRouteChange(true);
            });
          } else {
            window.showToast('Payment Not Confirmed', 'Missing payment signature. Your cart has been preserved.');
          }
        }
      }
    } catch (_rzpReconcileErr) {}

    try {
      handleRouteChange();
    } catch (_e) {
      console.error('Route change init:', _e);
    }

    const logoLink = document.getElementById('brand-logo-link');
    if (logoLink) {
      logoLink.addEventListener('click', (e) => {
        if (window.location.hash === '#/home' || window.location.hash === '' || window.location.hash === '#') {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }

    if (Store && typeof Store.getSettings === 'function') {
      try {
        window.applyStorefrontSettings(Store.getSettings());
      } catch (_e) {}
    }

    // Dismiss splash screen immediately upon boot
    if (typeof window.dismissVkSplash === 'function') {
      window.dismissVkSplash();
    }

    // Check DPDP Consent State on initial load
    try {
      const dpdpConsent = ResinStore.getDpdpConsent();
      if (!dpdpConsent.accepted) {
        const banner = document.getElementById('dpdp-consent-banner');
        if (banner) banner.classList.remove('hidden');
      } else {
        const choice = dpdpConsent.choice || (dpdpConsent.categories && dpdpConsent.categories.analyticsSession ? 'all' : 'essential');
        if (window.VistaraAnalytics && typeof window.VistaraAnalytics.setConsent === 'function') {
          window.VistaraAnalytics.setConsent(choice);
        }
      }
    } catch (e) {
      console.warn('DPDP consent init:', e);
    }

    // Batched & coalesced store subscriptions (prevents full-page remount jumps while keeping cached UI steady)
    let pendingViewSyncRaf = null;
    const scheduleBatchedViewSync = () => {
      if (pendingViewSyncRaf !== null) return;
      const run = () => {
        pendingViewSyncRaf = null;
        if (AppState.currentRoute === 'cart') {
          const renderedCards = Array.from(document.querySelectorAll('#cart-line-items-container [data-cart-item-id]'));
          const summary = Store.getCartSummary();
          const renderedIds = renderedCards.map((el) => el.getAttribute('data-cart-item-id') || '').join('|');
          const nextIds = (summary.cart || []).map((i) => String(i.cartItemId || i.productId || i.id || '')).join('|');
          if (renderedCards.length > 0 && renderedIds === nextIds) {
            reconcileCartInvoiceDom(summary);
            updateGlobalBadges();
            return;
          }
        }
        renderActiveView({ preserveScroll: true });
      };
      if (typeof requestAnimationFrame === 'function') {
        pendingViewSyncRaf = requestAnimationFrame(run);
      } else {
        run();
      }
    };

    Store.subscribe((event) => {
      if (event === 'auth_updated' || event === 'patron_profile_updated') {
        updateGlobalBadges();
        if (['orders', 'order-detail', 'account', 'profile', 'cart', 'wishlist', 'custom-studio'].includes(AppState.currentRoute)) {
          scheduleBatchedViewSync();
        }
      } else if (event === 'settings_updated') {
        if (Store && typeof Store.getSettings === 'function') {
          window.applyStorefrontSettings(Store.getSettings());
          updateGlobalBadges();
          if (AppState.currentRoute === 'cart') {
            scheduleBatchedViewSync();
          }
        }
      } else if (event === 'cart_updated') {
        updateGlobalBadges();
        if (AppState.currentRoute === 'cart') {
          scheduleBatchedViewSync();
        }
      }
      if (event === 'catalog_sync_started') {
        // Keep cached content steady; only render if a loading skeleton is waiting
        if (AppState.currentRoute === 'cart' && document.getElementById('cart-verifying-skeleton')) {
          scheduleBatchedViewSync();
        }
      } else if (event === 'products_updated' || event === 'catalog_sync_settled') {
        if (AppState.currentRoute === 'product') {
          if (!Store.getProductById(AppState.currentProductId)) {
            lastRenderedRouteKey = '';
            handleRouteChange(false);
          }
        } else if (!['404', '500', 'account', 'profile', 'order-confirmed', 'payment-failed'].includes(AppState.currentRoute)) {
          scheduleBatchedViewSync();
        }
      } else if (event === 'orders_updated' || event === 'order_updated' || event === 'order_status_changed') {
        if (AppState.currentRoute === 'order-confirmed') {
          if (!document.getElementById('vk-order-confirmed-view')) {
            scheduleBatchedViewSync();
          }
        } else if (['orders', 'order-detail', 'account', 'profile'].includes(AppState.currentRoute)) {
          scheduleBatchedViewSync();
        } else {
          updateGlobalBadges();
        }
      }
    });

    // Close Home Search Dropdown & Order Card Menus on Click Outside
    document.addEventListener('click', (e) => {
      if (AppState.openOrderMenuId && typeof window.closeAllOrderMenus === 'function') {
        if (!e.target || !e.target.closest || !e.target.closest('[data-order-menu]')) {
          window.closeAllOrderMenus();
        }
      }
      const searchBar = document.querySelector('.home-search-hero-bar');
      if (searchBar && !searchBar.contains(e.target)) {
        if (typeof window.closeHomeSearchDropdown === 'function') {
          window.closeHomeSearchDropdown();
        }
      }
    });
  }

  // Bind popstate + hashchange for history-entry place restoration
  window.addEventListener('popstate', (event) => {
    try {
      const statePlace = (event && event.state && event.state.vkCatalogPlace) ||
        (window.history && window.history.state && window.history.state.vkCatalogPlace) ||
        null;
      pendingCatalogRestorePlace = statePlace;
    } catch (_e) {
      pendingCatalogRestorePlace = null;
    }
  });
  window.addEventListener('hashchange', handleRouteChange);

  // Non-blocking Service Worker registration + idle-time empty-state illustration warming
  if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !window.__VK_TEST_ENV__) {
    const registerProductImageSw = () => {
      try {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      } catch (_e) {}
    };
    const scheduleEmptyStateIllustrationPrefetch = () => {
      try {
        const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (conn && conn.saveData) return;
        const assets = ['./empty-cart-vk.webp', './empty-orders-vk.webp', './empty-wishlist-vk.webp'];
        assets.forEach((url) => {
          const img = new Image();
          img.decoding = 'async';
          try { img.fetchPriority = 'low'; } catch (_e) {}
          img.src = url;
        });
      } catch (_e) {}
    };
    const runIdleTasks = () => {
      registerProductImageSw();
      scheduleEmptyStateIllustrationPrefetch();
    };
    const enqueueIdleTasks = () => {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(runIdleTasks, { timeout: 2500 });
      } else {
        setTimeout(runIdleTasks, 1200);
      }
    };
    if (typeof document !== 'undefined' && document.readyState === 'complete') {
      enqueueIdleTasks();
    } else {
      window.addEventListener('load', enqueueIdleTasks, { once: true });
    }
  }

  // Clear stale scroll locks before unload or refresh on catalog
  window.addEventListener('beforeunload', () => {
    try {
      if (AppState.currentRoute === 'catalog') {
        sessionStorage.removeItem('vk_catalog_scrollY');
        sessionStorage.removeItem('vk_last_viewed_product_id');
      }
    } catch (_e) {}
  });



  // ReadyState handling: boot immediately if DOM is already interactive/complete
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootApplication);
    } else {
      bootApplication();
    }
  }
})();


