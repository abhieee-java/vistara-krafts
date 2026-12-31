(function (global) {
  'use strict';

  let deps = {};
  let Store = null;
  let AppState = null;
  let initialized = false;
  let isLinkingGoogleAccount = false;

  function esc(v) { return (deps.esc || global.esc || ((s) => String(s ?? '')))(v); }
  function renderActiveView(opts) { if (typeof (deps.renderActiveView || global.renderActiveView) === 'function') (deps.renderActiveView || global.renderActiveView)(opts); }
  function updateGlobalBadges() { if (typeof (deps.updateGlobalBadges || global.updateGlobalBadges) === 'function') (deps.updateGlobalBadges || global.updateGlobalBadges)(); }
  function renderUserAvatarHtml(opts) { return (deps.renderUserAvatarHtml || global.renderUserAvatarHtml)(opts); }
  function resolveUserAvatarUrl(auth, profile) { return typeof deps.resolveUserAvatarUrl === 'function' ? deps.resolveUserAvatarUrl(auth, profile) : ''; }
  function clearFormInlineErrors(formId) { if (typeof deps.clearFormInlineErrors === 'function') deps.clearFormInlineErrors(formId); }
  function setInlineFieldError(el, msg) { if (typeof deps.setInlineFieldError === 'function') deps.setInlineFieldError(el, msg); }
  function isValidEmailFormat(email) { return typeof deps.isValidEmailFormat === 'function' ? deps.isValidEmailFormat(email) : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '')); }
  function showInlineHint(anchorEl, msg, tone, ms) { if (typeof deps.showInlineHint === 'function') deps.showInlineHint(anchorEl, msg, tone, ms); }
  function getCurrentSupabaseUser() { return typeof deps.getCurrentSupabaseUser === 'function' ? deps.getCurrentSupabaseUser() : null; }

  function bindHandlers() {
    const window = global;
    const document = global.document;


  const GOOGLE_ICON_SVG = `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/></svg>`;

  window.handleConnectGoogleAccount = async function () {
    if (isLinkingGoogleAccount) return;
    const sb = window.VistaraSupabase?.getClient?.();
    if (!sb || !sb.auth || typeof sb.auth.linkIdentity !== 'function') {
      if (typeof window.showToast === 'function') {
        window.showToast('Could not connect Google account. Please try again.');
      }
      return;
    }

    isLinkingGoogleAccount = true;
    const btn = document.getElementById('connect-google-account-btn');
    if (btn) {
      btn.disabled = true;
      btn.classList.add('opacity-75', 'cursor-wait');
      btn.innerHTML = `${GOOGLE_ICON_SVG}<span>Connecting...</span>`;
    }

    try {
      sessionStorage.setItem('vk_route_before_auth', '#/profile');
      sessionStorage.setItem('vk_google_link_pending', '1');
    } catch (_e) {}

    try {
      const cleanPath = window.location.pathname === '/index.html' ? '/' : window.location.pathname;
      const redirectTo = window.location.origin + cleanPath;
      const { error } = await sb.auth.linkIdentity({
        provider: 'google',
        options: { redirectTo }
      });
      if (error) {
        try { sessionStorage.removeItem('vk_google_link_pending'); } catch (_e) {}
        isLinkingGoogleAccount = false;
        const msg = String(error.message || error.code || '').toLowerCase();
        const isAlreadyLinked = error.code === 'identity_already_exists' || msg.includes('identity_already_exists') || msg.includes('already linked') || msg.includes('already exists');
        if (typeof window.showToast === 'function') {
          window.showToast(
            isAlreadyLinked
              ? 'This Google account is already linked to another Vistāra Krafts account.'
              : 'Could not connect Google account. Please try again.'
          );
        }
        renderActiveView({ preserveScroll: true });
      }
    } catch (err) {
      try { sessionStorage.removeItem('vk_google_link_pending'); } catch (_e) {}
      isLinkingGoogleAccount = false;
      const msg = String(err?.message || err?.code || '').toLowerCase();
      const isAlreadyLinked = msg.includes('identity_already_exists') || msg.includes('already linked') || msg.includes('already exists');
      if (typeof window.showToast === 'function') {
        window.showToast(
          isAlreadyLinked
            ? 'This Google account is already linked to another Vistāra Krafts account.'
            : 'Could not connect Google account. Please try again.'
        );
      }
      renderActiveView({ preserveScroll: true });
    }
  };

  function renderProfileView() {
    const profile = Store.getPatronProfile();
    const isAuth = typeof Store.isAuthenticated === 'function' ? Store.isAuthenticated() : false;
    const auth = (typeof Store.getAuthSession === 'function' && Store.getAuthSession()) || {};

    const activeName = String((isAuth ? (auth.name || profile.name) : 'Vistāra Studio Guest') || '').trim();
    const inputName = isAuth ? String(auth.name || profile.name || '').trim() : '';
    const activeEmail = isAuth ? String(auth.email || profile.email || '').trim() : '';
    const activePhone = isAuth ? String(auth.phone || profile.phone || '').trim() : '';
    const activeAddress = isAuth ? String(auth.address || profile.defaultAddress || '').trim() : '';
    const activeCity = isAuth ? String(auth.city || profile.city || '').trim() : '';
    const rawPin = isAuth ? String(auth.pincode || profile.pincode || '').trim() : '';
    const pinMatch = activeAddress ? activeAddress.match(/\b([1-9][0-9]{5})\b/) : null;
    const activePincode = rawPin || (pinMatch ? pinMatch[1] : '');
    const userInitial = (activeName[0] || activeEmail[0] || 'V').toUpperCase();
    const profileAvatarUrl = resolveUserAvatarUrl(auth, profile);
    const profileAvatarHtml = renderUserAvatarHtml({
      avatarUrl: profileAvatarUrl,
      initial: userInitial,
      alt: activeName || 'Patron',
      containerClass: 'w-10 h-10 sm:w-11 sm:h-11 rounded-full shadow-2xs border border-white',
      fallbackClass: 'bg-gradient-to-br from-[#031a38] via-[#1b2f4e] to-[#775928] text-white font-bold text-sm sm:text-base'
    });

    return `
      <div class="route-view-enter flex flex-col w-full max-w-2xl mx-auto px-3.5 sm:px-6 pt-2.5 pb-3.5 sm:pt-4 sm:pb-5 gap-3">
        <!-- Top Navigation -->
        <nav aria-label="Profile Breadcrumb Navigation" class="flex items-center justify-between gap-3">
          <button type="button" onclick="window.handleBackButton('home')" aria-label="Go back to home" class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700 hover:text-gray-900 h-9 min-h-[36px] px-3 rounded-[10px] bg-white border border-[#d1d1d6] shadow-2xs hover:border-gray-400 active:scale-95 transition cursor-pointer">
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
            <span>Home</span>
          </button>
          <button type="button" onclick="window.navigateTo('orders')" aria-label="View order history" class="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-[#06244c] h-9 min-h-[36px] px-3 rounded-[10px] bg-white border border-[#d1d1d6] shadow-2xs hover:border-gray-400 active:scale-95 transition cursor-pointer">
            <span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">package_2</span>
            <span>My Orders</span>
            <span class="text-xs text-gray-400">→</span>
          </button>
        </nav>

        <!-- 1. Apple-Standard Patron Identity Card -->
        <section aria-labelledby="patron-identity-heading" class="p-3.5 sm:p-4 bg-white border border-[#d1d1d6] rounded-[12px] shadow-2xs flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <div class="relative shrink-0">
              ${profileAvatarHtml}
              ${isAuth ? `
                <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#266b4e] text-white flex items-center justify-center border border-white shadow-2xs" title="Verified Customer">
                  <span class="material-symbols-outlined text-[9px]" aria-hidden="true">check</span>
                </span>
              ` : ''}
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <h1 id="patron-identity-heading" class="text-[14px] sm:text-[15px] text-gray-900 font-bold tracking-tight truncate">
                  ${esc(activeName || 'Customer Profile')}
                </h1>
              </div>
              <p class="text-[12px] text-gray-500 truncate leading-snug">
                ${esc(activeEmail || activePhone || 'Sign in to sync your delivery address across devices')}
              </p>
            </div>
          </div>

          <div class="shrink-0">
            ${isAuth ? '' : `
              <button type="button" onclick="window.openCloudflareAuthModal(false)" aria-label="Sign in to your account" class="h-8 min-h-[32px] px-3 rounded-[8px] bg-primary hover:bg-[#06244c] text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition active:scale-95 shadow-2xs">
                <span class="material-symbols-outlined text-[14px]" aria-hidden="true">login</span>
                <span>Sign In</span>
              </button>
            `}
          </div>
        </section>

        <!-- 2. Apple Form Card: Delivery Coordinates & Contact -->
        <section aria-labelledby="profile-form-heading" class="p-3 sm:p-4 bg-white border border-[#d1d1d6] rounded-[12px] shadow-2xs flex flex-col gap-2">
          <div class="flex items-center justify-between pb-1.5 border-b border-gray-100">
            <h2 id="profile-form-heading" class="text-[12.5px] font-bold text-gray-900 tracking-tight flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">local_shipping</span>
              <span>Delivery Coordinates</span>
            </h2>
            <span class="text-[11px] text-gray-400 font-normal">Auto-applies at checkout</span>
          </div>

          <form novalidate id="account-profile-form" onsubmit="window.saveAccountProfile(event)" class="flex flex-col gap-2">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <!-- Full Name -->
              <div class="flex flex-col gap-0.5">
                <label for="acc-prof-name" class="text-[11.5px] font-semibold text-gray-700 block">
                  Full Name <span class="text-[#9e3322]">*</span>
                </label>
                <input id="acc-prof-name" type="text" required value="${esc(inputName)}" placeholder="e.g. Meera Kapoor" style="height: 38px; min-height: 38px;" class="w-full h-[38px] min-h-[38px] px-3 py-1.5 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-1 focus:ring-primary/20 text-[13.5px] sm:text-[14px] text-gray-900 placeholder:text-gray-400 placeholder:text-[13px] transition-all outline-none box-border leading-normal">
              </div>

              <!-- Mobile / WhatsApp -->
              <div class="flex flex-col gap-0.5">
                <label for="acc-prof-phone" class="text-[11.5px] font-semibold text-gray-700 block">
                  Mobile Number <span class="text-[#9e3322]">*</span>
                </label>
                <div style="height: 38px; min-height: 38px;" class="flex items-center w-full h-[38px] min-h-[38px] rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20 overflow-hidden transition-all box-border">
                  <span class="px-2.5 h-full flex items-center text-[12.5px] font-semibold text-gray-700 border-r border-[#e4e0d8] bg-[#faf8f5] shrink-0 select-none">+91</span>
                  <input id="acc-prof-phone" type="tel" inputmode="numeric" maxlength="10" pattern="[0-9]{10}" required value="${esc(window.sanitizeIndianPhone(activePhone))}" placeholder="10-digit mobile number" oninput="this.value = window.sanitizeIndianPhone ? window.sanitizeIndianPhone(this.value) : this.value.replace(/\D/g,'').slice(0,10)" class="flex-1 min-w-0 h-full px-3 py-1.5 bg-transparent font-spec-numeral text-[13.5px] sm:text-[14px] text-gray-900 placeholder:text-gray-400 placeholder:text-[13px] outline-none box-border leading-normal">
                </div>
              </div>
            </div>

            <!-- Email Address -->
            <div class="flex flex-col gap-0.5">
              <label for="acc-prof-email" class="text-[11.5px] font-semibold text-gray-700 block">
                Email Address (for invoices &amp; tracking) <span class="text-[#9e3322]">*</span>
              </label>
              <input id="acc-prof-email" type="email" required value="${esc(activeEmail)}" placeholder="you@example.com" style="height: 38px; min-height: 38px;" class="w-full h-[38px] min-h-[38px] px-3 py-1.5 rounded-[10px] bg-white border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-1 focus:ring-primary/20 text-[13.5px] sm:text-[14px] text-gray-900 placeholder:text-gray-400 placeholder:text-[13px] transition-all outline-none box-border leading-normal">
            </div>

            <!-- Street address (matches Checkout layout) -->
            <div class="flex flex-col gap-0.5">
              <div class="flex items-center justify-between gap-2">
                <label for="acc-prof-address" class="text-[12px] leading-[1.3] font-semibold text-gray-800 block">
                  Street address
                </label>
                <span class="text-[10px] text-[#266b4e] font-semibold">Express Surface / Speed Post</span>
              </div>
              <textarea id="acc-prof-address" rows="1" required autocomplete="shipping street-address" placeholder="House no., street, locality" oninput="window.syncAutoGrowTextarea && window.syncAutoGrowTextarea(this)" onpaste="requestAnimationFrame(() => window.syncAutoGrowTextarea && window.syncAutoGrowTextarea(this))" style="height: 40px; overflow-y: hidden;" class="w-full min-h-[40px] py-2 px-3 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] resize-none transition-colors outline-none leading-[22px] box-border">${esc(activeAddress)}</textarea>
            </div>

            <!-- City & PIN code (matches Checkout layout) -->
            <div class="vk-city-pin-grid">
              <div class="flex flex-col gap-0.5 min-w-0">
                <label for="acc-prof-city" class="text-[12px] leading-[1.3] font-semibold text-gray-800 block">
                  City
                </label>
                <input id="acc-prof-city" type="text" required autocomplete="shipping address-level2" value="${esc(activeCity)}" placeholder="City" class="w-full min-h-[38px] h-[38px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal">
              </div>
              <div class="flex flex-col gap-0.5 min-w-0">
                <label for="acc-prof-pincode" class="text-[12px] leading-[1.3] font-semibold text-gray-800 block">
                  PIN code
                </label>
                <input id="acc-prof-pincode" type="text" inputmode="numeric" required maxlength="6" pattern="[1-9][0-9]{5}" autocomplete="shipping postal-code" value="${esc(activePincode)}" placeholder="6 digits" class="w-full min-h-[38px] h-[38px] px-3 py-1.5 rounded-xl border border-[#d1d1d6] hover:border-gray-400 focus:border-primary focus:ring-2 focus:ring-primary/25 font-spec-numeral text-[16px] text-gray-900 bg-white placeholder:text-gray-400 placeholder:text-[16px] transition-colors outline-none box-border leading-normal">
              </div>
            </div>

            <!-- Save Action & Privacy Seal -->
            <div class="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1.5 border-t border-gray-100">
              <div id="acc-prof-status" class="text-[11px] text-gray-500 flex items-center gap-1.5 text-center sm:text-left">
                <span class="material-symbols-outlined text-[14px] text-[#266b4e]" aria-hidden="true">verified_user</span>
                <span>Address securely stored under DPDP Act 2023</span>
              </div>
              <button type="submit" aria-label="Save updated profile and delivery details" style="height: 40px; min-height: 40px;" class="btn-shimmer w-full sm:w-auto min-h-[40px] h-10 px-5 py-2 rounded-[10px] bg-primary text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#06244c] active:scale-[0.98] transition shadow-xs">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">save</span>
                <span>Save Details</span>
              </button>
            </div>
          </form>
        </section>

        ${isAuth ? (() => {
          const googleIdentity = getCurrentSupabaseUser()?.identities?.find((id) => id.provider === 'google');
          const hasGoogle = Boolean(googleIdentity);
          const linkedGoogleEmail = googleIdentity?.identity_data?.email || getCurrentSupabaseUser()?.email || activeEmail || '';
          return `
        <!-- Connected Accounts -->
        <section id="connected-accounts-section" aria-labelledby="connected-accounts-heading" class="p-3.5 sm:p-5 bg-white border border-[#d1d1d6] rounded-[12px] shadow-2xs flex flex-col gap-3">
          <div class="flex items-center justify-between pb-2 border-b border-gray-100">
            <h2 id="connected-accounts-heading" class="text-[12.5px] font-bold text-gray-900 tracking-tight flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px] text-secondary" aria-hidden="true">link</span>
              <span>Connected Accounts</span>
            </h2>
            <span class="text-[11px] text-gray-400 font-normal">Sign-in &amp; Security</span>
          </div>
          ${hasGoogle ? `
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-9 h-9 rounded-full bg-[#faf8f5] border border-[#e6e2d8] flex items-center justify-center shrink-0">
                  ${GOOGLE_ICON_SVG}
                </span>
                <div class="min-w-0">
                  <p class="text-[13px] font-semibold text-gray-900">Google Account</p>
                  ${linkedGoogleEmail ? `<p class="text-[11.5px] text-gray-500 truncate">${esc(linkedGoogleEmail)}</p>` : ''}
                </div>
              </div>
              <span class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#266b4e] text-[11px] font-semibold">Connected</span>
            </div>
          ` : `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p class="text-[12px] text-gray-600 leading-relaxed">
                Link your Google account for faster, safer sign-in. Your orders and address stay on this same account.
              </p>
              <button id="connect-google-account-btn" type="button" onclick="window.handleConnectGoogleAccount()" ${isLinkingGoogleAccount ? 'disabled' : ''} style="height: 40px; min-height: 40px;" class="w-full sm:w-auto min-h-[40px] h-10 px-4 py-2 rounded-[10px] bg-primary hover:bg-[#06244c] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.98] shadow-xs shrink-0 ${isLinkingGoogleAccount ? 'opacity-75 cursor-wait' : ''}">
                ${GOOGLE_ICON_SVG}
                <span>${isLinkingGoogleAccount ? 'Connecting...' : 'Connect Google Account'}</span>
              </button>
            </div>
          `}
        </section>
          `;
        })() : ''}

        <!-- 3. Account Settings & Deletion Request -->
        <section id="account-settings-section" aria-labelledby="account-settings-heading" class="p-3.5 sm:p-5 bg-white border border-[#d1d1d6] rounded-[12px] shadow-2xs flex flex-col gap-3">
          <div class="flex items-center justify-between pb-2 border-b border-gray-100">
            <h2 id="account-settings-heading" class="text-[12.5px] font-bold text-gray-900 tracking-tight flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px] text-[#9e3322]" aria-hidden="true">manage_accounts</span>
              <span>Account Settings</span>
            </h2>
            <span class="text-[11px] text-gray-400 font-normal">Privacy &amp; Data</span>
          </div>

          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-0.5">
              <p class="text-[13px] font-semibold text-gray-900">Delete your Vistāra Krafts account</p>
              <p class="text-[11.5px] text-gray-500 leading-relaxed">
                ${isAuth
                  ? 'You will have 90 days to restore your account before permanent deletion.'
                  : 'Sign in to manage or delete your account.'}
              </p>
            </div>
            ${isAuth ? `
              <button id="request-account-deletion-btn" type="button" onclick="window.openAccountDeletionModal()" class="min-h-[40px] px-4 py-2 rounded-[10px] bg-red-50 hover:bg-red-100 border border-red-200 text-[#9e3322] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95 shrink-0">
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">delete_forever</span>
                <span>Request Account Deletion</span>
              </button>
            ` : ''}
          </div>
        </section>
      </div>
    `;
  }

  window.toggleAccountProfileEdit = function () {
    AppState.editingAccountProfile = !AppState.editingAccountProfile;
    renderActiveView();
  };

  window.saveAccountProfile = async function (ev) {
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
    const rawDefaultAddress = addrEl?.value.trim() || '';
    const defaultAddress = rawDefaultAddress.replace(/\s*-\s*[1-9][0-9]{5}\s*$/, '').trim() || rawDefaultAddress;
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

    const saveBtn = document.querySelector('#account-profile-form button[type="submit"]');
    const origBtnHtml = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span>Saving...</span>';
    }

    Store.savePatronProfile({ name, phone, email, defaultAddress, address: defaultAddress, city, pincode });
    if (typeof Store.clearCheckoutDraft === 'function') {
      Store.clearCheckoutDraft();
    }

    let dbFailed = false;
    const existingAuth = (typeof Store.getAuthSession === 'function' && Store.getAuthSession()) || null;
    const authUserId = (existingAuth && existingAuth.userId) || (getCurrentSupabaseUser() && getCurrentSupabaseUser().id) || '';
    if (authUserId && window.VistaraSupabase && typeof window.VistaraSupabase.upsertProfile === 'function') {
      try {
        const dbRes = await window.VistaraSupabase.upsertProfile({
          id: authUserId,
          email: (existingAuth && existingAuth.email) || email,
          full_name: name,
          phone,
          address: defaultAddress,
          city,
          pincode,
          wishlist: typeof Store.getWishlist === 'function' ? Store.getWishlist() : []
        });
        if (dbRes && dbRes.error) {
          dbFailed = true;
          console.warn('[Vistāra Profile] Save to DB error:', dbRes.error.message || dbRes.error);
        }
      } catch (err) {
        dbFailed = true;
        console.warn('[Vistāra Profile] Save to DB exception:', err);
      }
    }

    if (saveBtn && saveBtn.isConnected) {
      saveBtn.disabled = false;
      saveBtn.innerHTML = origBtnHtml;
    }
    AppState.editingAccountProfile = false;
    updateGlobalBadges();
    renderActiveView({ preserveScroll: true });
    if (typeof window.showToast === 'function') {
      if (dbFailed) {
        window.showToast('Could not save', 'Check your connection and try again.');
      } else {
        window.showToast('Profile saved', 'Your details have been saved.');
      }
    }
  };

    return { renderProfileView };
  }

  let api = null;

  global.VistaraProfile = {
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
    renderProfileView() {
      if (!api) return '';
      return api.renderProfileView();
    },
    resetLinkingState() {
      isLinkingGoogleAccount = false;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
