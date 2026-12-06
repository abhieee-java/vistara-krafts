import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function isWorkersRuntime() {
  return (
    typeof globalThis !== 'undefined' &&
    (globalThis.__CF_WORKER__ === true ||
      (typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers'))
  );
}

// Automatically load local .env if present in Node environments without requiring dotenv dependency.
// Never reads .env from disk inside Cloudflare Workers.
function loadEnvFile() {
  if (isWorkersRuntime()) return;
  if (typeof fs?.existsSync !== 'function' || typeof process?.cwd !== 'function') return;

  let moduleDir = '';
  try {
    const filename = fileURLToPath(import.meta.url);
    moduleDir = path.dirname(filename);
  } catch (_e) {
    moduleDir = process.cwd();
  }

  const candidatePaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(moduleDir, '../.env'),
    path.resolve(moduleDir, '.env')
  ];

  for (const envPath of candidatePaths) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        for (const line of content.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx > 0) {
            const key = trimmed.substring(0, eqIdx).trim();
            const val = trimmed.substring(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
        break;
      } catch (_e) {}
    }
  }
}

loadEnvFile();

let runtimeEnv = {};
const configOverrides = Object.create(null);

export function setRuntimeEnv(env = {}) {
  runtimeEnv = env && typeof env === 'object' ? env : {};
}

export function clearRuntimeEnv() {
  runtimeEnv = {};
}

function readEnv(key) {
  if (runtimeEnv && runtimeEnv[key] !== undefined && runtimeEnv[key] !== null && runtimeEnv[key] !== '') {
    return String(runtimeEnv[key]);
  }
  if (typeof process !== 'undefined' && process.env && process.env[key] !== undefined && process.env[key] !== '') {
    return String(process.env[key]);
  }
  return '';
}

function defineConfigProp(target, prop, resolver) {
  Object.defineProperty(target, prop, {
    enumerable: true,
    configurable: true,
    get() {
      if (Object.prototype.hasOwnProperty.call(configOverrides, prop)) {
        return configOverrides[prop];
      }
      return resolver();
    },
    set(value) {
      configOverrides[prop] = value;
    }
  });
}

export const CONFIG = {};

defineConfigProp(CONFIG, 'RAZORPAY_KEY_ID', () => readEnv('RAZORPAY_KEY_ID') || readEnv('VITE_RAZORPAY_KEY_ID') || 'rzp_test_TpT9QQKuBwPSmm');
defineConfigProp(CONFIG, 'RAZORPAY_KEY_SECRET', () => readEnv('RAZORPAY_KEY_SECRET') || '');
defineConfigProp(CONFIG, 'RAZORPAY_WEBHOOK_SECRET', () => readEnv('RAZORPAY_WEBHOOK_SECRET') || readEnv('RAZORPAY_KEY_SECRET') || '');

defineConfigProp(CONFIG, 'SUPABASE_URL', () => readEnv('SUPABASE_URL') || readEnv('VITE_SUPABASE_URL') || 'https://niamxrskqhjvzwxomxrx.supabase.co');
defineConfigProp(CONFIG, 'SUPABASE_ANON_KEY', () => readEnv('SUPABASE_ANON_KEY') || readEnv('VITE_SUPABASE_ANON_KEY') || 'sb_publishable_gK22Lr7xNqKI7VFAfnsQTA_7UD0S2iu');
defineConfigProp(CONFIG, 'SUPABASE_SERVICE_ROLE_KEY', () => readEnv('SUPABASE_SERVICE_ROLE_KEY') || readEnv('SUPABASE_SERVICE_KEY') || '');

defineConfigProp(CONFIG, 'FREE_SHIPPING_THRESHOLD', () => Number(readEnv('FREE_SHIPPING_THRESHOLD') || 999));
defineConfigProp(CONFIG, 'STANDARD_SHIPPING_FEE', () => Number(readEnv('STANDARD_SHIPPING_FEE') || 99));
defineConfigProp(CONFIG, 'GST_RATE_PERCENT', () => 18);
defineConfigProp(CONFIG, 'CURRENCY', () => 'INR');

defineConfigProp(CONFIG, 'SITE_URL', () => readEnv('SITE_URL') || 'https://vistarakrafts.com');

defineConfigProp(CONFIG, 'RESEND_API_KEY', () => readEnv('RESEND_API_KEY') || '');
defineConfigProp(CONFIG, 'RESEND_FROM_EMAIL', () => readEnv('RESEND_FROM_EMAIL') || 'Vistāra Krafts <welcome@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_WELCOME_FROM_EMAIL', () => readEnv('RESEND_WELCOME_FROM_EMAIL') || readEnv('RESEND_FROM_EMAIL') || 'Vistāra Krafts <welcome@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_NOREPLY_FROM_EMAIL', () => readEnv('RESEND_NOREPLY_FROM_EMAIL') || 'Vistāra Krafts <noreply@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_SECURITY_FROM_EMAIL', () => readEnv('RESEND_SECURITY_FROM_EMAIL') || readEnv('RESEND_OTP_FROM_EMAIL') || 'Vistāra Krafts Security <security@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_OTP_FROM_EMAIL', () => readEnv('RESEND_SECURITY_FROM_EMAIL') || readEnv('RESEND_OTP_FROM_EMAIL') || 'Vistāra Krafts Security <security@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_ORDERS_FROM_EMAIL', () => readEnv('RESEND_ORDERS_FROM_EMAIL') || 'Vistāra Krafts Orders <orders@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_PAYMENTS_FROM_EMAIL', () => readEnv('RESEND_PAYMENTS_FROM_EMAIL') || 'Vistāra Krafts Payments <payments@vistarakrafts.com>');
defineConfigProp(CONFIG, 'RESEND_SUPPORT_FROM_EMAIL', () => readEnv('RESEND_SUPPORT_FROM_EMAIL') || 'Vistāra Krafts Support <support@vistarakrafts.com>');
