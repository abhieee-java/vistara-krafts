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
  function updateGlobalBadges() { if (typeof (deps.updateGlobalBadges || global.updateGlobalBadges) === 'function') (deps.updateGlobalBadges || global.updateGlobalBadges)(); }
  function compressStudioFileToWebp(file) { return deps.compressStudioFileToWebp(file); }

  function bindHandlers() {
    const window = global;
    const document = global.document;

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
      window.showToast('Enquiry not found', 'Please refresh the page and try again.');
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
                    <div class="flex items-center w-full h-9 rounded-lg bg-white border border-[#e4e0d8] focus-within:border-primary overflow-hidden">
                      <span class="px-2 h-full flex items-center text-[11px] font-semibold text-primary/80 border-r border-[#e4e0d8] bg-[#faf8f5] shrink-0 select-none">+91</span>
                      <input id="studio-req-phone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" value="${esc(window.sanitizeIndianPhone(prefill.phone))}" placeholder="10-digit mobile" oninput="this.value = window.sanitizeIndianPhone ? window.sanitizeIndianPhone(this.value) : this.value.replace(/\D/g,'').slice(0,10)" class="flex-1 min-w-0 h-full px-2 bg-transparent text-xs text-primary outline-none">
                    </div>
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
                <div class="flex flex-col h-full overflow-hidden bg-transparent rounded-2xl">
                  <div class="w-full aspect-square p-0 m-0 border-0 rounded-t-2xl rounded-b-none skeleton-box"></div>
                  <div class="bg-white border-x border-b border-t-0 border-[#e4e0d8] rounded-b-2xl rounded-t-none px-2.5 pt-2 pb-2.5 flex flex-col flex-1 gap-1.5">
                    <div class="flex flex-col gap-1 py-0.5">
                      <div class="h-3 w-5/6 rounded-full skeleton-box"></div>
                      <div class="h-3 w-2/3 rounded-full skeleton-box"></div>
                    </div>
                    <div class="max-sm:hidden block h-2.5 w-1/2 rounded-full skeleton-box"></div>
                    <div class="mt-auto pt-1 flex items-end justify-between gap-1.5">
                      <div class="flex flex-col gap-1 min-w-0">
                        <div class="h-4 w-12 rounded skeleton-box"></div>
                        <div class="h-2.5 w-14 rounded skeleton-box"></div>
                      </div>
                      <div class="h-8 w-14 rounded-lg skeleton-box shrink-0"></div>
                    </div>
                  </div>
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
                const badgeText = String(piece.badge || '').trim();
                const isFav = Store.isWishlisted(piece.id);
                const sellPrice = Number(piece.basePrice || 0);
                const regPrice = Number(piece.regularPrice || 0);
                const hasDiscount = regPrice > sellPrice && sellPrice > 0;
                const discountPct = hasDiscount ? Math.round(((regPrice - sellPrice) / regPrice) * 100) : 0;
                const prodReviews = (AppState.reviews && AppState.reviews[piece.id]) || [];
                const reviewsCount = prodReviews.length;
                const avgRating = reviewsCount > 0
                  ? (prodReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / reviewsCount).toFixed(1)
                  : null;
                return `
                  <article data-studio-piece-id="${esc(piece.id)}" class="catalog-card-fullbleed product-card-contain flex flex-col h-full overflow-hidden bg-transparent rounded-2xl relative group">
                    <div class="catalog-card-media relative w-full aspect-square p-0 m-0 border-0 rounded-t-2xl rounded-b-none bg-surface-container-low overflow-hidden cursor-pointer" onclick="window.navigateTo('product', '${esc(piece.id)}')">
                      ${photo
                        ? `<img src="${esc(optimizeProductImgUrl(photo, 480))}" alt="${esc(piece.title)}" width="400" height="400" loading="${idx < 4 ? 'eager' : 'lazy'}" decoding="async" class="w-full h-full object-cover block transition-transform duration-500 group-hover:scale-105">`
                        : `<div class="w-full h-full flex items-center justify-center text-[11px] font-medium text-on-surface-variant">Vistāra Studio</div>`}
                      ${badgeText ? `
                      <div class="absolute top-2 left-2 max-w-[calc(100%-2.75rem)] flex flex-col gap-0.5 pointer-events-none">
                        <span class="px-1.5 py-0.5 rounded-md bg-primary/90 text-on-primary font-label-sm text-[8.5px] sm:text-[9px] font-semibold tracking-normal shadow-2xs leading-tight truncate block">${esc(badgeText)}</span>
                      </div>
                      ` : ''}
                      <button type="button" aria-label="Save to Wishlist" data-wishlist-btn="${esc(piece.id)}" onclick="event.stopPropagation(); window.handleWishlistToggle(event, '${esc(piece.id)}')" class="absolute top-2 right-2 z-10 w-10 h-10 min-w-[40px] min-h-[40px] p-2 bg-transparent border-0 flex items-center justify-center ${isFav ? 'text-[#9e3322]' : 'text-white'} hover:scale-110 active:scale-95 transition-transform cursor-pointer" title="Save to Wishlist">
                        <svg class="w-4 h-4 ${isFav ? 'fill-[#9e3322]' : 'fill-none'} filter drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] transition-colors" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
                        </svg>
                      </button>
                      ${avgRating ? `
                      <div class="absolute bottom-1.5 left-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-white/[0.92] backdrop-blur-sm text-[10px] leading-none shadow-2xs pointer-events-none">
                        <span class="material-symbols-outlined text-secondary text-[11px]" style="font-variation-settings: 'FILL' 1;" aria-hidden="true">star</span>
                        <span class="font-spec-numeral font-bold text-primary">${avgRating}</span>
                        <span class="font-spec-numeral text-outline">(${reviewsCount})</span>
                      </div>
                      ` : ''}
                    </div>

                    <div class="bg-white border-x border-b border-t-0 border-[#e4e0d8] rounded-b-2xl rounded-t-none px-2.5 pt-2 pb-2.5 flex flex-col flex-1 gap-1">
                      <h2 class="font-title-md text-[12.5px] sm:text-[13.5px] leading-tight text-primary font-semibold tracking-[-0.015em] line-clamp-2 cursor-pointer hover:text-secondary transition-colors break-words" onclick="window.navigateTo('product', '${esc(piece.id)}')">
                        ${esc(piece.title)}
                      </h2>
                      ${piece.shortDescription ? `<p class="max-sm:hidden text-[10px] text-on-surface-variant line-clamp-1 truncate leading-snug">${esc(piece.shortDescription)}</p>` : ''}

                      <div class="mt-auto pt-1 flex items-end justify-between gap-1.5">
                        <div class="flex flex-col min-w-0">
                          <span class="font-spec-numeral text-[14.5px] sm:text-[16px] text-primary font-bold leading-none">${formatINR(sellPrice)}</span>
                          ${hasDiscount ? `
                          <div class="flex items-baseline gap-1 mt-0.5 flex-wrap">
                            <span class="font-spec-numeral text-[10px] text-outline line-through leading-none">${formatINR(regPrice)}</span>
                            <span class="font-spec-numeral text-[9.5px] font-bold text-[#9e3322] leading-none">${discountPct}% OFF</span>
                          </div>
                          ` : ''}
                        </div>
                        <div class="shrink-0">
                          <button type="button" aria-label="Buy Now" onclick="event.stopPropagation(); window.buyNowCustomOrderPiece('${esc(piece.id)}')" class="vk-bag-add catalog-quick-add-btn h-8 min-h-[32px] px-2.5 sm:px-3 rounded-lg bg-primary hover:bg-primary-container text-on-primary cursor-pointer text-[11px] font-bold inline-flex items-center justify-center gap-1 active:scale-[0.96] transition-all shadow-2xs">
                            <span class="leading-none">Buy</span>
                          </button>
                        </div>
                      </div>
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
      AppState.customBuilder.uploadError = 'Please upload a JPG, PNG, or WebP photo.';
      updateCustomBuilderView();
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      AppState.customBuilder.uploadError = 'Please choose an image under 20MB.';
      updateCustomBuilderView();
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
      } else {
        b.referencePhotoUrl = finalUrl;
        b.referencePhotoName = file.name;
        b.referencePhotoSizeKb = Math.round(file.size / 1024);
        b.uploadingRefPhoto = false;
      }
    } catch (err) {
      console.error('[CustomKeepsake] Upload error:', err);
      if (photoType === 'item') {
        b.uploadingItemPhoto = false;
      } else {
        b.uploadingRefPhoto = false;
      }
      b.uploadError = 'We could not upload your photo. Please check your connection and try again.';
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
    window.showToast('Added to bag', `${formatINR(total)} • Pickup details saved`);
    window.navigateTo('cart');
  };

    return { renderCustomStudioView, updateCustomBuilderView };
  }

  let api = null;

  global.VistaraCustomStudio = {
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
    renderCustomStudioView() {
      if (!api) return '';
      return api.renderCustomStudioView();
    },
    updateCustomBuilderView() {
      if (api && typeof api.updateCustomBuilderView === 'function') {
        api.updateCustomBuilderView();
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
