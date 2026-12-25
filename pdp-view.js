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
  function render404View() { return typeof deps.render404View === 'function' ? deps.render404View() : ''; }
  function renderPdpCarouselDots(total, activeIdx) { return typeof deps.renderPdpCarouselDots === 'function' ? deps.renderPdpCarouselDots(total, activeIdx) : ''; }
  function renderProductCard(p, isListView, cardIndex) { return typeof deps.renderProductCard === 'function' ? deps.renderProductCard(p, isListView, cardIndex) : ''; }

  function bindHandlers() {
    const window = global;
    const document = global.document;

    let activeLightboxGallery = [];
    let activeLightboxTitle = '';
    let activeViewerCtx = null;
    let viewerEl = null;
    let viewerTrackEl = null;
    let viewerIdx = 0;
    let viewerScale = 1;
    let viewerTx = 0;
    let viewerTy = 0;
    let viewerKeyHandler = null;
    let viewerHashHandler = null;
    let viewerCloseTimer = null;
    let pdpStageDownPos = null;

    function getReducedMotion() {
      try {
        return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (_e) {
        return false;
      }
    }

    function applyViewerZoomTransform(withTransition) {
      if (!viewerTrackEl) return;
      const activeImg = viewerTrackEl.querySelector(`[data-vk-viewer-img="${viewerIdx}"]`);
      if (!activeImg) return;
      activeImg.style.transition = (withTransition && !getReducedMotion()) ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
      activeImg.style.transform = `translate3d(${viewerTx}px, ${viewerTy}px, 0) scale(${viewerScale})`;
      activeImg.style.cursor = viewerScale > 1 ? 'grab' : 'zoom-in';
    }

    function resetViewerZoom(withTransition) {
      viewerScale = 1;
      viewerTx = 0;
      viewerTy = 0;
      if (viewerTrackEl) {
        viewerTrackEl.querySelectorAll('[data-vk-viewer-img]').forEach((img) => {
          img.style.transition = (withTransition && !getReducedMotion()) ? 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
          img.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
          img.style.cursor = 'zoom-in';
        });
      }
    }

    function clampViewerPan(stageW, stageH) {
      const maxX = Math.max(0, ((viewerScale - 1) * stageW) / 2);
      const maxY = Math.max(0, ((viewerScale - 1) * stageH) / 2);
      viewerTx = Math.max(-maxX, Math.min(maxX, viewerTx));
      viewerTy = Math.max(-maxY, Math.min(maxY, viewerTy));
    }

    function hydrateViewerNeighbors(idx) {
      if (!viewerTrackEl || !activeViewerCtx) return;
      const total = activeViewerCtx.gallery.length;
      [idx - 1, idx, idx + 1].forEach((i) => {
        if (i < 0 || i >= total) return;
        const img = viewerTrackEl.querySelector(`[data-vk-viewer-img="${i}"]`);
        if (img && img.getAttribute('data-src') && !img.getAttribute('src')) {
          img.setAttribute('src', img.getAttribute('data-src'));
        }
      });
    }

    function setViewerSlide(nextIdx, smooth = true) {
      if (!activeViewerCtx || !viewerEl) return;
      const total = activeViewerCtx.gallery.length;
      if (total === 0) return;
      const clamped = Math.max(0, Math.min(total - 1, nextIdx));
      resetViewerZoom(false);
      viewerIdx = clamped;
      if (viewerTrackEl) {
        viewerTrackEl.style.transition = (smooth && !getReducedMotion()) ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
        viewerTrackEl.style.transform = `translate3d(-${viewerIdx * 100}%, 0, 0)`;
      }
      hydrateViewerNeighbors(viewerIdx);
      viewerEl.querySelectorAll('[data-vk-viewer-thumb]').forEach((btn) => {
        const i = Number(btn.getAttribute('data-vk-viewer-thumb'));
        const isActive = i === viewerIdx;
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.className = isActive
          ? 'w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-white cursor-pointer transition-all border-2 border-[#031a38] ring-2 ring-[#b08d57]/35 opacity-100 shadow-xs p-0'
          : 'w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-white cursor-pointer transition-all border border-[#e4e0d8] opacity-75 hover:opacity-100 p-0';
        if (isActive && typeof btn.scrollIntoView === 'function') {
          btn.scrollIntoView({ behavior: getReducedMotion() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
        }
      });
      const prevBtn = viewerEl.querySelector('[data-vk-viewer-prev]');
      const nextBtn = viewerEl.querySelector('[data-vk-viewer-next]');
      if (prevBtn) prevBtn.style.opacity = viewerIdx <= 0 ? '0.35' : '1';
      if (nextBtn) nextBtn.style.opacity = viewerIdx >= total - 1 ? '0.35' : '1';
    }

    window.closePdpGalleryViewer = function () {
      if (!viewerEl) return;
      const el = viewerEl;
      const finalIdx = viewerIdx;
      viewerEl = null;
      viewerTrackEl = null;
      if (viewerCloseTimer) { clearTimeout(viewerCloseTimer); viewerCloseTimer = null; }
      if (viewerKeyHandler) { document.removeEventListener('keydown', viewerKeyHandler); viewerKeyHandler = null; }
      if (viewerHashHandler) { window.removeEventListener('hashchange', viewerHashHandler); viewerHashHandler = null; }
      document.documentElement.classList.remove('modal-open');
      document.body.classList.remove('modal-open');

      if (!getReducedMotion()) {
        el.style.opacity = '0';
        el.style.transform = 'scale(0.985)';
        viewerCloseTimer = setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); viewerCloseTimer = null; }, 190);
      } else {
        if (el.parentNode) el.parentNode.removeChild(el);
      }

      if (activeViewerCtx && typeof window.selectPdpGallery === 'function' && finalIdx !== AppState.pdpGalleryIdx) {
        window.selectPdpGallery(finalIdx);
      }
    };

    window.openPdpGalleryViewer = function (startIdx) {
      const ctx = activeViewerCtx;
      if (!ctx || !Array.isArray(ctx.gallery) || ctx.gallery.length === 0) return;
      if (viewerEl) window.closePdpGalleryViewer();

      const total = ctx.gallery.length;
      viewerIdx = Math.max(0, Math.min(total - 1, Number(startIdx != null ? startIdx : AppState.pdpGalleryIdx) || 0));
      viewerScale = 1;
      viewerTx = 0;
      viewerTy = 0;

      const wrap = document.createElement('div');
      wrap.id = 'pdp-gallery-viewer';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('aria-label', `${ctx.productName || 'Product'} photo gallery`);
      wrap.className = 'fixed inset-0 z-[60] bg-[#faf8f5] flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] select-none';
      wrap.style.height = '100dvh';
      wrap.style.opacity = getReducedMotion() ? '1' : '0';
      wrap.style.transform = getReducedMotion() ? 'scale(1)' : 'scale(0.985)';
      wrap.style.transition = getReducedMotion() ? 'none' : 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 200ms cubic-bezier(0.22, 1, 0.36, 1)';

      const ctaHtml = ctx.inStock === false
        ? `<button type="button" disabled class="min-h-[44px] px-5 rounded-xl bg-[#efece6] text-[#59606d] border border-[#e4e0d8] text-sm font-bold opacity-75 cursor-not-allowed">Out of Stock</button>`
        : (ctx.isCustomOrderPiece
          ? `<button type="button" id="vk-viewer-buy-btn" class="min-h-[44px] px-5 rounded-xl bg-[#9e3322] hover:bg-[#b83d2a] text-white text-sm font-bold active:scale-[0.97] transition cursor-pointer shadow-xs">Buy Now</button>`
          : `<button type="button" id="vk-viewer-add-btn" class="min-h-[44px] px-5 rounded-xl bg-[#031a38] hover:bg-[#06244c] text-white text-sm font-bold active:scale-[0.97] transition cursor-pointer shadow-xs">Add to Bag</button>`);

      const thumbsHtml = total > 1 ? `
        <div role="tablist" aria-label="Product thumbnails" class="flex items-center ${total <= 5 ? 'justify-center' : 'justify-start sm:justify-center'} gap-2.5 overflow-x-auto px-4 py-3 bg-[#faf8f5] no-scrollbar shrink-0" style="scrollbar-width:none;-ms-overflow-style:none;">
          ${ctx.gallery.map((url, i) => `
            <button type="button" role="tab" aria-label="View image ${i + 1}" aria-selected="${i === viewerIdx ? 'true' : 'false'}" data-vk-viewer-thumb="${i}" class="${i === viewerIdx ? 'w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-white cursor-pointer transition-all border-2 border-[#031a38] ring-2 ring-[#b08d57]/35 opacity-100 shadow-xs p-0' : 'w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-white cursor-pointer transition-all border border-[#e4e0d8] opacity-75 hover:opacity-100 p-0'}">
              <img src="${esc(optimizeProductImgUrl(url, 160))}" alt="${esc(ctx.productName)} thumbnail ${i + 1}" class="w-full h-full object-cover pointer-events-none" loading="lazy" decoding="async" draggable="false">
            </button>
          `).join('')}
        </div>
      ` : '';

      wrap.innerHTML = `
        <div class="flex items-center justify-end shrink-0 z-10">
          <button type="button" id="vk-viewer-close-btn" aria-label="Close gallery" class="mt-3 mr-4 w-11 h-11 rounded-full bg-white/90 hover:bg-white backdrop-blur-sm border border-[#e4e0d8] text-[#031a38] shadow-[0_1px_2px_rgba(3,26,56,0.06)] flex items-center justify-center cursor-pointer transition-colors">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
        <div id="vk-viewer-stage" class="flex-1 min-h-0 flex items-center justify-center relative overflow-hidden touch-none bg-[#faf8f5]">
          <div id="vk-viewer-track" class="flex w-full h-full" style="transform:translate3d(-${viewerIdx * 100}%,0,0);will-change:transform;">
            ${ctx.gallery.map((url, i) => {
              const loadNow = Math.abs(i - viewerIdx) <= 1;
              const opt = esc(optimizeProductImgUrl(url, 1200));
              return `
                <div class="w-full h-full shrink-0 flex items-center justify-center px-2 sm:px-6 overflow-hidden">
                  <img data-vk-viewer-img="${i}" ${loadNow ? `src="${opt}"` : `data-src="${opt}"`} alt="${esc(ctx.productName)} — View ${i + 1}" class="max-w-full max-h-full object-contain select-none" style="transform:translate3d(0,0,0) scale(1);transform-origin:center center;cursor:zoom-in;" decoding="async" draggable="false">
                </div>
              `;
            }).join('')}
          </div>
          ${total > 1 ? `
            <button type="button" data-vk-viewer-prev aria-label="Previous image" class="max-md:hidden flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-white border border-[#e4e0d8] text-[#031a38] shadow-[0_4px_8px_-2px_rgba(3,26,56,0.08)] items-center justify-center cursor-pointer transition-all z-10">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>
            <button type="button" data-vk-viewer-next aria-label="Next image" class="max-md:hidden flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 hover:bg-white border border-[#e4e0d8] text-[#031a38] shadow-[0_4px_8px_-2px_rgba(3,26,56,0.08)] items-center justify-center cursor-pointer transition-all z-10">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          ` : ''}
        </div>
        ${thumbsHtml}
        <div class="bg-white/95 backdrop-blur-md border-t border-[#e4e0d8] shadow-[0_-4px_20px_rgba(3,26,56,0.06)] px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <div class="min-w-0 flex flex-col">
            <span class="text-xs font-bold text-[#031a38] truncate">${esc(ctx.unitLabel)}</span>
            <div class="flex items-center gap-2 mt-0.5 tabular-nums">
              <span class="px-1.5 py-0.5 rounded bg-[#f4f2ed] border border-[#b08d57]/45 text-[#031a38] text-[13px] font-extrabold leading-none">${formatINR(ctx.currentPrice)}</span>
              ${ctx.regularPrice > ctx.currentPrice ? `<span class="text-xs text-[#59606d] line-through">${formatINR(ctx.regularPrice)}</span>` : ''}
            </div>
            <span class="text-[10.5px] text-[#484f5c] mt-0.5 leading-none">Inclusive of all taxes</span>
          </div>
          <div class="shrink-0">${ctaHtml}</div>
        </div>
      `;

      document.body.appendChild(wrap);
      viewerEl = wrap;
      viewerTrackEl = wrap.querySelector('#vk-viewer-track');
      document.documentElement.classList.add('modal-open');
      document.body.classList.add('modal-open');

      if (!getReducedMotion()) {
        requestAnimationFrame(() => {
          if (viewerEl === wrap) {
            wrap.style.opacity = '1';
            wrap.style.transform = 'scale(1)';
          }
        });
      }

      const closeBtn = wrap.querySelector('#vk-viewer-close-btn');
      if (closeBtn) closeBtn.addEventListener('click', () => window.closePdpGalleryViewer());

      const prevBtn = wrap.querySelector('[data-vk-viewer-prev]');
      const nextBtn = wrap.querySelector('[data-vk-viewer-next]');
      if (prevBtn) prevBtn.addEventListener('click', () => setViewerSlide(viewerIdx - 1));
      if (nextBtn) nextBtn.addEventListener('click', () => setViewerSlide(viewerIdx + 1));

      wrap.querySelectorAll('[data-vk-viewer-thumb]').forEach((btn) => {
        btn.addEventListener('click', () => setViewerSlide(Number(btn.getAttribute('data-vk-viewer-thumb'))));
      });

      const addBtn = wrap.querySelector('#vk-viewer-add-btn');
      if (addBtn) {
        addBtn.addEventListener('click', function () {
          if (typeof window.addPdpToCart === 'function') window.addPdpToCart({ button: this });
        });
      }
      const buyBtn = wrap.querySelector('#vk-viewer-buy-btn');
      if (buyBtn) {
        buyBtn.addEventListener('click', () => {
          window.closePdpGalleryViewer();
          if (typeof window.buyNowPdp === 'function') window.buyNowPdp();
        });
      }

      // Stage gestures: double-tap zoom, pinch zoom, pan when zoomed, horizontal swipe when 1x
      const stage = wrap.querySelector('#vk-viewer-stage');
      if (stage) {
        let lastTapTime = 0;
        let lastTapX = 0;
        let lastTapY = 0;
        let swipeStartX = 0;
        let swipeDeltaX = 0;
        let isSwiping = false;
        let isPanning = false;
        let panStartX = 0;
        let panStartY = 0;
        let panOrigTx = 0;
        let panOrigTy = 0;
        let isPinching = false;
        let pinchStartDist = 0;
        let pinchStartScale = 1;

        const toggleDoubleTapZoom = (clientX, clientY) => {
          const rect = stage.getBoundingClientRect();
          if (viewerScale > 1.05) {
            resetViewerZoom(true);
          } else {
            viewerScale = 2.2;
            const cx = clientX - (rect.left + rect.width / 2);
            const cy = clientY - (rect.top + rect.height / 2);
            viewerTx = -cx * (viewerScale - 1) * 0.55;
            viewerTy = -cy * (viewerScale - 1) * 0.55;
            clampViewerPan(rect.width, rect.height);
            applyViewerZoomTransform(true);
          }
        };

        stage.addEventListener('dblclick', (e) => {
          e.preventDefault();
          toggleDoubleTapZoom(e.clientX, e.clientY);
        });

        stage.addEventListener('touchstart', (e) => {
          if (e.touches.length === 2) {
            isPinching = true;
            isSwiping = false;
            isPanning = false;
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pinchStartDist = Math.hypot(dx, dy) || 1;
            pinchStartScale = viewerScale;
            return;
          }
          if (e.touches.length === 1) {
            const t = e.touches[0];
            if (viewerScale > 1.05) {
              isPanning = true;
              panStartX = t.clientX;
              panStartY = t.clientY;
              panOrigTx = viewerTx;
              panOrigTy = viewerTy;
            } else {
              isSwiping = true;
              swipeStartX = t.clientX;
              swipeDeltaX = 0;
              if (viewerTrackEl) viewerTrackEl.style.transition = 'none';
            }
          }
        }, { passive: true });

        stage.addEventListener('touchmove', (e) => {
          const rect = stage.getBoundingClientRect();
          if (isPinching && e.touches.length === 2) {
            e.preventDefault();
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy) || 1;
            viewerScale = Math.max(1, Math.min(3, pinchStartScale * (dist / pinchStartDist)));
            clampViewerPan(rect.width, rect.height);
            applyViewerZoomTransform(false);
            return;
          }
          if (isPanning && e.touches.length === 1 && viewerScale > 1.05) {
            e.preventDefault();
            const t = e.touches[0];
            viewerTx = panOrigTx + (t.clientX - panStartX);
            viewerTy = panOrigTy + (t.clientY - panStartY);
            clampViewerPan(rect.width, rect.height);
            applyViewerZoomTransform(false);
            return;
          }
          if (isSwiping && e.touches.length === 1 && total > 1) {
            swipeDeltaX = e.touches[0].clientX - swipeStartX;
            if (viewerTrackEl) {
              const basePct = -(viewerIdx * 100);
              viewerTrackEl.style.transform = `translate3d(calc(${basePct}% + ${swipeDeltaX}px), 0, 0)`;
            }
          }
        }, { passive: false });

        stage.addEventListener('touchend', (e) => {
          if (isPinching) {
            if (e.touches.length < 2) {
              isPinching = false;
              if (viewerScale < 1.06) resetViewerZoom(true);
            }
            return;
          }
          if (isPanning) {
            isPanning = false;
            return;
          }
          if (isSwiping) {
            isSwiping = false;
            const threshold = Math.min(80, (stage.clientWidth || 390) * 0.18);
            if (Math.abs(swipeDeltaX) > threshold && total > 1) {
              setViewerSlide(swipeDeltaX < 0 ? viewerIdx + 1 : viewerIdx - 1, true);
            } else {
              setViewerSlide(viewerIdx, true);
            }
            if (Math.abs(swipeDeltaX) < 12 && e.changedTouches && e.changedTouches.length === 1) {
              const now = Date.now();
              const t = e.changedTouches[0];
              if (now - lastTapTime < 300 && Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) < 32) {
                toggleDoubleTapZoom(t.clientX, t.clientY);
                lastTapTime = 0;
              } else {
                lastTapTime = now;
                lastTapX = t.clientX;
                lastTapY = t.clientY;
              }
            }
            swipeDeltaX = 0;
          }
        }, { passive: true });
      }

      viewerKeyHandler = (e) => {
        if (e.key === 'Escape') window.closePdpGalleryViewer();
        else if (e.key === 'ArrowRight' && total > 1) setViewerSlide(viewerIdx + 1);
        else if (e.key === 'ArrowLeft' && total > 1) setViewerSlide(viewerIdx - 1);
      };
      viewerHashHandler = () => window.closePdpGalleryViewer();
      document.addEventListener('keydown', viewerKeyHandler);
      window.addEventListener('hashchange', viewerHashHandler);
      setViewerSlide(viewerIdx, false);
    };

    window.recordPdpStageDown = function (e) {
      pdpStageDownPos = { x: e.clientX || 0, y: e.clientY || 0 };
    };

    window.openPdpLightbox = function () {
      if (pdpStageDownPos) {
        pdpStageDownPos = null;
      }
      window.openPdpGalleryViewer(AppState && AppState.pdpGalleryIdx);
    };

    window.handlePdpSlideClick = function (e, slideIdx) {
      if (pdpStageDownPos && e) {
        const dx = Math.abs((e.clientX || 0) - pdpStageDownPos.x);
        const dy = Math.abs((e.clientY || 0) - pdpStageDownPos.y);
        pdpStageDownPos = null;
        if (dx > 10 || dy > 10) return;
      }
      window.openPdpGalleryViewer(slideIdx);
    };

    window.handlePdpShare = function (title) {
      const shareUrl = window.location.href;
      const shareTitle = String(title || 'Vistāra Krafts');
      if (window.navigator && typeof window.navigator.share === 'function') {
        window.navigator.share({ title: shareTitle, url: shareUrl }).catch((err) => {
          if (err && err.name === 'AbortError') return;
          if (window.navigator.clipboard && typeof window.navigator.clipboard.writeText === 'function') {
            window.navigator.clipboard.writeText(shareUrl).then(() => {
              if (typeof window.showToast === 'function') window.showToast('Link copied', 'Product link copied to clipboard.');
            }).catch(() => {});
          }
        });
        return;
      }
      if (window.navigator && window.navigator.clipboard && typeof window.navigator.clipboard.writeText === 'function') {
        window.navigator.clipboard.writeText(shareUrl).then(() => {
          if (typeof window.showToast === 'function') window.showToast('Link copied', 'Product link copied to clipboard.');
        }).catch(() => {});
      }
    };

    window.togglePdpPincodeForm = function () {
      const wrap = document.getElementById('pdp-pincode-form-wrap');
      if (!wrap) return;
      const opening = wrap.classList.contains('hidden');
      wrap.classList.toggle('hidden');
      if (opening) {
        const input = document.getElementById('pdp-pincode-input');
        if (input && typeof input.focus === 'function') input.focus();
      }
    };

    window.togglePdpNoteInput = function () {
      const wrap = document.getElementById('pdp-note-form-wrap');
      const toggleBtn = document.getElementById('pdp-note-toggle-btn');
      if (!wrap) return;
      wrap.classList.remove('hidden');
      if (toggleBtn) toggleBtn.classList.add('hidden');
      const input = document.getElementById('pdp-custom-note');
      if (input && typeof input.focus === 'function') input.focus();
    };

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
    const rawVariantReg = (activeVarIdx === 0 || !activeVariant.regularPrice)
      ? Number(product.regularPrice || 0)
      : Number(activeVariant.regularPrice || product.regularPrice || 0);
    const baseVariantRegPrice = rawVariantReg > baseVariantPrice ? rawVariantReg : baseVariantPrice;

    const currentPrice = baseVariantPrice + sizeDelta;
    const regularPrice = Math.max(currentPrice, baseVariantRegPrice + sizeDelta);
    const discountPct = regularPrice > currentPrice ? Math.round(((regularPrice - currentPrice) / regularPrice) * 100) : 0;

    // Tiered volume pricing calculation synced with Store.getEffectiveUnitPrice & enableBulkDiscount
    const showBulkDiscounts = !product.isCustomOrderPiece || product.enableBulkDiscount === true;
    const tier1Price = Store.getEffectiveUnitPrice(currentPrice, 1);
    const tier2Price = Store.getEffectiveUnitPrice(currentPrice, 3);
    const tier3Price = Store.getEffectiveUnitPrice(currentPrice, 6);
    const effectiveUnit = showBulkDiscounts ? Store.getEffectiveUnitPrice(currentPrice, AppState.pdpQty) : currentPrice;
    const totalCtaPrice = effectiveUnit * AppState.pdpQty;

    const gallery = (Array.isArray(product.gallery) && product.gallery.length)
      ? product.gallery
      : (Array.isArray(product.images) && product.images.length)
      ? product.images
      : [product.image];
    const activeImg = gallery[AppState.pdpGalleryIdx] || gallery[0];
    const isFav = Store.isWishlisted(product.id);
    const pinInfo = Store.getPincodeInfo();
    const isResinCat = String(product.id || '').startsWith('vk-cat-res-') || ['casting', 'deep_pour', 'uv_resin'].includes(String(product.category || '').toLowerCase());
    const hasSavedPin = Boolean(pinInfo && String(pinInfo.pin || '').trim());
    const noteExpanded = Boolean(product.isCustomizable || (AppState.pdpCustomNote && String(AppState.pdpCustomNote).trim()));
    activeLightboxGallery = gallery;
    activeLightboxTitle = product.name || '';
    activeViewerCtx = {
      gallery,
      productName: product.name || '',
      productId: product.id || '',
      unitLabel: (activeSize && activeSize.label) || (activeVariant && activeVariant.unitPrice) || product.unitPriceLabel || '1 Unit',
      currentPrice,
      regularPrice,
      inStock: product.inStock !== false,
      isCustomOrderPiece: Boolean(product.isCustomOrderPiece)
    };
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
        <!-- Main 2-Column Desktop / Stacked Mobile PDP Layout -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-8 px-4 sm:px-8 pt-3 sm:pt-5 items-start">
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
                  const isAdjacentSlide = Math.abs(idx - AppState.pdpGalleryIdx) === 1;
                  const optUrl = esc(optimizeProductImgUrl(imgUrl, 960));
                  return `
                  <div class="w-full h-full shrink-0 snap-center snap-always relative">
                    <img
                      ${isActiveSlide ? 'id="pdp-main-img"' : ''}
                      data-gallery-slide="${idx}"
                      ${isActiveSlide ? `src="${optUrl}" fetchpriority="high"` : (isAdjacentSlide ? `src="${optUrl}" fetchpriority="low"` : `data-src="${optUrl}"`)}
                      alt="${esc(product.name)} — View ${idx + 1}"
                      width="640"
                      height="640"
                      onpointerdown="window.recordPdpStageDown(event)"
                      onclick="window.handlePdpSlideClick(event, ${idx})"
                      class="w-full h-full object-cover select-none cursor-zoom-in lg:cursor-crosshair"
                      loading="${isActiveSlide ? 'eager' : 'lazy'}"
                      decoding="async"
                      draggable="false"
                    />
                  </div>
                `;
                }).join('')}
              </div>
              
              <!-- Liquid Glass Specimen Inspection Loupe (desktop hover only, lazy-loaded via CDN proxy) -->
              <div id="pdp-specimen-loupe" class="sotd-specimen-loupe hidden">
                <div id="pdp-loupe-inner" class="absolute w-[250%] h-[250%] max-w-none">
                  <img id="pdp-loupe-img" data-src="${esc(optimizeProductImgUrl(activeImg, 960))}" alt="Specimen Micro-Zoom" class="w-full h-full object-cover" decoding="async">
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
              ${gallery.length > 1 ? renderPdpCarouselDots(gallery, AppState.pdpGalleryIdx) : ''}
              <!-- Floating Wishlist Heart Button (Minimal Floating Heart SVG, Zero Circular Background) -->
              <button type="button" aria-label="Save to Wishlist" data-wishlist-btn="${esc(product.id)}" onclick="window.handleWishlistToggle(event, '${esc(product.id)}')" class="absolute top-3.5 right-3.5 z-10 min-w-[44px] min-h-[44px] p-2 bg-transparent border-0 flex items-center justify-center ${isFav ? 'text-[#9e3322]' : 'text-white'} hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Save to Wishlist">
                <svg class="w-6 h-6 ${isFav ? 'fill-[#9e3322]' : 'fill-none'} filter drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] transition-colors" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                </svg>
              </button>
              <!-- Floating Share Button (Matches Wishlist Aesthetic) -->
              <button type="button" aria-label="Share product" onclick="event.stopPropagation(); window.handlePdpShare('${esc(product.name)}')" class="absolute top-[3.75rem] right-3.5 z-10 min-w-[44px] min-h-[44px] p-2 bg-transparent border-0 flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Share">
                <svg class="w-5 h-5 fill-none filter drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="18" cy="5" r="3"/>
                  <circle cx="6" cy="12" r="3"/>
                  <circle cx="18" cy="19" r="3"/>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                </svg>
              </button>
            </div>
          </div>

          <!-- Right Column: Specs, Variants & Conversion Controls (6 cols) -->
          <div class="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 mt-3 md:mt-0 flex flex-col gap-5">
            <div>
              <!-- Product Identity & Social Proof Header (Amazon / Flipkart Style) -->
              <div class="flex flex-col">
                ${product.brand && String(product.brand).trim() ? `<span class="font-label-sm text-secondary uppercase text-[11px] md:text-[12px] font-semibold tracking-[0.12em] leading-tight mb-1">${esc(String(product.brand).trim())}</span>` : ''}
                <h1 class="font-headline-lg text-[20px] md:text-[28px] leading-[1.22] md:leading-[1.2] tracking-[-0.01em] mb-1 md:mb-2 text-primary font-bold">${esc(product.name)}</h1>
                ${product.subtitle ? `<p class="text-[11px] md:text-[13px] leading-[1.35] md:leading-[1.45] line-clamp-2 md:line-clamp-none mb-2 text-on-surface-variant">${esc(product.subtitle)}</p>` : ''}

                <!-- Compact Rating & Stock Line -->
                <div class="flex items-center gap-2 flex-wrap">
                  ${avgRating ? `
                    <span class="inline-flex items-center gap-1 bg-[#266b4e] text-white text-xs font-bold px-2 py-0.5 rounded shadow-2xs leading-none">
                      ${avgRating} ★
                    </span>
                    <button type="button" onclick="window.scrollToSection('pdp-reviews')" class="text-xs text-[#1a56db] hover:underline cursor-pointer font-medium leading-none">
                      ${reviewsCount} ${reviewsCount === 1 ? 'rating' : 'ratings'}
                    </button>
                    <span class="text-outline/30 leading-none">•</span>
                  ` : ''}
                  <span class="text-xs font-medium leading-none text-[#266b4e] inline-flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-[#266b4e] inline-block animate-pulse"></span> In Stock
                  </span>
                  ${product.category === 'keepsakes' ? `
                    <span class="text-outline/30 leading-none">•</span>
                    <span class="text-xs text-secondary font-medium leading-none">Handcrafted Keepsake</span>
                  ` : ''}
                </div>
              </div>

              <!-- Main Dynamic Price Section (Clean Amazon/Flipkart Hierarchy) -->
              <div class="my-2 md:my-4 py-2 border-y border-[#e4e0d8] flex flex-col">
                <div class="flex items-baseline flex-wrap gap-2 tabular-nums">
                  ${discountPct > 0 ? `<span id="pdp-display-discount" class="font-spec-numeral text-[15px] md:text-base font-semibold text-[#9e3322]">${discountPct}% off</span>` : ''}
                  <span id="pdp-display-price" class="font-spec-numeral text-2xl md:text-[28px] font-bold leading-none text-primary">${formatINR(currentPrice)}</span>
                  ${regularPrice > currentPrice ? `<span id="pdp-display-regular" class="font-spec-numeral text-[13px] md:text-sm line-through text-outline">M.R.P.: ${formatINR(regularPrice)}</span>` : ''}
                </div>
                <p class="text-[11px] md:text-xs mt-1 leading-snug text-on-surface-variant">Inclusive of all taxes <span id="pdp-display-unit" class="text-outline font-medium">(${esc(activeVariant.unitPrice || product.unitPriceLabel || 'Standard Edition')})</span></p>
              </div>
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

            <!-- Compact 3-Icon Trust Strip -->
            <div class="flex items-center justify-between gap-2 px-1 py-1 text-[10.5px] sm:text-[11px] font-medium text-on-surface-variant">
              <span class="inline-flex items-center gap-1 min-w-0">
                <span class="material-symbols-outlined text-[14px] text-secondary shrink-0" aria-hidden="true">workspace_premium</span>
                <span class="truncate">Handcrafted in India</span>
              </span>
              <span class="inline-flex items-center gap-1 min-w-0">
                <span class="material-symbols-outlined text-[14px] text-secondary shrink-0" aria-hidden="true">inventory_2</span>
                <span class="truncate">Insured Packaging</span>
              </span>
              <span class="inline-flex items-center gap-1 min-w-0">
                <span class="material-symbols-outlined text-[14px] text-secondary shrink-0" aria-hidden="true">autorenew</span>
                <span class="truncate">Easy Replacement</span>
              </span>
            </div>

            ${(product.isCustomOrderPiece && Array.isArray(product.specFields) && product.specFields.length > 0) ? (() => {
              const draft = (AppState.customOrderDrafts && AppState.customOrderDrafts[product.id]) || {};
              const errs = AppState.customOrderErrors || {};
              const uploadingMap = AppState.customOrderUploading || {};
              const isSignedIn = typeof Store.isAuthenticated === 'function' ? Store.isAuthenticated() : true;
              return `
              <div id="pdp-spec-fields-card" class="p-3.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-3">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-primary flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm text-[#9e3322]" aria-hidden="true">edit_note</span>
                    <span>Personalize Your Order</span>
                  </span>
                </div>
                ${product.specFields.map((field) => {
                  const fType = String(field.type || 'text').toLowerCase();
                  const entry = draft[field.id] || {};
                  const errMsg = errs[field.id] || '';
                  const isUploading = Boolean(uploadingMap[field.id]);
                  const reqMark = field.required ? ' <span class="text-[#9e3322]">*</span>' : '';
                  const safeLabel = esc(field.label || 'Detail');
                  const safePh = esc(field.placeholder || (fType === 'date' ? '' : `Enter ${field.label || 'detail'}`));

                  if (fType === 'photo') {
                    return `
                    <div class="flex flex-col gap-1.5">
                      <span class="text-xs font-semibold text-primary">${safeLabel}${reqMark}</span>
                      ${entry.filePath ? `
                      <div class="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#e4e0d8]">
                        ${entry.previewUrl ? `<img src="${esc(entry.previewUrl)}" alt="${safeLabel}" class="w-14 h-14 rounded-lg object-cover border border-[#e4e0d8] shrink-0">` : `<div class="w-14 h-14 rounded-lg bg-[#f4f2ed] flex items-center justify-center text-secondary shrink-0"><span class="material-symbols-outlined text-xl" aria-hidden="true">image</span></div>`}
                        <div class="flex-1 min-w-0">
                          <p class="text-xs font-bold text-[#266b4e] truncate">✓ Photo uploaded</p>
                          <div class="flex items-center gap-3 mt-1">
                            <label class="text-[11px] font-semibold text-primary hover:underline cursor-pointer">
                              Replace
                              <input type="file" accept="image/*" class="sr-only" onchange="window.handlePdpSpecPhotoChange(this, '${esc(product.id)}', '${esc(field.id)}')">
                            </label>
                            <button type="button" onclick="window.clearPdpSpecPhoto('${esc(product.id)}', '${esc(field.id)}')" class="text-[11px] font-semibold text-[#9e3322] hover:underline cursor-pointer">Remove</button>
                          </div>
                        </div>
                      </div>
                      ` : `
                      <label class="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white border border-dashed ${errMsg ? 'border-[#9e3322]' : 'border-[#b08d57]/70'} hover:border-primary flex items-center justify-center gap-2 text-xs font-semibold text-primary cursor-pointer transition-colors ${isUploading ? 'opacity-60 pointer-events-none' : ''}">
                        <span class="material-symbols-outlined text-base text-secondary" aria-hidden="true">${isUploading ? 'hourglass_top' : 'upload'}</span>
                        <span>${isUploading ? 'Uploading photo...' : `Upload ${safeLabel}`}</span>
                        <input type="file" accept="image/*" class="sr-only" ${isUploading ? 'disabled' : ''} onchange="window.handlePdpSpecPhotoChange(this, '${esc(product.id)}', '${esc(field.id)}')">
                      </label>
                      ${!isSignedIn ? `<p class="text-[11px] text-on-surface-variant">Sign in required to upload photos securely.</p>` : ''}
                      `}
                      ${errMsg ? `<p class="text-[11px] font-medium text-[#9e3322]">${esc(errMsg)}</p>` : ''}
                    </div>`;
                  }

                  if (fType === 'textarea') {
                    return `
                    <div class="flex flex-col gap-1">
                      <label for="pdp-spec-${esc(field.id)}" class="text-xs font-semibold text-primary">${safeLabel}${reqMark}</label>
                      <textarea id="pdp-spec-${esc(field.id)}" rows="2" oninput="window.setPdpSpecDraftValue('${esc(product.id)}', '${esc(field.id)}', this.value)" placeholder="${safePh}" class="w-full px-3 py-2 rounded-[10px] bg-white border ${errMsg ? 'border-[#9e3322]' : 'border-[#d1d1d6]'} text-[13.5px] text-primary placeholder:text-gray-400 placeholder:text-[13px] focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary">${esc(entry.value || '')}</textarea>
                      ${errMsg ? `<p class="text-[11px] font-medium text-[#9e3322]">${esc(errMsg)}</p>` : ''}
                    </div>`;
                  }

                  if (fType === 'select' && Array.isArray(field.options) && field.options.length > 0) {
                    return `
                    <div class="flex flex-col gap-1">
                      <label for="pdp-spec-${esc(field.id)}" class="text-xs font-semibold text-primary">${safeLabel}${reqMark}</label>
                      <select id="pdp-spec-${esc(field.id)}" onchange="window.setPdpSpecDraftValue('${esc(product.id)}', '${esc(field.id)}', this.value)" class="w-full h-10 min-h-[40px] px-3 rounded-[10px] bg-white border ${errMsg ? 'border-[#9e3322]' : 'border-[#d1d1d6]'} text-[13.5px] text-primary focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary">
                        <option value="">Select ${safeLabel}</option>
                        ${field.options.map((opt) => `<option value="${esc(opt)}" ${entry.value === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
                      </select>
                      ${errMsg ? `<p class="text-[11px] font-medium text-[#9e3322]">${esc(errMsg)}</p>` : ''}
                    </div>`;
                  }

                  return `
                  <div class="flex flex-col gap-1">
                    <label for="pdp-spec-${esc(field.id)}" class="text-xs font-semibold text-primary">${safeLabel}${reqMark}</label>
                    <input id="pdp-spec-${esc(field.id)}" type="${fType === 'date' ? 'date' : 'text'}" value="${esc(entry.value || '')}" oninput="window.setPdpSpecDraftValue('${esc(product.id)}', '${esc(field.id)}', this.value)" placeholder="${safePh}" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border ${errMsg ? 'border-[#9e3322]' : 'border-[#d1d1d6]'} text-[13.5px] text-primary placeholder:text-gray-400 placeholder:text-[13px] focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary box-border leading-normal">
                    ${errMsg ? `<p class="text-[11px] font-medium text-[#9e3322]">${esc(errMsg)}</p>` : ''}
                  </div>`;
                }).join('')}
              </div>
              `;
            })() : `
            <!-- Custom Note (Collapsible when optional & empty) -->
            ${noteExpanded ? '' : `
            <button id="pdp-note-toggle-btn" type="button" onclick="window.togglePdpNoteInput()" class="w-full py-2.5 px-3.5 rounded-xl bg-surface-container-low border border-dashed border-[#d1d1d6] hover:border-primary/50 text-xs font-semibold text-primary flex items-center gap-1.5 cursor-pointer transition-colors">
              <span class="material-symbols-outlined text-sm text-[#9e3322]" aria-hidden="true">add</span>
              <span>Add order note (optional)</span>
            </button>
            `}
            <div id="pdp-note-form-wrap" class="${noteExpanded ? '' : 'hidden '}p-3.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-1.5">
              <div class="flex items-center justify-between gap-2">
                <label for="pdp-custom-note" class="text-xs font-bold text-primary flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-sm text-[#9e3322]" aria-hidden="true">edit_note</span>
                  <span>${product.isCustomOrderPiece ? 'Special Request / Note (Optional)' : (product.isCustomizable ? 'Personalization (Optional)' : 'Order Note (Optional)')}</span>
                </label>
                <span class="text-[10px] font-bold text-[#9e3322] uppercase tracking-wider bg-[#ffe4de] px-2 py-0.5 rounded-full shrink-0">Included</span>
              </div>
              <input id="pdp-custom-note" type="text" value="${esc(AppState.pdpCustomNote)}" oninput="window.setPdpCustomNote(this.value)" placeholder="${product.isCustomOrderPiece ? 'e.g. Any details for your order' : (product.isCustomizable ? 'e.g. Name, date, or custom message' : (isResinCat ? 'e.g. Include printed ASTM Certificate of Analysis with shipment' : 'e.g. Gift note, name preference, or special request'))}" style="height: 40px; min-height: 40px;" class="w-full h-10 min-h-[40px] px-3 py-2 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 text-[13.5px] text-primary placeholder:text-gray-400 placeholder:text-[13px] focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary transition-all box-border leading-normal">
            </div>
            `}

            ${showBulkDiscounts ? `
            <!-- Compact Buy More, Save More Strip -->
            <div class="p-3.5 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <h2 class="text-[11px] font-bold text-primary flex items-center gap-1.5 uppercase tracking-wider">
                  <span class="material-symbols-outlined text-secondary text-sm" aria-hidden="true">local_offer</span>
                  <span>Buy More, Save More</span>
                </h2>
                <span class="text-[11px] text-secondary font-semibold">Auto discount</span>
              </div>
              <div id="pdp-tier-strip" class="grid grid-cols-3 gap-2 text-center">
                <div data-tier="1" class="p-2 rounded-lg border transition-all ${AppState.pdpQty < 3 ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8]'}">
                  <span class="text-[10px] block ${AppState.pdpQty < 3 ? 'text-white/85' : 'text-on-surface-variant'}">1–2</span>
                  <span class="font-spec-numeral text-xs sm:text-sm font-bold block mt-0.5">${formatINR(tier1Price)}</span>
                  <span class="text-[9px] block ${AppState.pdpQty < 3 ? 'text-white/70' : 'text-outline'}">Regular</span>
                </div>
                <div data-tier="2" class="p-2 rounded-lg border transition-all ${AppState.pdpQty >= 3 && AppState.pdpQty < 6 ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8]'}">
                  <span class="text-[10px] block ${AppState.pdpQty >= 3 && AppState.pdpQty < 6 ? 'text-white/85' : 'text-on-surface-variant'}">3–5</span>
                  <span class="font-spec-numeral text-xs sm:text-sm font-bold block mt-0.5">${formatINR(tier2Price)}</span>
                  <span class="text-[9px] font-bold ${AppState.pdpQty >= 3 && AppState.pdpQty < 6 ? 'text-secondary-fixed' : 'text-secondary'} block">8% off</span>
                </div>
                <div data-tier="3" class="p-2 rounded-lg border transition-all ${AppState.pdpQty >= 6 ? 'bg-primary text-white border-primary shadow-xs' : 'bg-white text-primary border-[#e4e0d8]'}">
                  <span class="text-[10px] block ${AppState.pdpQty >= 6 ? 'text-white/85' : 'text-on-surface-variant'}">6+</span>
                  <span class="font-spec-numeral text-xs sm:text-sm font-bold block mt-0.5">${formatINR(tier3Price)}</span>
                  <span class="text-[9px] font-bold ${AppState.pdpQty >= 6 ? 'text-secondary-fixed' : 'text-secondary'} block">16% off</span>
                </div>
              </div>
            </div>
            ` : ''}

            <!-- Live Indian PIN Code Serviceability Check (Compact when saved) -->
            <div class="p-3 rounded-xl bg-surface-container-low border border-[#e4e0d8] flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                ${hasSavedPin ? `
                  <div class="flex items-center gap-1.5 text-xs text-primary min-w-0">
                    <span class="material-symbols-outlined text-sm text-[#266b4e] shrink-0" aria-hidden="true">local_shipping</span>
                    <span class="truncate"><strong>PIN ${esc(pinInfo.pin)}</strong> (${esc(pinInfo.city)})</span>
                    <button type="button" onclick="window.togglePdpPincodeForm()" class="text-[11px] font-bold text-secondary hover:underline cursor-pointer shrink-0 ml-1">Change</button>
                  </div>
                ` : `
                  <label for="pdp-pincode-input" class="text-xs font-bold text-primary flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-sm text-primary" aria-hidden="true">local_shipping</span>
                    <span>Express Delivery &amp; Pickup Estimation</span>
                  </label>
                `}
                <span class="text-[11px] text-secondary font-semibold shrink-0">${isResinCat ? 'Solvent Safe Sealed' : 'Insured Packaging'}</span>
              </div>
              <div id="pdp-pincode-form-wrap" class="${hasSavedPin ? 'hidden ' : ''}flex flex-col gap-2">
                <form novalidate class="flex gap-2" onsubmit="event.preventDefault(); window.verifyPdpPincode();">
                  <input id="pdp-pincode-input" type="text" maxlength="6" aria-label="Enter 6-digit PIN code" value="${esc(pinInfo.pin)}" placeholder="Enter 6-digit PIN code" style="height: 40px; min-height: 40px;" class="min-w-0 flex-1 h-10 min-h-[40px] px-3 py-2 bg-white rounded-[10px] border border-[#d1d1d6] hover:border-gray-400 font-spec-numeral text-[13.5px] text-primary focus:outline-none focus:ring-1 focus:ring-primary/20 focus:border-primary transition-all box-border leading-normal">
                  <button type="submit" style="height: 40px; min-height: 40px;" class="px-4 h-10 min-h-[40px] rounded-[10px] bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container active:scale-95 transition-all cursor-pointer shrink-0 shadow-2xs">Verify</button>
                </form>
                <div id="pdp-pincode-result" class="p-2.5 rounded-lg bg-white border border-[#e4e0d8]/60 text-xs text-primary flex items-start gap-2">
                  <span class="material-symbols-outlined text-[#266b4e] text-base shrink-0 mt-0.5" aria-hidden="true">verified_user</span>
                  <span><strong>PIN ${esc(pinInfo.pin)} (${esc(pinInfo.city)})</strong> — Serviceable via ${esc(pinInfo.courier)}. Delivery charge &amp; dispatch details confirmed at checkout.</span>
                </div>
              </div>
            </div>

            <!-- Key Details Near Purchase Action (Compact 2-Column Dimensions & Contents) -->
            <div id="pdp-key-details-card" class="p-3 rounded-xl bg-white border border-[#e4e0d8] grid grid-cols-2 gap-3 text-xs">
              <div class="flex flex-col gap-0.5 min-w-0">
                <span class="text-[10.5px] font-semibold text-on-surface-variant uppercase tracking-wider">Dimensions / Size</span>
                <span class="font-bold text-primary truncate">${esc(activeSize?.label || product.specs?.dimensions || product.unitPriceLabel || 'Standard')}</span>
              </div>
              <div class="flex flex-col gap-0.5 min-w-0">
                <span class="text-[10.5px] font-semibold text-on-surface-variant uppercase tracking-wider">Package Contents</span>
                <span class="font-bold text-primary truncate">${esc(product.specs?.packageContents || product.unitPriceLabel || '1 Unit')}</span>
              </div>
            </div>
          </div>

          ${isResinCat ? `
          <!-- Frequently Paired Bundle (Resin Categories Only — Desktop Left Col Row 2, Mobile after Purchase) -->
          <div class="lg:col-span-6 lg:col-start-1 rounded-2xl p-4 bg-surface-container-low/80 border border-[#e4e0d8] flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-headline-sm text-base text-primary font-bold">Frequently Paired Bundle</h2>
              <span class="bg-secondary text-on-secondary font-spec-numeral text-[11px] px-2.5 py-0.5 rounded-full font-bold shrink-0">Save ₹349</span>
            </div>
            <div class="flex items-center justify-between gap-2 py-1 overflow-x-auto no-scrollbar">
              <div class="flex flex-col items-center text-center w-24 shrink-0">
                <img src="${esc(optimizeProductImgUrl(Store.IMAGES.ultraclearMain, 160))}" alt="UltraClear 3:1" class="w-16 h-16 rounded-lg object-cover border border-[#e4e0d8] bg-white p-0.5">
                <span class="text-[11px] font-semibold text-primary mt-1 truncate w-full">UltraClear 3:1</span>
                <span class="font-spec-numeral text-xs text-secondary font-bold">₹1,299</span>
              </div>
              <span class="material-symbols-outlined text-secondary" aria-hidden="true">add</span>
              <div class="flex flex-col items-center text-center w-24 shrink-0">
                <img src="${esc(optimizeProductImgUrl(Store.IMAGES.agateMold, 160))}" alt="Agate Mold" class="w-16 h-16 rounded-lg object-cover border border-[#e4e0d8] bg-white p-0.5">
                <span class="text-[11px] font-semibold text-primary mt-1 truncate w-full">Agate Mold</span>
                <span class="font-spec-numeral text-xs text-secondary font-bold">₹449</span>
              </div>
              <span class="material-symbols-outlined text-secondary" aria-hidden="true">add</span>
              <div class="flex flex-col items-center text-center w-24 shrink-0">
                <img src="${esc(optimizeProductImgUrl(Store.IMAGES.foilFlakes, 160))}" alt="Foil Flakes" class="w-16 h-16 rounded-lg object-cover border border-[#e4e0d8] bg-white p-0.5">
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
          ` : ''}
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
                  ...(product.brand && String(product.brand).trim() ? [['Brand', String(product.brand).trim()]] : []),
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

          ${isResinCat ? `
          <!-- Downloadable TDS & SDS Triggers (Resin Categories Only) -->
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
          ` : ''}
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
              <img src="${esc(optimizeProductImgUrl(activeImg, 128))}" alt="${esc(product.name)}" class="w-11 h-11 rounded-xl object-cover border border-[#e4e0d8] bg-surface-container shrink-0" loading="lazy">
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

    return { renderPdpView };
  }

  let api = null;

  global.VistaraPdp = {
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
    renderPdpView() {
      return api ? api.renderPdpView() : '';
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
