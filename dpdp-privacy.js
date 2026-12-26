(function (global) {
  'use strict';

  let deps = {};
  let Store = null;
  let ResinStore = null;
  let initialized = false;

  function esc(v) { return (deps.esc || global.esc || ((s) => String(s ?? '')))(v); }
  function syncBodyModalLock() { if (typeof (deps.syncBodyModalLock || global.syncBodyModalLock) === 'function') (deps.syncBodyModalLock || global.syncBodyModalLock)(); }
  function closeModalById(id) { if (typeof (deps.closeModalById || global.closeModalById) === 'function') (deps.closeModalById || global.closeModalById)(id); }
  function clearFormInlineErrors(formId) { if (typeof (deps.clearFormInlineErrors || global.clearFormInlineErrors) === 'function') (deps.clearFormInlineErrors || global.clearFormInlineErrors)(formId); }
  function setInlineFieldError(el, msg) { if (typeof (deps.setInlineFieldError || global.setInlineFieldError) === 'function') (deps.setInlineFieldError || global.setInlineFieldError)(el, msg); }
  function isValidEmailFormat(email) { return (deps.isValidEmailFormat || global.isValidEmailFormat || ((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || ''))))(email); }
  function showToast(msg, sub, opts) { if (typeof (deps.showToast || global.showToast) === 'function') (deps.showToast || global.showToast)(msg, sub, opts); }
  function updateGlobalBadges() { if (typeof (deps.updateGlobalBadges || global.updateGlobalBadges) === 'function') (deps.updateGlobalBadges || global.updateGlobalBadges)(); }
  function renderActiveView(opts) { if (typeof (deps.renderActiveView || global.renderActiveView) === 'function') (deps.renderActiveView || global.renderActiveView)(opts); }
  function navigateTo(route, param) { if (typeof (deps.navigateTo || global.navigateTo) === 'function') (deps.navigateTo || global.navigateTo)(route, param); }

  function bindHandlers() {
    const window = global;
    const document = global.document;
    let pendingRecoverySession = null;
    let pendingRecoveryResumeFn = null;

    function openDpdpModal(tab) {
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
        populateDpdpGrievanceForm();
        renderDpdpTickets();
      }

      modal.classList.remove('hidden');
      syncBodyModalLock();
    }

    function saveDpdpPreferencesForm(ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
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

      closeModalById('dpdp-preferences-modal');
      const banner = document.getElementById('dpdp-consent-banner');
      if (banner) banner.classList.add('hidden');
    }

    function withdrawDpdpConsent() {
      ResinStore.acceptEssentialCookies();
      if (window.VistaraAnalytics && typeof window.VistaraAnalytics.setConsent === 'function') {
        window.VistaraAnalytics.setConsent('essential');
      }
      const analyticsEl = document.getElementById('dpdp-pref-analytics');
      const marketingEl = document.getElementById('dpdp-pref-marketing');
      if (analyticsEl) analyticsEl.checked = false;
      if (marketingEl) marketingEl.checked = false;

      closeModalById('dpdp-preferences-modal');
      showToast('Privacy updated', 'Your privacy choices have been updated.');
    }

    function toggleDpdpNoticeLang(lang) {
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
    }

    function populateDpdpGrievanceForm() {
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
    }

    function submitDpdpGrievanceForm(ev) {
      if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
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

      renderDpdpTickets();
      showToast('Request submitted', `Your request has been submitted (${ticket.ticketId}).`);
      if (detailsEl) detailsEl.value = '';
      populateDpdpGrievanceForm();
    }

    function renderDpdpTickets() {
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
    }

    function exportDpdpUserData() {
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
      showToast('Download ready', 'Your data is ready to download.');
    }

    function eraseDpdpUserData() {
      if (!confirm('DPDP Section 12 Deletion Confirmation:\nAre you sure you want to erase all your saved profile details, cart, and wishlist from this browser session?')) {
        return;
      }
      ResinStore.eraseUserData();
      closeModalById('dpdp-grievance-modal');
      const banner = document.getElementById('dpdp-consent-banner');
      if (banner) banner.classList.remove('hidden');
      showToast('Data cleared', 'Your saved information has been cleared.');
    }

    function closeAccountDeletionModal() {
      const modal = document.getElementById('account-deletion-confirm-modal');
      if (modal) modal.remove();
      syncBodyModalLock();
    }

    function openAccountDeletionModal() {
      if (typeof document === 'undefined') return;
      closeAccountDeletionModal();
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
    }

    async function submitAccountDeletionRequest() {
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
        closeAccountDeletionModal();
        updateGlobalBadges();
        navigateTo('home');
        showToast(
          'Account deletion scheduled',
          `You have ${data.remaining_days || 90} days to restore it. You're signed out.`
        );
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
    }

    function openAccountRecoveryModal(statusData, session, resumeFn) {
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
    }

    async function confirmRestoreAccount() {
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

        showToast('Account restored', 'Your account is active again.');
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
    }

    async function continueWithAccountDeletion() {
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
      updateGlobalBadges();
      renderActiveView();
      showToast('Account deletion scheduled', "Your account will still be deleted. You're signed out.");
    }

    const methods = {
      openDpdpModal,
      saveDpdpPreferencesForm,
      withdrawDpdpConsent,
      toggleDpdpNoticeLang,
      populateDpdpGrievanceForm,
      submitDpdpGrievanceForm,
      renderDpdpTickets,
      exportDpdpUserData,
      eraseDpdpUserData,
      closeAccountDeletionModal,
      openAccountDeletionModal,
      submitAccountDeletionRequest,
      openAccountRecoveryModal,
      confirmRestoreAccount,
      continueWithAccountDeletion
    };

    Object.keys(methods).forEach((key) => {
      window[key] = methods[key];
    });

    return methods;
  }

  let api = null;

  global.VistaraDpdp = {
    init(nextDeps) {
      deps = Object.assign({}, deps, nextDeps || {});
      Store = deps.Store || global.Store;
      ResinStore = deps.ResinStore || global.ResinStore || Store;
      if (!initialized) {
        initialized = true;
        api = bindHandlers();
      }
      return api;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
