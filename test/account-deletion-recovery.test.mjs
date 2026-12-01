import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STOREFRONT_ROOT = path.join(__dirname, '..');
const ADMIN_ROOT = path.join(STOREFRONT_ROOT, '..', 'vistara-krafts-admin');

test('Automated 90-Day Account Deletion & Recovery System Verification Suite', async (t) => {
  const migrationSql = fs.readFileSync(
    path.join(STOREFRONT_ROOT, 'supabase', 'migrations', '20261202_account_deletion_and_recovery.sql'),
    'utf8'
  );
  const appJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'app.js'), 'utf8');
  const storeBridgeJs = fs.readFileSync(path.join(STOREFRONT_ROOT, 'store-bridge.js'), 'utf8');
  const grievancesTsx = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'pages', 'Grievances.tsx'), 'utf8');
  const dpdpServiceTs = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'services', 'dpdpService.ts'), 'utf8');
  const storeCtxTsx = fs.readFileSync(path.join(ADMIN_ROOT, 'src', 'context', 'StoreContext.tsx'), 'utf8');

  await t.test('1. Backend SQL: Server-clock 90-day lifecycle, duplicate prevention, concurrency locks & retry backoff', () => {
    assert.ok(migrationSql.includes("interval '90 days'"), 'Must compute 90-day window on server');
    assert.ok(migrationSql.includes('idx_unique_active_account_deletion'), 'Must prevent duplicate active deletion schedules');
    assert.ok(migrationSql.includes('FOR UPDATE SKIP LOCKED'), 'Scheduled deletion job must lock rows against concurrent restoration');
    assert.ok(migrationSql.includes('FOR UPDATE;'), 'Restore RPC must lock active request row');
    assert.ok(migrationSql.includes('next_retry_at') && migrationSql.includes('retry_count'), 'Failed deletions must record retry backoff');
    assert.ok(migrationSql.includes("cron.schedule"), 'Must schedule automated pg_cron cleanup');
    assert.ok(migrationSql.includes('UPDATE public.orders SET user_id = NULL') || migrationSql.includes('SET user_id = NULL\n        WHERE user_id = v_rec.user_id'), 'Must preserve financial orders while unlinking deleted user');
    assert.ok(migrationSql.includes('DELETE FROM auth.users WHERE id = v_rec.user_id'), 'Must permanently remove auth record after 90 days');
    assert.ok(migrationSql.includes('REVOKE ALL ON FUNCTION public.process_expired_account_deletions(INTEGER) FROM PUBLIC, anon, authenticated'));
    assert.ok(migrationSql.includes("COALESCE(deletion_status, 'active') <> 'active'"), 'Pending/deleted accounts must be blocked in is_customer_blocked');
  });

  await t.test('2. Automated Email Notifications: Customer request, restoration, permanent deletion & Admin alerts', () => {
    assert.ok(migrationSql.includes('Your Vistāra Krafts Account Deletion Request'), 'Customer confirmation email on request');
    assert.ok(migrationSql.includes('[Vistāra Krafts Admin] New Account Deletion Request'), 'Admin notification on request');
    assert.ok(migrationSql.includes('Your Vistāra Krafts Account Has Been Restored'), 'Customer confirmation email on restoration');
    assert.ok(migrationSql.includes('[Vistāra Krafts Admin] Account Deletion Cancelled & Restored'), 'Admin notification on cancellation');
    assert.ok(migrationSql.includes('Your Vistāra Krafts Account Has Been Permanently Deleted'), 'Customer confirmation email on permanent deletion');
  });

  await t.test('3. Storefront UI & Recovery Gate: Settings button, 90-day modal, global sign-out & login recovery intercept', () => {
    assert.ok(appJs.includes('id="request-account-deletion-btn"'));
    assert.ok(appJs.includes('The account will be permanently deleted after 90 days.'));
    assert.ok(appJs.includes('You can restore your account within this period'));
    assert.ok(appJs.includes('Our support team will contact you regarding your request.'));
    assert.ok(appJs.includes("sb.auth.signOut({ scope: 'global' })"), 'Must terminate active sessions after deletion request');
    assert.ok(appJs.includes('Restore your account?'));
    assert.ok(appJs.includes('Your account is scheduled for permanent deletion. You can restore your account before the remaining recovery period ends.'));
    assert.ok(appJs.includes('Restore My Account'));
    assert.ok(appJs.includes('Continue with Account Deletion'));
    assert.ok(appJs.includes("sb.rpc('get_account_deletion_status')"), 'Must check server-side deletion status before granting access');
    assert.ok(appJs.includes("sb.rpc('restore_deleted_account')"), 'Must call server RPC to restore account');
    assert.ok(storeBridgeJs.includes('options.keepSupabaseSession'), 'logoutPatron must support keepSupabaseSession option');
    assert.ok(appJs.includes('Store.logoutPatron({ keepSupabaseSession: true })'), 'Must keep Supabase JWT alive while recovery modal is open');
    assert.ok(appJs.includes('sb.auth.setSession({'), 'confirmRestoreAccount must restore client JWT session if missing');
    assert.ok(appJs.includes('renderActiveView({ preserveScroll: true })'), 'finishLoginAndNavigate must preserve scroll when staying on same route');
  });

  await t.test('4. Admin Panel Grievance Integration: All required fields, Realtime alerts & countdown isolation', () => {
    assert.ok(grievancesTsx.includes('Account Deletion Requests (90-Day Automated Lifecycle)'));
    assert.ok(grievancesTsx.includes('req.fullName') && grievancesTsx.includes('req.email') && grievancesTsx.includes('req.phone'));
    assert.ok(grievancesTsx.includes('req.requestedAt') && grievancesTsx.includes('req.scheduledDeletionAt') && grievancesTsx.includes('req.remainingDays'));
    assert.ok(grievancesTsx.includes('req.supportContactStatus') && grievancesTsx.includes('req.status'));
    assert.ok(grievancesTsx.includes('never pauses, delays, or restarts the countdown'));
    assert.ok(dpdpServiceTs.includes('admin_get_account_deletion_requests') && dpdpServiceTs.includes('admin_update_deletion_support_status'));
    assert.ok(storeCtxTsx.includes("table: 'account_deletion_requests'"), 'Admin StoreContext must subscribe to realtime deletion events');
  });
});
