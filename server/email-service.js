import { CONFIG } from './config.js';

export const EMAIL_DIRECTORY = Object.freeze({
  welcome: 'Vistāra Krafts <welcome@vistarakrafts.com>',
  noreply: 'Vistāra Krafts <noreply@vistarakrafts.com>',
  security: 'Vistāra Krafts Security <security@vistarakrafts.com>',
  orders: 'Vistāra Krafts Orders <orders@vistarakrafts.com>',
  payments: 'Vistāra Krafts Payments <payments@vistarakrafts.com>',
  support: 'Vistāra Krafts Support <support@vistarakrafts.com>'
});

const dispatchedOrderConfirmations = new Set();
const dispatchedPaymentConfirmations = new Set();

/**
 * Enterprise Email Service for Vistāra Krafts using Resend
 * Strictly server-side: handles routed transactional emails, templates, and idempotency.
 */
export class EmailService {
  /**
   * Returns a sanitized, RFC-compliant sender address for Resend API.
   * Strips any leading/trailing quotes and normalizes format to Name <email@domain>.
   */
  static getSenderAddress(override) {
    let raw = (override || CONFIG.RESEND_FROM_EMAIL || EMAIL_DIRECTORY.welcome).trim();
    raw = raw.replace(/^['"]+|['"]+$/g, '').trim();

    const angleMatch = raw.match(/<([^>]+)>/);
    if (angleMatch) {
      const email = angleMatch[1].trim();
      let name = raw.replace(/<[^>]+>/, '').replace(/['"]/g, '').trim();
      return name ? `${name} <${email}>` : email;
    }

    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      return `Vistāra Krafts <${raw}>`;
    }

    return override || EMAIL_DIRECTORY.welcome;
  }

  /**
   * Resolves the canonical sender address for a given email purpose.
   */
  static getSenderForPurpose(purpose = 'noreply', override = '') {
    if (override) return this.getSenderAddress(override);
    const key = String(purpose || 'noreply').trim().toLowerCase();
    const envMap = {
      welcome: CONFIG.RESEND_WELCOME_FROM_EMAIL || CONFIG.RESEND_FROM_EMAIL,
      noreply: CONFIG.RESEND_NOREPLY_FROM_EMAIL,
      security: CONFIG.RESEND_SECURITY_FROM_EMAIL || CONFIG.RESEND_OTP_FROM_EMAIL,
      otp: CONFIG.RESEND_SECURITY_FROM_EMAIL || CONFIG.RESEND_OTP_FROM_EMAIL,
      orders: CONFIG.RESEND_ORDERS_FROM_EMAIL,
      payments: CONFIG.RESEND_PAYMENTS_FROM_EMAIL,
      support: CONFIG.RESEND_SUPPORT_FROM_EMAIL
    };
    const fallback = EMAIL_DIRECTORY[key === 'otp' ? 'security' : key] || EMAIL_DIRECTORY.noreply;
    return this.getSenderAddress(envMap[key] || fallback);
  }

  /**
   * Shared Resend HTTP dispatcher used by all transactional emails.
   */
  static async dispatchResend({ purpose, to, subject, html, text, replyTo = '', fromOverride = '' }) {
    const recipients = (Array.isArray(to) ? to : [to])
      .map(e => String(e || '').trim().toLowerCase())
      .filter(e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));

    if (recipients.length === 0) {
      throw new Error('A valid recipient email address is required.');
    }
    if (!CONFIG.RESEND_API_KEY) {
      throw new Error('Resend API key is not configured on the server.');
    }

    const from = this.getSenderForPurpose(purpose, fromOverride);
    const payload = {
      from,
      to: recipients,
      subject,
      html,
      ...(text ? { text } : {}),
      ...(replyTo ? { reply_to: replyTo } : {})
    };

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${CONFIG.RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const resendData = await resendRes.json();
    if (!resendRes.ok || resendData.error) {
      const errorMsg = resendData.error?.message || resendData.message || 'Resend API dispatch failed';
      throw new Error(errorMsg);
    }

    return {
      success: true,
      id: resendData.id,
      from,
      to: recipients[0]
    };
  }

  /**
   * Builds the responsive, premium HTML welcome email for Vistāra Krafts.
   */
  static buildWelcomeEmailHtml({ name, email, siteUrl = 'https://vistarakrafts.com' }) {
    const greetingName = (name && String(name).trim().length > 0 && String(name).trim().toLowerCase() !== 'patron')
      ? String(name).trim()
      : '';
    const greeting = greetingName ? `Dear ${greetingName},` : 'Dear Patron,';
    const catalogUrl = `${siteUrl.replace(/\/$/, '')}/#/catalog`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Vistāra Krafts Atelier</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
    body {
      margin: 0;
      padding: 0;
      background-color: #f6f5f0;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1a1a1e;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }
    table {
      border-spacing: 0;
      border-collapse: collapse;
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    td {
      padding: 0;
    }
    img {
      border: 0;
      line-height: 100%;
      outline: none;
      text-decoration: none;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #f6f5f0;
      padding-top: 48px;
      padding-bottom: 48px;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 20px;
      border: 1px solid #e5e1d5;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(18, 18, 23, 0.06);
    }
    .gold-accent-bar {
      height: 4px;
      background: linear-gradient(90deg, #aa771c 0%, #f3e5ab 50%, #d4af37 100%);
      width: 100%;
    }
    .header-bar {
      background-color: #0d0d12;
      padding: 40px 32px 34px;
      text-align: center;
      background-image: radial-gradient(circle at 50% 0%, #1e1e28 0%, #0d0d12 80%);
    }
    .brand-emblem {
      display: inline-block;
      margin-bottom: 14px;
    }
    .brand-title {
      color: #ffffff;
      font-size: 26px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      font-weight: 700;
      margin: 0;
      font-family: 'Playfair Display', Georgia, serif;
    }
    .brand-tagline {
      color: #d4af37;
      font-size: 11.5px;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      margin-top: 8px;
      margin-bottom: 0;
      font-weight: 600;
    }
    .content {
      padding: 44px 38px 40px;
    }
    .greeting {
      font-size: 19px;
      font-weight: 700;
      color: #121217;
      margin-top: 0;
      margin-bottom: 18px;
      font-family: 'Playfair Display', Georgia, serif;
    }
    .body-p {
      font-size: 15px;
      line-height: 1.7;
      color: #4a4a54;
      margin-top: 0;
      margin-bottom: 20px;
    }
    .privilege-card {
      background: #faf8f5;
      border: 1.5px dashed #d4af37;
      border-radius: 14px;
      padding: 22px 24px;
      margin: 28px 0;
      text-align: center;
    }
    .privilege-badge {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      font-weight: 700;
      color: #9e3322;
      margin-bottom: 8px;
    }
    .privilege-title {
      font-size: 16px;
      font-weight: 700;
      color: #121217;
      margin: 0 0 10px;
      font-family: 'Playfair Display', Georgia, serif;
    }
    .coupon-code {
      display: inline-block;
      font-family: 'Courier New', Courier, monospace;
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #121217;
      background-color: #ffffff;
      border: 1px solid #e6e2d8;
      border-radius: 8px;
      padding: 7px 18px;
      margin: 4px 0 10px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.03);
    }
    .privilege-sub {
      font-size: 12px;
      color: #6b6b75;
      margin: 0;
    }
    .card-box {
      background-color: #faf9f6;
      border: 1px solid #ebe8e1;
      border-radius: 14px;
      padding: 24px 26px;
      margin: 26px 0;
    }
    .card-title {
      font-size: 13.5px;
      font-weight: 700;
      color: #121217;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-top: 0;
      margin-bottom: 16px;
      border-bottom: 1px solid #ede9e1;
      padding-bottom: 10px;
    }
    .feature-item {
      font-size: 13.5px;
      line-height: 1.6;
      color: #4a4a54;
      margin-bottom: 12px;
      padding-left: 20px;
      position: relative;
    }
    .feature-item:last-child {
      margin-bottom: 0;
    }
    .feature-item::before {
      content: '•';
      position: absolute;
      left: 4px;
      color: #d4af37;
      font-weight: bold;
      font-size: 16px;
      line-height: 1;
    }
    .cta-container {
      text-align: center;
      padding: 28px 0 12px;
    }
    .cta-button {
      display: inline-block;
      background-color: #121217;
      color: #ffffff !important;
      text-decoration: none;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 16px 42px;
      border-radius: 9999px;
      border: 1px solid #121217;
      box-shadow: 0 4px 16px rgba(18, 18, 23, 0.16);
      transition: all 0.2s ease-in-out;
    }
    .footer-bar {
      background-color: #fbfaf7;
      border-top: 1px solid #ebe8e1;
      padding: 32px 36px;
      text-align: center;
    }
    .footer-text {
      font-size: 12px;
      line-height: 1.65;
      color: #8c8c96;
      margin: 0 0 8px;
    }
    .footer-link {
      color: #6b6b75;
      text-decoration: underline;
    }
    .footer-trust {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 9999px;
      background: #f1eee6;
      font-size: 11px;
      font-weight: 600;
      color: #4a4a52;
      margin-bottom: 12px;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <table role="presentation" width="100%">
      <tr>
        <td align="center">
          <div class="container">
            <!-- Luxury Gold Gradient Accent Bar -->
            <div class="gold-accent-bar"></div>

            <!-- Header -->
            <div class="header-bar">
              <div class="brand-emblem">
                <svg width="44" height="44" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="22" cy="22" r="21" stroke="#d4af37" stroke-width="1.2" stroke-dasharray="3 3"/>
                  <rect x="10" y="10" width="24" height="24" rx="4" stroke="#d4af37" stroke-width="1.2" fill="#121217"/>
                  <path d="M16 16L22 28L28 16" stroke="#f3e5ab" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </div>
              <h1 class="brand-title">Vistāra Krafts</h1>
              <p class="brand-tagline">Epoxy &amp; Keepsake Atelier</p>
            </div>

            <!-- Content -->
            <div class="content">
              <p class="greeting">${greeting}</p>
              
              <p class="body-p">
                We are delighted to welcome you to the <strong>Vistāra Krafts Atelier</strong>. Your patron account has been officially registered and verified.
              </p>

              <p class="body-p">
                At our studio in Guwahati, Assam, we dedicate ourselves to the art of bespoke botanical preservation and precision optical resin chemistry. Whether you are preserving sacred wedding varmalas into diamond-polished keepsake blocks or crafting heirloom resin masterpieces with our 3:1 and 2:1 crystal formulations, each batch is engineered for timeless permanence.
              </p>

              <!-- Patron Welcome Privilege Box -->
              <div class="privilege-card">
                <div class="privilege-badge">Patron Welcome Privilege</div>
                <h3 class="privilege-title">Enjoy 10% Off Your First Atelier Order</h3>
                <div>
                  <span class="coupon-code">KRAFTFIRST</span>
                </div>
                <p class="privilege-sub">Enter code during checkout on preserved keepsake blocks, ocean serving boards, or optical resin formulations.</p>
              </div>

              <!-- Atelier Standards -->
              <div class="card-box">
                <div class="card-title">The Vistāra Atelier Guarantee</div>
                <div class="feature-item">
                  <strong>Museum-Grade Preservation:</strong> Custom 5-stage silica dehydration ensuring vibrant petals and crystal-clear 50mm resin casting without yellowing.
                </div>
                <div class="feature-item">
                  <strong>Authoritative Live Tracking:</strong> Transparent production timelines tracking silica curing, casting, diamond-edge polishing, and dispatch.
                </div>
                <div class="feature-item">
                  <strong>Express Pan-India:</strong> Solvent-safe, multi-layered shockproof packaging with reliable DTDC Express &amp; Speed Post transit and official tax invoices.
                </div>
              </div>

              <!-- Call to Action -->
              <div class="cta-container">
                <a href="${catalogUrl}" class="cta-button" target="_blank" rel="noopener noreferrer">
                  Explore Store
                </a>
              </div>
            </div>

            <!-- Footer -->
            <div class="footer-bar">
              <div class="footer-trust">
                ✦ 100% Verified Atelier • DTDC &amp; Speed Post Logistics • Official Tax Invoices
              </div>
              <p class="footer-text">
                <strong>Vistāra Krafts Studio</strong> • Guwahati Atelier, Assam 781001, India
              </p>
              <p class="footer-text">
                Concierge inquiries &amp; custom varmala bookings: 
                <a href="mailto:support@vistarakrafts.com" class="footer-link">support@vistarakrafts.com</a>
              </p>
              <p class="footer-text" style="margin-top: 14px; font-size: 11px;">
                You received this verification because an account was registered on <a href="${siteUrl}" class="footer-link">${siteUrl.replace(/^https?:\/\//, '')}</a>.
              </p>
              <p class="footer-text" style="font-size: 11px; margin-bottom: 0;">
                © 2026 Vistāra Krafts. All rights reserved.
              </p>
            </div>
          </div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
  }

  /**
   * Builds the plain-text fallback version of the welcome email.
   */
  static buildWelcomeEmailText({ name, email, siteUrl = 'https://vistarakrafts.com' }) {
    const greetingName = (name && String(name).trim().length > 0 && String(name).trim().toLowerCase() !== 'patron')
      ? String(name).trim()
      : '';
    const greeting = greetingName ? `Dear ${greetingName},` : 'Dear Patron,';
    const catalogUrl = `${siteUrl.replace(/\/$/, '')}/#/catalog`;

    return `VISTĀRA KRAFTS • EPOXY & KEEPSAKE ATELIER
==================================================

${greeting}

We are delighted to welcome you to the Vistāra Krafts Atelier. Your patron account has been successfully created and verified.

At our studio in Guwahati, Assam, we dedicate ourselves to the art of bespoke botanical preservation and precision optical resin chemistry. Whether you are preserving sacred wedding varmalas into diamond-polished keepsake blocks or crafting heirloom resin masterpieces with our 3:1 and 2:1 crystal formulations, each batch is engineered for timeless permanence.

PATRON WELCOME PRIVILEGE:
Use promo code: KRAFTFIRST
Enjoy 10% off your first handcrafted keepsake, ocean serving board, or optical resin formulation during checkout.

THE VISTĀRA ATELIER GUARANTEE:
• Museum-Grade Preservation: Custom 5-stage silica dehydration ensuring vibrant petals and crystal-clear 50mm resin casting without yellowing.
• Authoritative Live Tracking: Transparent production timelines tracking silica curing, casting, diamond-edge polishing, and dispatch.
• Express Pan-India: Solvent-safe, multi-layered shockproof packaging with reliable DTDC Express & Speed Post transit and official tax invoices.

EXPLORE THE STORE:
Visit our storefront to discover our collections:
${catalogUrl}

==================================================
Vistāra Krafts Studio • Guwahati Atelier, Assam 781001, India
Support Concierge: support@vistarakrafts.com
Website: ${siteUrl}

You received this email because you created an account on vistarakrafts.com.
© 2026 Vistāra Krafts. All rights reserved.
`;
  }

  /**
   * Checks whether a welcome email has already been sent to this user.
   */
  static async hasWelcomeEmailBeenSent(userId, email) {
    if (!userId && !email) return false;
    try {
      const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/check_and_record_welcome_email`, {
        method: 'POST',
        headers: {
          'apikey': CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_user_id: userId,
          p_email: email ? email.toLowerCase() : '',
          p_resend_id: null
        })
      });

      if (!res.ok) {
        console.warn('[EmailService] RPC check_and_record_welcome_email status:', res.status);
        return false;
      }

      const canSend = await res.json();
      // If canSend is false, it means it was ALREADY sent
      return canSend === false;
    } catch (err) {
      console.warn('[EmailService] Error checking welcome email status:', err.message);
      return false;
    }
  }

  /**
   * Records that a welcome email has been sent.
   */
  static async recordWelcomeEmailSent(userId, email, resendId) {
    if (!userId || !email) return;
    try {
      await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/rpc/check_and_record_welcome_email`, {
        method: 'POST',
        headers: {
          'apikey': CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${CONFIG.SUPABASE_SERVICE_ROLE_KEY || CONFIG.SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          p_user_id: userId,
          p_email: email.toLowerCase(),
          p_resend_id: resendId || 'sent_via_resend'
        })
      });
    } catch (err) {
      console.warn('[EmailService] Error recording welcome email:', err.message);
    }
  }

  /**
   * Sends the official Vistāra Krafts welcome email via Resend API.
   * Strictly enforces idempotency: will never send more than once per user.
   */
  static async sendWelcomeEmail({ userId, email, name }) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('A valid recipient email address is required.');
    }

    if (!CONFIG.RESEND_API_KEY) {
      throw new Error('Resend API key is not configured on the server.');
    }

    // 1. Strict Idempotency Check
    const alreadySent = await this.hasWelcomeEmailBeenSent(userId, email);
    if (alreadySent) {
      console.log(`[EmailService] Welcome email already delivered for ${email} (${userId}). Skipping duplicate.`);
      return {
        success: true,
        already_sent: true,
        message: 'Welcome email has already been dispatched for this patron.'
      };
    }

    // 2. Build email templates
    const htmlContent = this.buildWelcomeEmailHtml({
      name,
      email,
      siteUrl: CONFIG.SITE_URL || 'https://vistarakrafts.com'
    });
    const textContent = this.buildWelcomeEmailText({
      name,
      email,
      siteUrl: CONFIG.SITE_URL || 'https://vistarakrafts.com'
    });

    const subject = 'Welcome to Vistāra Krafts • Epoxy & Keepsake Atelier';

    // 3. Dispatch via Resend REST API (routed through welcome@vistarakrafts.com)
    let dispatched;
    try {
      dispatched = await this.dispatchResend({
        purpose: 'welcome',
        to: email,
        subject,
        html: htmlContent,
        text: textContent,
        replyTo: 'support@vistarakrafts.com'
      });
    } catch (err) {
      console.error('[EmailService] Resend API Error:', err.message);
      throw new Error(`Failed to deliver welcome email via Resend: ${err.message}`);
    }

    const resendId = dispatched.id;
    console.log(`[EmailService] Welcome email successfully dispatched via Resend to ${email} (ID: ${resendId})`);

    // 4. Record sent status in database for future idempotency
    await this.recordWelcomeEmailSent(userId, email, resendId);

    return {
      success: true,
      already_sent: false,
      id: resendId,
      from: dispatched.from,
      to: email
    };
  }

  /**
   * Builds the responsive, premium HTML email containing the 6-digit OTP code.
   */
  static buildOtpEmailHtml({ name, code, siteUrl = 'https://vistarakrafts.com' }) {
    const greetingName = (name && String(name).trim().length > 0 && String(name).trim().toLowerCase() !== 'patron')
      ? String(name).trim()
      : '';
    const greeting = greetingName ? `Dear ${greetingName},` : 'Dear Patron,';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Vistāra Krafts Verification Code</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f7f6f2;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1a1a1e;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #f7f6f2;
      padding-top: 40px;
      padding-bottom: 40px;
    }
    .container {
      max-width: 560px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 16px;
      border: 1px solid #e7e5df;
      overflow: hidden;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.04);
    }
    .header-bar {
      background-color: #121217;
      padding: 32px 28px 26px;
      text-align: center;
    }
    .brand-title {
      color: #ffffff;
      font-size: 22px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      font-weight: 600;
      margin: 0;
      font-family: 'Playfair Display', Georgia, serif;
    }
    .brand-tagline {
      color: #c4a482;
      font-size: 11px;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      margin-top: 6px;
      margin-bottom: 0;
      font-weight: 500;
    }
    .content {
      padding: 36px 32px 30px;
    }
    .greeting {
      font-size: 17px;
      font-weight: 600;
      color: #121217;
      margin-top: 0;
      margin-bottom: 14px;
    }
    .body-p {
      font-size: 14px;
      line-height: 1.6;
      color: #4a4a52;
      margin-top: 0;
      margin-bottom: 16px;
    }
    .otp-card {
      background-color: #faf8f5;
      border: 2px dashed #d4af37;
      border-radius: 12px;
      padding: 24px 20px;
      text-align: center;
      margin: 24px 0;
    }
    .otp-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.2em;
      color: #725a19;
      font-weight: 700;
      margin-bottom: 8px;
    }
    .otp-code {
      font-size: 38px;
      font-weight: 800;
      letter-spacing: 8px;
      color: #121217;
      font-family: 'Space Grotesk', -apple-system, monospace;
      margin: 6px 0;
    }
    .otp-expiry {
      font-size: 12px;
      color: #76757f;
      margin-top: 6px;
    }
    .footer-bar {
      background-color: #f7f6f2;
      padding: 24px 32px;
      text-align: center;
      border-top: 1px solid #ebe8e1;
      font-size: 12px;
      color: #76757f;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <table class="container" width="100%" cellpadding="0" cellspacing="0" align="center">
      <tr>
        <td class="header-bar">
          <div class="brand-title">Vistāra Krafts</div>
          <div class="brand-tagline">Epoxy &amp; Keepsake Atelier</div>
        </td>
      </tr>
      <tr>
        <td class="content">
          <div class="greeting">${greeting}</div>
          <p class="body-p">
            Thank you for registering with Vistāra Krafts. To verify your email address and securely activate your account, please enter the following 6-digit verification code:
          </p>
          <div class="otp-card">
            <div class="otp-label">Your Verification Code</div>
            <div class="otp-code">${code}</div>
            <div class="otp-expiry">Valid for 15 minutes • Do not share this code with anyone</div>
          </div>
          <p class="body-p">
            Please enter this code on the website screen to complete your registration. If you did not create a Vistāra Krafts account, you can safely ignore this email.
          </p>
        </td>
      </tr>
      <tr>
        <td class="footer-bar">
          <div>© 2026 Vistāra Krafts (@resin.art.memories). All rights reserved.</div>
          <div style="margin-top: 4px;">Guwahati, Assam, India • ISO 9001:2015 Certified Atelier</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
  }

  /**
   * Builds the plain-text fallback version of the OTP email.
   */
  static buildOtpEmailText({ name, code }) {
    const greetingName = (name && String(name).trim().length > 0 && String(name).trim().toLowerCase() !== 'patron')
      ? String(name).trim()
      : '';
    const greeting = greetingName ? `Dear ${greetingName},` : 'Dear Patron,';

    return `${greeting}

Thank you for registering with Vistāra Krafts.

Your 6-digit verification code is: ${code}

This code is valid for 15 minutes. Enter this code on the website screen to complete your registration.

If you did not request this verification code, please ignore this email.

Warm regards,
The Vistāra Krafts Atelier Team
© 2026 Vistāra Krafts (@resin.art.memories)
Guwahati, Assam, India
`;
  }

  /**
   * Sends the 6-digit verification OTP email via Resend API.
   */
  static async sendVerificationOtpEmail({ email, name, code }) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('A valid recipient email address is required.');
    }
    if (!code || String(code).trim().length !== 6) {
      throw new Error('A valid 6-digit verification code is required.');
    }
    if (!CONFIG.RESEND_API_KEY) {
      throw new Error('Resend API key is not configured on the server.');
    }

    const htmlContent = this.buildOtpEmailHtml({ name, code, siteUrl: CONFIG.SITE_URL });
    const textContent = this.buildOtpEmailText({ name, code });
    const subject = `Your Vistāra Krafts Verification Code: ${code}`;

    let dispatched;
    try {
      dispatched = await this.dispatchResend({
        purpose: 'security',
        to: email,
        subject,
        html: htmlContent,
        text: textContent
      });
    } catch (err) {
      console.error('[EmailService] Resend OTP Error:', err.message);
      throw new Error(`Failed to deliver OTP email via Resend: ${err.message}`);
    }

    console.log(`[EmailService] OTP email successfully dispatched via Resend to ${email} (ID: ${dispatched.id})`);
    return {
      success: true,
      id: dispatched.id,
      from: dispatched.from,
      to: email
    };
  }

  /**
   * Builds the responsive branded HTML password reset email for Vistāra Krafts.
   * Uses only the branded vistarakrafts.com/reset-password URL (never raw supabase.co URLs).
   */
  static buildPasswordResetEmailHtml({ name, resetUrl, expiresMinutes = 60, siteUrl = 'https://www.vistarakrafts.com' }) {
    const safeName = String(name || 'there').trim().replace(/[<>]/g, '');
    const safeUrl = String(resetUrl || `${siteUrl}/reset-password`).trim();
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Reset Your Password — Vistāra Krafts</title>
</head>
<body style="margin:0;padding:24px 12px;background:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1c1b18;">
  <table width="100%" cellpadding="0" cellspacing="0" align="center" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6e2d8;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#031a38;padding:24px 28px;text-align:center;">
        <div style="color:#ffffff;font-size:20px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;">Vistāra Krafts</div>
        <div style="color:#c4a482;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;margin-top:4px;">Password Reset</div>
      </td>
    </tr>
    <tr>
      <td style="padding:32px 28px;">
        <h1 style="margin:0 0 12px;font-size:22px;color:#031a38;font-weight:700;">Reset your password</h1>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#44423c;">Hi ${safeName},</p>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#44423c;">We received a request to reset the password for your Vistāra Krafts account. Tap the button below to choose a new password.</p>
        <table cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 24px;">
          <tr>
            <td align="center" style="background:#031a38;border-radius:10px;">
              <a href="${safeUrl}" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;letter-spacing:0.02em;">Reset Password</a>
            </td>
          </tr>
        </table>
        <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#6e6a61;">This link is valid for <strong>${expiresMinutes} minutes</strong> and can only be used once.</p>
        <p style="margin:0 0 20px;font-size:13px;line-height:1.5;color:#6e6a61;">If you did not ask to reset your password, you can safely ignore this email.</p>
        <div style="border-top:1px solid #edeae2;padding-top:16px;font-size:12px;line-height:1.5;color:#8a857b;word-break:break-all;">
          If the button doesn’t work, copy and paste this link into your browser:<br>
          <a href="${safeUrl}" style="color:#031a38;">${safeUrl}</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background:#faf8f5;padding:16px 28px;text-align:center;font-size:12px;color:#8a857b;border-top:1px solid #edeae2;">
        Vistāra Krafts • Guwahati, Assam • <a href="${siteUrl}" style="color:#031a38;text-decoration:none;">vistarakrafts.com</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  /**
   * Builds the plain-text fallback for the password reset email.
   */
  static buildPasswordResetEmailText({ name, resetUrl, expiresMinutes = 60 }) {
    const safeName = String(name || 'there').trim();
    return [
      `Hi ${safeName},`,
      '',
      'We received a request to reset the password for your Vistāra Krafts account.',
      '',
      'Reset your password using this link:',
      resetUrl,
      '',
      `This link is valid for ${expiresMinutes} minutes and can only be used once.`,
      '',
      'If you did not request a password reset, you can safely ignore this email.',
      '',
      '— Vistāra Krafts',
      'https://www.vistarakrafts.com'
    ].join('\n');
  }

  /**
   * Sends the branded password reset email via Resend API from security@vistarakrafts.com.
   */
  static async sendPasswordResetEmail({ email, name, resetUrl }) {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('A valid recipient email address is required.');
    }
    if (!resetUrl || !/^https?:\/\//i.test(resetUrl)) {
      throw new Error('A valid password reset URL is required.');
    }
    if (!CONFIG.RESEND_API_KEY) {
      throw new Error('Resend API key is not configured on the server.');
    }

    const htmlContent = this.buildPasswordResetEmailHtml({
      name,
      resetUrl,
      expiresMinutes: 60,
      siteUrl: CONFIG.SITE_URL || 'https://www.vistarakrafts.com'
    });
    const textContent = this.buildPasswordResetEmailText({
      name,
      resetUrl,
      expiresMinutes: 60
    });
    const subject = 'Reset your Vistāra Krafts password';

    const dispatched = await this.dispatchResend({
      purpose: 'security',
      to: email,
      subject,
      html: htmlContent,
      text: textContent
    });

    console.log(`[EmailService] Password reset email sent via Resend to ${email} (ID: ${dispatched.id})`);
    return {
      success: true,
      id: dispatched.id,
      from: dispatched.from,
      to: email
    };
  }

  /**
   * Sends confirmed order summary from orders@vistarakrafts.com (idempotent per order).
   */
  static async sendOrderConfirmationEmail({ order, siteUrl = CONFIG.SITE_URL || 'https://vistarakrafts.com' }) {
    const recipient = String(order?.customer_email || order?.email || '').trim().toLowerCase();
    if (!recipient || recipient === 'patron@vistarakrafts.com' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return { success: false, skipped: true, reason: 'No valid customer email' };
    }
    const orderNumber = String(order?.order_number || order?.orderId || '').trim();
    if (!orderNumber) return { success: false, skipped: true, reason: 'Missing order number' };
    if (dispatchedOrderConfirmations.has(orderNumber)) {
      return { success: true, already_sent: true, orderNumber };
    }
    if (!CONFIG.RESEND_API_KEY) {
      return { success: false, skipped: true, reason: 'Resend API key not configured' };
    }

    const items = Array.isArray(order?.items) ? order.items : [];
    const itemsHtml = items.map((it) => {
      const name = String(it.productName || it.name || 'Studio Item').replace(/</g, '&lt;');
      const qty = Number(it.quantity || it.qty || 1);
      const price = Number(it.totalPrice || (Number(it.unitPrice || it.price || 0) * qty));
      return `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #ebe8e1;font-size:13px;color:#1a1a1e;">${name} &times; ${qty}</td>
        <td style="padding:10px 0;border-bottom:1px solid #ebe8e1;font-size:13px;color:#1a1a1e;text-align:right;font-weight:600;">&#8377;${price.toLocaleString('en-IN')}</td>
      </tr>`;
    }).join('');

    const subtotal = Number(order?.subtotal || 0);
    const discount = Number(order?.discount || 0);
    const shippingFee = Number(order?.shipping_fee ?? order?.shippingFee ?? 0);
    const total = Number(order?.total || 0);
    const shippingLabel = shippingFee === 0 ? 'FREE' : `&#8377;${shippingFee.toLocaleString('en-IN')}`;
    const ordersUrl = `${String(siteUrl).replace(/\/$/, '')}/#/orders`;

    const html = `<!DOCTYPE html>
<html lang="en"><body style="margin:0;padding:0;background:#f7f6f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1a1a1e;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:16px;border:1px solid #e7e5df;overflow:hidden;">
    <div style="background:#121217;padding:28px 32px;text-align:center;">
      <div style="color:#ffffff;font-size:20px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;">Vist&#257;ra Krafts</div>
      <div style="color:#c4a482;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;margin-top:6px;">Order Confirmation</div>
    </div>
    <div style="padding:32px;">
      <p style="font-size:16px;font-weight:600;margin:0 0 12px;">Thank you, ${String(order?.customer_name || 'Patron').replace(/</g, '&lt;')}!</p>
      <p style="font-size:14px;line-height:1.6;color:#4a4a52;margin:0 0 20px;">Your order <strong>${orderNumber}</strong> is confirmed and allocated to our Guwahati atelier studio.</p>
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">${itemsHtml}</table>
      <table style="width:100%;border-collapse:collapse;font-size:13px;color:#4a4a52;">
        <tr><td style="padding:4px 0;">Subtotal</td><td style="text-align:right;">&#8377;${subtotal.toLocaleString('en-IN')}</td></tr>
        ${discount > 0 ? `<tr><td style="padding:4px 0;color:#266b4e;">Discount</td><td style="text-align:right;color:#266b4e;">-&#8377;${discount.toLocaleString('en-IN')}</td></tr>` : ''}
        <tr><td style="padding:4px 0;">Delivery Charges</td><td style="text-align:right;">${shippingLabel}</td></tr>
        <tr><td style="padding:10px 0 0;font-size:15px;font-weight:700;color:#121217;border-top:1px solid #ebe8e1;">Total</td><td style="padding:10px 0 0;font-size:15px;font-weight:700;color:#121217;text-align:right;border-top:1px solid #ebe8e1;">&#8377;${total.toLocaleString('en-IN')}</td></tr>
      </table>
      <div style="text-align:center;margin-top:26px;">
        <a href="${ordersUrl}" style="display:inline-block;background:#121217;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:12px 28px;border-radius:9999px;">Track Your Order</a>
      </div>
    </div>
    <div style="background:#faf9f6;border-top:1px solid #ebe8e1;padding:20px 32px;text-align:center;font-size:12px;color:#6e6a61;">
      Need help? Reply to this email or write to <a href="mailto:support@vistarakrafts.com" style="color:#121217;">support@vistarakrafts.com</a>
    </div>
  </div>
</body></html>`;

    const text = `Thank you, ${order?.customer_name || 'Patron'}!\n\nYour Vistāra Krafts order ${orderNumber} is confirmed.\nSubtotal: INR ${subtotal}\nDelivery Charges: ${shippingFee === 0 ? 'FREE' : `INR ${shippingFee}`}\nTotal: INR ${total}\n\nTrack your order: ${ordersUrl}\nSupport: support@vistarakrafts.com`;

    const res = await this.dispatchResend({
      purpose: 'orders',
      to: recipient,
      subject: `Order Confirmed: ${orderNumber} • Vistāra Krafts`,
      html,
      text,
      replyTo: 'support@vistarakrafts.com'
    });
    dispatchedOrderConfirmations.add(orderNumber);
    return res;
  }

  /**
   * Sends verified payment receipt from payments@vistarakrafts.com (idempotent per payment).
   */
  static async sendPaymentConfirmationEmail({ order, paymentId, razorpayOrderId, amount, method = 'Online', siteUrl = CONFIG.SITE_URL || 'https://vistarakrafts.com' }) {
    const recipient = String(order?.customer_email || order?.email || '').trim().toLowerCase();
    if (!recipient || recipient === 'patron@vistarakrafts.com' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return { success: false, skipped: true, reason: 'No valid customer email' };
    }
    const orderNumber = String(order?.order_number || order?.orderId || '').trim();
    const dedupeKey = String(paymentId || orderNumber || '').trim();
    if (!dedupeKey) return { success: false, skipped: true, reason: 'Missing payment identifier' };
    if (dispatchedPaymentConfirmations.has(dedupeKey)) {
      return { success: true, already_sent: true, paymentId };
    }
    if (!CONFIG.RESEND_API_KEY) {
      return { success: false, skipped: true, reason: 'Resend API key not configured' };
    }

    const paidAmount = Number(amount ?? order?.total ?? 0);
    const deliveryFee = Number(order?.shipping_fee ?? order?.shippingFee ?? 0);
    const ordersUrl = `${String(siteUrl).replace(/\/$/, '')}/#/orders`;

    const html = `<!DOCTYPE html>
<html lang="en"><body style="margin:0;padding:0;background:#f7f6f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1a1a1e;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:16px;border:1px solid #e7e5df;overflow:hidden;">
    <div style="background:#121217;padding:28px 32px;text-align:center;">
      <div style="color:#ffffff;font-size:20px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;">Vist&#257;ra Krafts</div>
      <div style="color:#c4a482;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;margin-top:6px;">Verified Payment Receipt</div>
    </div>
    <div style="padding:32px;">
      <p style="font-size:16px;font-weight:600;margin:0 0 12px;">Payment Verified Successfully</p>
      <p style="font-size:14px;line-height:1.6;color:#4a4a52;margin:0 0 20px;">We have verified your payment of <strong>&#8377;${paidAmount.toLocaleString('en-IN')}</strong> for order <strong>${orderNumber}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;background:#faf9f6;border:1px solid #ebe8e1;border-radius:10px;">
        <tr><td style="padding:10px 14px;color:#6e6a61;">Order Reference</td><td style="padding:10px 14px;text-align:right;font-weight:600;">${orderNumber}</td></tr>
        <tr><td style="padding:10px 14px;color:#6e6a61;">Payment ID</td><td style="padding:10px 14px;text-align:right;font-family:monospace;">${String(paymentId || '')}</td></tr>
        ${razorpayOrderId ? `<tr><td style="padding:10px 14px;color:#6e6a61;">Gateway Order ID</td><td style="padding:10px 14px;text-align:right;font-family:monospace;">${String(razorpayOrderId)}</td></tr>` : ''}
        <tr><td style="padding:10px 14px;color:#6e6a61;">Method</td><td style="padding:10px 14px;text-align:right;text-transform:uppercase;">${String(method || 'Online')}</td></tr>
        <tr><td style="padding:10px 14px;color:#6e6a61;">Delivery Charges</td><td style="padding:10px 14px;text-align:right;">${deliveryFee === 0 ? 'FREE' : `&#8377;${deliveryFee.toLocaleString('en-IN')}`}</td></tr>
        <tr><td style="padding:10px 14px;color:#121217;font-weight:700;">Amount Paid</td><td style="padding:10px 14px;text-align:right;font-weight:700;color:#266b4e;">&#8377;${paidAmount.toLocaleString('en-IN')}</td></tr>
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${ordersUrl}" style="display:inline-block;background:#121217;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:12px 28px;border-radius:9999px;">View Invoice &amp; Order Status</a>
      </div>
    </div>
    <div style="background:#faf9f6;border-top:1px solid #ebe8e1;padding:20px 32px;text-align:center;font-size:12px;color:#6e6a61;">
      Billing questions? Contact <a href="mailto:support@vistarakrafts.com" style="color:#121217;">support@vistarakrafts.com</a>
    </div>
  </div>
</body></html>`;

    const text = `Payment Verified Successfully\n\nOrder Reference: ${orderNumber}\nPayment ID: ${paymentId}\nMethod: ${method}\nDelivery Charges: ${deliveryFee === 0 ? 'FREE' : `INR ${deliveryFee}`}\nAmount Paid: INR ${paidAmount}\n\nView order & invoice: ${ordersUrl}`;

    const res = await this.dispatchResend({
      purpose: 'payments',
      to: recipient,
      subject: `Payment Verified: ₹${paidAmount.toLocaleString('en-IN')} (${orderNumber}) • Vistāra Krafts`,
      html,
      text,
      replyTo: 'support@vistarakrafts.com'
    });
    dispatchedPaymentConfirmations.add(dedupeKey);
    return res;
  }

  /**
   * Sends general automated notifications from noreply@vistarakrafts.com.
   */
  static async sendAutomatedNotificationEmail({ to, subject, html, text }) {
    return this.dispatchResend({
      purpose: 'noreply',
      to,
      subject,
      html,
      text
    });
  }
}
