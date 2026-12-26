/**
 * Vistāra Krafts — Lazy-Loaded Auth Modals Module (auth-modals.js)
 * Extracted from app.js to keep initial storefront bundle lean.
 * Initialized via window.VistaraAuthModals.init(deps).
 */
(function () {
  'use strict';

  let _deps = null;
  let _initialized = false;

  // Bind closure deps to local identifiers inside the module scope
  let Store;
  let AppState;
  let syncBodyModalLock;
  let updateGlobalBadges;
  let renderActiveView;
  let updateNavHighlight;
  let syncAdaptiveNavigation;
  let clearInlineFieldError;
  let setInlineFieldError;
  let clearFormInlineErrors;
  let isValidEmailFormat;
  let flashButtonLabel;
  let showInlineHint;

  function init(deps) {
    _deps = deps || {};
    Store = _deps.Store;
    AppState = _deps.AppState;
    syncBodyModalLock = _deps.syncBodyModalLock;
    updateGlobalBadges = _deps.updateGlobalBadges;
    renderActiveView = _deps.renderActiveView;
    updateNavHighlight = _deps.updateNavHighlight;
    syncAdaptiveNavigation = _deps.syncAdaptiveNavigation;
    clearInlineFieldError = _deps.clearInlineFieldError;
    setInlineFieldError = _deps.setInlineFieldError;
    clearFormInlineErrors = _deps.clearFormInlineErrors;
    isValidEmailFormat = _deps.isValidEmailFormat;
    flashButtonLabel = _deps.flashButtonLabel;
    showInlineHint = _deps.showInlineHint;
    if (_initialized) return window.VistaraAuthModals;
    _initialized = true;
    installHandlers();
    return window.VistaraAuthModals;
  }

  function installHandlers() {
  let gisInitialized = false;
  let appleSdkInitialized = false;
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
          _deps.setLastGisCredential(response.credential);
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
    if (typeof window.clearAuthError === 'function') {
      window.clearAuthError();
    } else if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
      document.getElementById('cf-auth-error-box')?.classList.add('hidden');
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
      const currentEmail = document.getElementById('cf-auth-email')?.value.trim() || '';
      if (typeof syncForgotResetButtonCountdown === 'function') syncForgotResetButtonCountdown(currentEmail);
    } else {
      if (typeof stopForgotResetCountdown === 'function') stopForgotResetCountdown();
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
      credential: _deps.getLastGisCredential()
    });
    const errEl = document.getElementById('cf-auth-error');
    if (!res.valid) {
      window.showAuthError(res.message);
      return;
    }
    if (typeof window.clearAuthError === 'function') {
      window.clearAuthError();
    } else if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
      document.getElementById('cf-auth-error-box')?.classList.add('hidden');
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
      window.showToast(`Signed in as ${res.session.name}`, 'Signed in with Google.');
      window.openCheckoutModal();
      return;
    }

    window.showToast(`Signed in as ${res.session.name}`, 'Signed in with Google.');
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
    if (isForgotAuthMode && typeof syncForgotResetButtonCountdown === 'function') {
      syncForgotResetButtonCountdown(emailInput);
    }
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
    if (typeof window.clearAuthError === 'function') {
      window.clearAuthError();
    } else if (errEl) {
      errEl.textContent = '';
      errEl.classList.add('hidden');
      document.getElementById('cf-auth-error-box')?.classList.add('hidden');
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
  let forgotResetTimer = null;
  let pendingRecoveryAuthSession = null;

  const EMAIL_LOCK_STORAGE_KEY = 'vk_email_lock_v1';
  const OTP_ACTIVE_LOCK_SECONDS = 15 * 60;
  const RESET_ACTIVE_LOCK_SECONDS = 60 * 60;

  function readEmailLocksMap() {
    try {
      const raw = localStorage.getItem(EMAIL_LOCK_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_e) {
      return {};
    }
  }

  function getEmailLock(kind, email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return 0;
    const key = `${kind}:${cleanEmail}`;
    const map = readEmailLocksMap();
    const expMs = Number(map[key] || 0);
    const remainingSec = Math.ceil((expMs - Date.now()) / 1000);
    if (remainingSec <= 0) {
      if (map[key]) {
        delete map[key];
        try { localStorage.setItem(EMAIL_LOCK_STORAGE_KEY, JSON.stringify(map)); } catch (_e) {}
      }
      return 0;
    }
    return remainingSec;
  }

  function setEmailLock(kind, email, seconds) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const ttlSec = Math.max(1, Math.ceil(Number(seconds) || 0));
    if (!cleanEmail || !ttlSec) return;
    const map = readEmailLocksMap();
    map[`${kind}:${cleanEmail}`] = Date.now() + ttlSec * 1000;
    try { localStorage.setItem(EMAIL_LOCK_STORAGE_KEY, JSON.stringify(map)); } catch (_e) {}
  }

  function clearEmailLock(kind, email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return;
    const map = readEmailLocksMap();
    if (map[`${kind}:${cleanEmail}`]) {
      delete map[`${kind}:${cleanEmail}`];
      try { localStorage.setItem(EMAIL_LOCK_STORAGE_KEY, JSON.stringify(map)); } catch (_e) {}
    }
  }

  function formatEmailLockRemaining(seconds) {
    const total = Math.max(1, Math.ceil(Number(seconds) || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
    return `${secs}s`;
  }

  function syncOtpResendCountdown(email) {
    const resendBtn = document.getElementById('cf-auth-otp-resend-btn');
    if (resendCooldownTimer) {
      clearInterval(resendCooldownTimer);
      resendCooldownTimer = null;
    }
    if (!resendBtn) return;

    const updateBtn = () => {
      const rem = getEmailLock('otp', email);
      if (rem > 0) {
        resendBtn.disabled = true;
        resendBtn.classList.add('opacity-50', 'cursor-not-allowed');
        resendBtn.textContent = `Resend in ${formatEmailLockRemaining(rem)}`;
        return true;
      }
      resendBtn.disabled = false;
      resendBtn.classList.remove('opacity-50', 'cursor-not-allowed');
      resendBtn.textContent = 'Resend Code';
      return false;
    };

    if (updateBtn()) {
      resendCooldownTimer = setInterval(() => {
        if (!updateBtn()) {
          clearInterval(resendCooldownTimer);
          resendCooldownTimer = null;
        }
      }, 1000);
    }
  }

  function stopForgotResetCountdown() {
    if (forgotResetTimer) {
      clearInterval(forgotResetTimer);
      forgotResetTimer = null;
    }
    const submitBtn = document.getElementById('cf-auth-submit-btn');
    if (submitBtn && isForgotAuthMode) {
      submitBtn.disabled = false;
      submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
      submitBtn.textContent = 'Send Reset Link';
    }
  }

  function syncForgotResetButtonCountdown(email) {
    if (forgotResetTimer) {
      clearInterval(forgotResetTimer);
      forgotResetTimer = null;
    }
    const submitBtn = document.getElementById('cf-auth-submit-btn');
    if (!submitBtn || !isForgotAuthMode) return;

    const updateBtn = () => {
      if (!isForgotAuthMode) return false;
      const rem = getEmailLock('reset', email);
      if (rem > 0) {
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-60', 'cursor-not-allowed');
        submitBtn.textContent = `Wait ${formatEmailLockRemaining(rem)}`;
        return true;
      }
      submitBtn.disabled = false;
      submitBtn.classList.remove('opacity-60', 'cursor-not-allowed');
      submitBtn.textContent = 'Send Reset Link';
      return false;
    };

    if (updateBtn()) {
      forgotResetTimer = setInterval(() => {
        if (!updateBtn()) {
          clearInterval(forgotResetTimer);
          forgotResetTimer = null;
        }
      }, 1000);
    }
  }

  async function dispatchVerificationOtp(email, name = '') {
    const activeRemaining = getEmailLock('otp', email);
    if (activeRemaining > 0) {
      syncOtpResendCountdown(email);
      window.showOtpError(`A verification code was already sent to ${email} and is still valid for ${formatEmailLockRemaining(activeRemaining)}. Please check your inbox or wait until it expires.`);
      return { ok: false, locked: true, retryAfter: activeRemaining };
    }

    try {
      const r = await fetch('/api/send-verification-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name })
      });
      const resData = await r.json().catch(() => ({}));
      if (!r.ok || resData?.rateLimited || !resData?.success) {
        const retryAfter = Number(resData?.retryAfter || 0) || OTP_ACTIVE_LOCK_SECONDS;
        setEmailLock('otp', email, retryAfter);
        syncOtpResendCountdown(email);
        window.showOtpError(resData?.error || `Please wait ${formatEmailLockRemaining(retryAfter)} before requesting another verification code.`);
        return { ok: false, rateLimited: true, retryAfter };
      }

      const lockSeconds = Number(resData?.expiresInSeconds || 0) || OTP_ACTIVE_LOCK_SECONDS;
      setEmailLock('otp', email, lockSeconds);
      syncOtpResendCountdown(email);
      return { ok: true, resData };
    } catch (err) {
      window.showOtpError('Unable to send verification code right now. Please check your connection and try again.');
      return { ok: false, error: err };
    }
  }

  window.openEmailOtpStep = function (email, meta = {}) {
    pendingEmailOtpPayload = { email, ...meta };
    const label = document.getElementById('cf-auth-otp-email-label');
    if (label) label.textContent = email;
    const otpInput = document.getElementById('cf-auth-otp-input');
    if (otpInput) {
      otpInput.value = '';
    }
    const submitBtn = document.getElementById('cf-auth-otp-submit-btn');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verify & Continue';
    }
    window.clearOtpError();
    syncOtpResendCountdown(email);
    window.showAuthStep('otp');

    const initSigil = () => {
      if (typeof window.__vkSetOtpValue === 'function') window.__vkSetOtpValue('');
      if (typeof window.__vkSetOtpPhase === 'function') window.__vkSetOtpPhase('idle');
      setTimeout(() => {
        if (typeof window.__vkFocusOtp === 'function') window.__vkFocusOtp();
      }, 120);
    };
    if (typeof window.__vkSetOtpPhase === 'function') {
      initSigil();
    } else if (typeof window.__vkLoadSigilOtp === 'function') {
      window.__vkLoadSigilOtp().then(() => {
        requestAnimationFrame(initSigil);
      }).catch(() => {});
    }
  };

  window.submitEmailOtp = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const otpInput = document.getElementById('cf-auth-otp-input');
    const submitBtn = document.getElementById('cf-auth-otp-submit-btn');
    const token = (otpInput?.value || '').trim();

    if (!token || token.length < 6) {
      if (typeof window.__vkSetOtpPhase === 'function') window.__vkSetOtpPhase('error');
      window.showOtpError('Please enter the complete 6-digit code sent to your email.');
      return;
    }

    window.clearOtpError();
    if (typeof window.__vkSetOtpPhase === 'function') window.__vkSetOtpPhase('checking');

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
      if (typeof window.__vkSetOtpPhase === 'function') window.__vkSetOtpPhase('error');
      window.showOtpError(friendlyOtpError);
      return;
    }

    if (typeof window.__vkSetOtpPhase === 'function') window.__vkSetOtpPhase('ok');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Verified';
    }
    clearEmailLock('otp', email);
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

    window.showToast('Email verified', `Welcome, ${res.session.name || 'friend'}.`);

    const finishAfterSeal = () => {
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

    const prefersReduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof window.__vkSetOtpPhase === 'function' && !prefersReduced) {
      setTimeout(finishAfterSeal, 1200);
    } else {
      finishAfterSeal();
    }
  };

  // =========================================================================
  // UNBYPASSABLE ACCOUNT SUSPENSION & ANTI-TAMPER SECURITY ENGINE
  // =========================================================================
  let suspensionAntiTamperObserver = null;
  let suspensionAntiTamperInterval = null;

  window.triggerAccountSuspension = function (email, reason) {
    _deps.setAccountSuspendedActive(true);
    _deps.setSuspendedUserEmail((email || '').trim().toLowerCase());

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
    window.renderSuspensionLockoutScreen(_deps.getSuspendedUserEmail(), reason);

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
      if (!_deps.getAccountSuspendedActive()) return;
      const screen = document.getElementById('vk-account-suspended-screen');
      if (!screen || !document.body.contains(screen) || screen.style.display === 'none' || screen.style.opacity === '0' || screen.style.visibility === 'hidden') {
        window.renderSuspensionLockoutScreen(_deps.getSuspendedUserEmail());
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
      if (!_deps.getAccountSuspendedActive()) {
        clearInterval(suspensionAntiTamperInterval);
        return;
      }
      const screen = document.getElementById('vk-account-suspended-screen');
      if (!screen || !document.body.contains(screen)) {
        window.renderSuspensionLockoutScreen(_deps.getSuspendedUserEmail());
      }
    }, 500);
  };

  window.dismissSuspensionAndContinueAsGuest = function () {
    _deps.setAccountSuspendedActive(false);
    _deps.setSuspendedUserEmail('');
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

    window.clearOtpError();
    const result = await dispatchVerificationOtp(email, name);
    if (result && result.ok) {
      showInlineHint(document.getElementById('cf-auth-otp-resend-btn')?.parentElement || document.getElementById('cf-auth-otp-resend-btn'), `✓ Code sent to ${email}`, 'success', 4000);
    }
  };

  window.openPasswordRecoveryModal = function (session) {
    _deps.setPasswordRecoveryFlow(true);
    pendingRecoveryAuthSession = session || null;
    const modal = document.getElementById('cloudflare-auth-modal');
    if (modal) modal.classList.remove('hidden');
    if (typeof syncBodyModalLock === 'function') syncBodyModalLock();
    const label = document.getElementById('cf-auth-recovery-email-label');
    if (label) label.textContent = session?.user?.email || 'your account';
    const pwdInput = document.getElementById('cf-auth-recovery-password');
    const confirmInput = document.getElementById('cf-auth-recovery-confirm');
    const submitBtn = document.getElementById('cf-auth-recovery-submit-btn');
    if (pwdInput) { pwdInput.value = ''; pwdInput.disabled = false; pwdInput.closest('div')?.parentElement?.classList.remove('hidden'); }
    if (confirmInput) { confirmInput.value = ''; confirmInput.disabled = false; confirmInput.closest('div')?.classList.remove('hidden'); }
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Update Password & Sign In';
      submitBtn.onclick = null;
    }
    const errBox = document.getElementById('cf-auth-recovery-error-box');
    const errEl = document.getElementById('cf-auth-recovery-error');
    if (errEl) errEl.textContent = '';
    if (errBox) errBox.classList.add('hidden');
    window.showAuthStep('recovery');
    setTimeout(() => { if (pwdInput && typeof pwdInput.focus === 'function') pwdInput.focus(); }, 120);
  };

  window.openPasswordRecoveryError = function (message) {
    _deps.setPasswordRecoveryFlow(false);
    pendingRecoveryAuthSession = null;
    const modal = document.getElementById('cloudflare-auth-modal');
    if (modal) modal.classList.remove('hidden');
    if (typeof syncBodyModalLock === 'function') syncBodyModalLock();
    const label = document.getElementById('cf-auth-recovery-email-label');
    if (label) label.textContent = 'your account';
    const pwdInput = document.getElementById('cf-auth-recovery-password');
    const confirmInput = document.getElementById('cf-auth-recovery-confirm');
    const submitBtn = document.getElementById('cf-auth-recovery-submit-btn');
    if (pwdInput) { pwdInput.value = ''; pwdInput.disabled = true; pwdInput.closest('div')?.parentElement?.classList.add('hidden'); }
    if (confirmInput) { confirmInput.value = ''; confirmInput.disabled = true; confirmInput.closest('div')?.classList.add('hidden'); }
    const errBox = document.getElementById('cf-auth-recovery-error-box');
    const errEl = document.getElementById('cf-auth-recovery-error');
    if (errEl) errEl.textContent = message || 'This reset link is invalid or has already been used. Please request a new reset link.';
    if (errBox) errBox.classList.remove('hidden');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Request a New Reset Link';
      submitBtn.onclick = function (e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        submitBtn.onclick = null;
        window.showAuthStep('credentials');
        window.setAuthForgotMode(true);
      };
    }
    window.showAuthStep('recovery');
  };

  window.cancelPasswordRecovery = function () {
    _deps.setPasswordRecoveryFlow(false);
    pendingRecoveryAuthSession = null;
    document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
    if (typeof syncBodyModalLock === 'function') syncBodyModalLock();
  };

  window.toggleRecoveryPasswordVisibility = function () {
    const pwdInput = document.getElementById('cf-auth-recovery-password');
    const confirmInput = document.getElementById('cf-auth-recovery-confirm');
    const icon = document.getElementById('cf-auth-recovery-pwd-toggle-icon');
    if (!pwdInput) return;
    const nextType = pwdInput.type === 'password' ? 'text' : 'password';
    pwdInput.type = nextType;
    if (confirmInput) confirmInput.type = nextType;
    if (icon) icon.textContent = nextType === 'text' ? 'visibility_off' : 'visibility';
  };

  window.submitPasswordRecoveryForm = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    const pwdInput = document.getElementById('cf-auth-recovery-password');
    const confirmInput = document.getElementById('cf-auth-recovery-confirm');
    const errBox = document.getElementById('cf-auth-recovery-error-box');
    const errEl = document.getElementById('cf-auth-recovery-error');
    const submitBtn = document.getElementById('cf-auth-recovery-submit-btn');

    const showRecoveryError = (msg) => {
      if (errEl) errEl.textContent = msg;
      if (errBox) errBox.classList.remove('hidden');
    };
    if (errEl) errEl.textContent = '';
    if (errBox) errBox.classList.add('hidden');

    const newPassword = pwdInput?.value || '';
    const confirmPassword = confirmInput?.value || '';
    const pwdRuleErr = validateStrongPassword(newPassword);
    if (pwdRuleErr) {
      showRecoveryError(pwdRuleErr);
      pwdInput?.focus?.();
      return;
    }
    if (newPassword !== confirmPassword) {
      showRecoveryError('Passwords do not match. Please re-enter the same password.');
      confirmInput?.focus?.();
      return;
    }

    const origBtnHtml = submitBtn ? submitBtn.innerHTML : 'Update Password & Sign In';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0 mr-2 align-middle"></span><span>Updating Password...</span>';
    }

    try {
      const sb = window.VistaraSupabase?.getClient?.();
      let updateRes = null;
      if (window.VistaraSupabase && typeof window.VistaraSupabase.updatePassword === 'function') {
        updateRes = await window.VistaraSupabase.updatePassword(newPassword);
      } else if (sb && sb.auth && typeof sb.auth.updateUser === 'function') {
        updateRes = await sb.auth.updateUser({ password: newPassword });
      } else {
        throw new Error('Authentication service is unavailable.');
      }

      if (updateRes?.error) {
        const msg = String(updateRes.error.message || 'Unable to update password.');
        if (/expired|invalid|session/i.test(msg)) {
          showRecoveryError('This password reset link has expired or was already used. Please request a new reset link.');
        } else if (/same password|different from/i.test(msg)) {
          showRecoveryError('Your new password must be different from your previous password.');
        } else {
          showRecoveryError(msg);
        }
        return;
      }

      const activeUser = updateRes?.data?.user || pendingRecoveryAuthSession?.user || null;
      const userEmail = activeUser?.email || '';
      if (userEmail) clearEmailLock('reset', userEmail);

      _deps.setPasswordRecoveryFlow(false);
      pendingRecoveryAuthSession = null;

      try {
        if (window.location.hash && (window.location.hash.includes('access_token=') || window.location.hash.includes('type=recovery'))) {
          window.history.replaceState(null, document.title, window.location.pathname + window.location.search + '#/home');
        }
      } catch (_e) {}

      if (userEmail && Store && typeof Store.loginPatron === 'function') {
        const fullName = activeUser?.user_metadata?.full_name || activeUser?.user_metadata?.name || userEmail.split('@')[0];
        Store.loginPatron({
          provider: 'email',
          mode: 'signin',
          email: userEmail,
          name: fullName,
          password: newPassword,
          userId: activeUser?.id || '',
          supabaseVerified: true
        });
      }

      window.showToast('Password updated', 'You are now signed in with your new password.');
      if (typeof window.finishLoginAndNavigate === 'function') {
        window.finishLoginAndNavigate({ email: userEmail });
      } else {
        document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
        if (typeof syncBodyModalLock === 'function') syncBodyModalLock();
        if (typeof updateGlobalBadges === 'function') updateGlobalBadges();
        if (typeof renderActiveView === 'function') renderActiveView();
      }
    } catch (err) {
      showRecoveryError(err?.message || 'Unable to update password. Please try again.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = origBtnHtml;
      }
    }
  };


  window.submitCloudflareAuthForm = async function (ev) {
    if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
    if (isForgotAuthMode) {
      const email = document.getElementById('cf-auth-email')?.value.trim() || '';
      window.clearAuthError();
      if (!email || !isValidEmailFormat(email)) {
        setInlineFieldError('cf-auth-email', 'Enter a valid email address.');
        document.getElementById('cf-auth-email')?.focus?.();
        return;
      }

      const activeResetRem = getEmailLock('reset', email);
      if (activeResetRem > 0) {
        syncForgotResetButtonCountdown(email);
        window.showAuthError(`A password reset link was already sent to ${email} and is still valid for ${formatEmailLockRemaining(activeResetRem)}. Please check your inbox (and spam) or wait until it expires.`);
        return;
      }

      const submitBtn = document.getElementById('cf-auth-submit-btn');
      const origHtml = submitBtn ? submitBtn.innerHTML : 'Send Reset Link';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0 mr-2 align-middle"></span><span>Sending Link...</span>';
      }

      try {
        const redirectTo = window.location.origin + '/reset-password';
        const res = await fetch('/api/request-password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, redirectTo })
        });
        const resData = await res.json().catch(() => ({}));
        if (!res.ok || resData?.rateLimited || !resData?.success) {
          const retryAfter = Number(resData?.retryAfter || 0);
          if (retryAfter > 0) {
            setEmailLock('reset', email, retryAfter);
            syncForgotResetButtonCountdown(email);
          } else if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origHtml;
          }
          window.showAuthError(resData?.error || 'Unable to send password reset link right now. Please try again later.');
          return;
        }

        const lockSeconds = Number(resData?.expiresInSeconds || 0) || RESET_ACTIVE_LOCK_SECONDS;
        setEmailLock('reset', email, lockSeconds);
        syncForgotResetButtonCountdown(email);
        window.setAuthForgotMode(false);
        showInlineHint(document.getElementById('cf-auth-email-form') || document.getElementById('cf-auth-error-box'), `✓ Reset link sent to ${email}.`, 'success', 6000);
      } catch (_err) {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origHtml;
        }
        window.showAuthError('Network error while sending reset link. Please check your connection and try again.');
      }
      return;
    }

    const provInput = document.getElementById('cf-auth-provider');
    if (provInput) provInput.value = 'email';
    const provider = 'email';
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
      _deps.setSubmittingEmailAuth(true);
      let authData = null;
      // Live Supabase Auth Integration for Email & 6-Digit OTP Verification
      if (provider === 'email' && !window.__VK_TEST_ENV__ && typeof window.process === 'undefined') {
        let sb = window.VistaraSupabase?.getClient?.();
        if (!sb && window.VistaraSupabase && typeof window.VistaraSupabase.init === 'function') {
          for (let w = 0; w < 10 && !sb; w++) {
            sb = window.VistaraSupabase.init() || window.VistaraSupabase.getClient?.();
            if (!sb) await new Promise(r => setTimeout(r, 150));
          }
        }
        if (sb && sb.auth) {
          if (mode === 'register') {
            // Create unconfirmed user via server Admin API so Supabase NEVER sends its built-in confirmation link email.
            // Only our branded 6-digit OTP email (/api/send-verification-otp) is sent.
            const regRes = await fetch('/api/register-user', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, password, name, phone })
            });
            const regData = await regRes.json().catch(() => ({}));
            if (!regRes.ok || !regData?.success) {
              if (regData?.code === 'WEAK_PASSWORD') {
                setInlineFieldError('cf-auth-password', mapSupabasePasswordError(regData.error || 'Password is too weak.'));
                return;
              }
              if (regData?.code === 'EMAIL_EXISTS' || regRes.status === 409) {
                window.showAuthError('An account with this email already exists. Sign in below.');
                window.setEmailAuthTab('signin');
                return;
              }
              window.showAuthError(regData?.error || 'Unable to create account right now. Please try again.');
              return;
            }
            window.openEmailOtpStep(email, { name, phone, password });
            dispatchVerificationOtp(email, name).then((otpRes) => {
              if (otpRes && otpRes.ok) {
                showInlineHint(document.getElementById('cf-auth-otp-resend-btn')?.parentElement || document.getElementById('cf-auth-otp-resend-btn'), `✓ Code sent to ${email}`, 'success', 4000);
              }
            });
            return;
          } else {
            // Sign In mode: if already signed in with this exact email, tell them directly
            try {
              const currentSession = (typeof Store !== 'undefined' && typeof Store.getAuthSession === 'function')
                ? Store.getAuthSession()
                : null;
              if (currentSession && currentSession.email && String(currentSession.email).trim().toLowerCase() === String(email).trim().toLowerCase()) {
                window.showAuthError("You're already signed in.");
                return;
              }
            } catch (_e) {}
            // Sign In mode: verify credentials with Supabase
            const { data, error } = await sb.auth.signInWithPassword({ email, password });
            authData = data || null;
            if (error) {
              const errMsg = String(error.message || '').toLowerCase();
              if (errMsg.includes('email not confirmed') || errMsg.includes('not verified')) {
                window.openEmailOtpStep(email, { password });
                dispatchVerificationOtp(email, '');
                return;
              }
              let friendlyMsg = error.message;
              if (errMsg.includes('invalid login credentials') || errMsg.includes('invalid credentials') || errMsg.includes('invalid password')) {
                friendlyMsg = 'Invalid email or password.';
                try {
                  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
                  const t = ac ? setTimeout(() => ac.abort(), 4000) : null;
                  const hintRes = await fetch('/api/auth-email-hint', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email }),
                    signal: ac ? ac.signal : undefined
                  });
                  if (t) clearTimeout(t);
                  if (hintRes.ok) {
                    const hint = await hintRes.json().catch(() => ({}));
                    if (hint?.status === 'google_only') {
                      friendlyMsg = 'This account uses Google sign-in.';
                    } else if (hint?.status === 'not_found') {
                      friendlyMsg = 'No account found with this email.';
                    } else if (hint?.status === 'password') {
                      friendlyMsg = 'Wrong password. Try again or reset it.';
                    }
                  }
                } catch (_e) {}
              } else if (errMsg.includes('rate limit') || errMsg.includes('too many')) {
                friendlyMsg = 'Too many attempts. Wait a minute.';
              }
              window.showAuthError(friendlyMsg);
              return;
            }
            if (data && data.user) {
              // Check server-authoritative 90-day deletion status immediately on email/password login
              // (onAuthStateChange skips this while _deps.getSubmittingEmailAuth() is true)
              if (typeof sb.rpc === 'function') {
                try {
                  const { data: delStatus } = await sb.rpc('get_account_deletion_status');
                  if (delStatus && delStatus.status === 'pending_deletion') {
                    if (Store && typeof Store.logoutPatron === 'function') {
                      Store.logoutPatron({ keepSupabaseSession: true });
                    }
                    document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
                    const resumeSession = data.session || { user: data.user };
                    const resumeAfterRestore = async (restoredSession) => {
                      if (typeof window.__completePatronLogin === 'function') {
                        await window.__completePatronLogin(restoredSession);
                      } else {
                        window.location.reload();
                      }
                    };
                    window.openAccountRecoveryModal(delStatus, resumeSession, resumeAfterRestore);
                    return;
                  }
                  if (delStatus && delStatus.status === 'expired_pending_cleanup') {
                    try { await sb.auth.signOut(); } catch (_e) {}
                    if (Store && typeof Store.logoutPatron === 'function') Store.logoutPatron();
                    window.showAuthError('Your account recovery period has ended.');
                    return;
                  }
                } catch (_delCheckErr) {}
              }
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
                if (userProfile.city) var loginCity = String(userProfile.city).trim();
                if (!pincode && userProfile.pincode) pincode = userProfile.pincode;
              }
            }
          }
        }
      }

      const loginAvatar = String(
        (authData && authData.user && (authData.user.user_metadata?.avatar_url || authData.user.user_metadata?.picture)) || ''
      ).trim();

      const res = Store.loginPatron({
        provider,
        mode,
        email,
        password,
        name,
        phone,
        address,
        ...(typeof loginCity !== 'undefined' && loginCity ? { city: loginCity } : {}),
        pincode,
        personaPreference,
        ...(loginAvatar ? { avatar: loginAvatar } : {}),
        userId: (authData && authData.user && authData.user.id) || '',
        supabaseVerified: Boolean(authData && authData.user && authData.user.id),
        credential: _deps.getLastGisCredential()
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
        window.showToast(`Signed in as ${res.session.name}`, `Signed in with ${provider === 'google' ? 'Google' : 'email'}.`);
        window.openCheckoutModal();
        return;
      }

      window.showToast(mode === 'register' ? 'Account created' : 'Signed in', `Welcome, ${res.session.name}.`);
      if (typeof window.finishLoginAndNavigate === 'function') {
        window.finishLoginAndNavigate(res.session);
      } else {
        document.getElementById('cloudflare-auth-modal')?.classList.add('hidden');
        syncBodyModalLock();
        updateGlobalBadges();
        renderActiveView();
      }
    } finally {
      _deps.setSubmittingEmailAuth(false);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-85', 'cursor-wait');
        submitBtn.innerHTML = originalBtnText;
      }
    }
  };

    // Expose direct references on the module namespace for clean delegation
    window.VistaraAuthModals.initGoogleIdentityServicesIfConfigured = initGoogleIdentityServicesIfConfigured;
    window.VistaraAuthModals.toggleAuthPasswordVisibility = window.toggleAuthPasswordVisibility;
    window.VistaraAuthModals.toggleAuthRememberMe = window.toggleAuthRememberMe;
    window.VistaraAuthModals.setAuthForgotMode = window.setAuthForgotMode;
    window.VistaraAuthModals.handleAuthFooterSwitch = window.handleAuthFooterSwitch;
    window.VistaraAuthModals.handleAuthModalBack = window.handleAuthModalBack;
    window.VistaraAuthModals.setEmailAuthTab = window.setEmailAuthTab;
    window.VistaraAuthModals.closeOAuthChooser = window.closeOAuthChooser;
    window.VistaraAuthModals.completeOAuthChooserAccount = window.completeOAuthChooserAccount;
    window.VistaraAuthModals.submitOAuthChooserCustom = window.submitOAuthChooserCustom;
    window.VistaraAuthModals.onAuthEmailInput = window.onAuthEmailInput;
    window.VistaraAuthModals.finishLoginAndNavigate = window.finishLoginAndNavigate;
    window.VistaraAuthModals.openCloudflareAuthModal = window.openCloudflareAuthModal;
    window.VistaraAuthModals.resetGoogleOAuthButtonState = window.resetGoogleOAuthButtonState;
    window.VistaraAuthModals.redirectToGoogleOAuth = window.redirectToGoogleOAuth;
    window.VistaraAuthModals.startCloudflareOAuth = window.startCloudflareOAuth;
    window.VistaraAuthModals.openEmailOtpStep = window.openEmailOtpStep;
    window.VistaraAuthModals.submitEmailOtp = window.submitEmailOtp;
    window.VistaraAuthModals.resendEmailOtp = window.resendEmailOtp;
    window.VistaraAuthModals.triggerAccountSuspension = window.triggerAccountSuspension;
    window.VistaraAuthModals.renderSuspensionLockoutScreen = window.renderSuspensionLockoutScreen;
    window.VistaraAuthModals.startSuspensionAntiTamperGuard = window.startSuspensionAntiTamperGuard;
    window.VistaraAuthModals.dismissSuspensionAndContinueAsGuest = window.dismissSuspensionAndContinueAsGuest;
    window.VistaraAuthModals.openPasswordRecoveryModal = window.openPasswordRecoveryModal;
    window.VistaraAuthModals.openPasswordRecoveryError = window.openPasswordRecoveryError;
    window.VistaraAuthModals.cancelPasswordRecovery = window.cancelPasswordRecovery;
    window.VistaraAuthModals.toggleRecoveryPasswordVisibility = window.toggleRecoveryPasswordVisibility;
    window.VistaraAuthModals.submitPasswordRecoveryForm = window.submitPasswordRecoveryForm;
    window.VistaraAuthModals.submitCloudflareAuthForm = window.submitCloudflareAuthForm;
  }

  window.VistaraAuthModals = {
    init
  };
})();
