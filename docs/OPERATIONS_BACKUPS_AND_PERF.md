# Performance, Monitoring, Backups & Restore Test

## 1. Bundle Budget & Code Splitting
Route-level lazy loading splits Teacher, Admin, Finance, Reports, and Parent portals into separate chunks, while vendor libraries (`recharts`, `dexie`, `@supabase`, `react-icons`, `i18next`) live in dedicated cached chunks.

Run after every release build:
```bash
npm run build
node scripts/verify-bundle-budget.mjs
```

Thresholds tuned for low-end Android WebView and intermittent 3G connections:
- Largest single JS chunk: **≤ 350 KB gzip**
- Total CSS: **≤ 80 KB gzip**

## 2. Lighthouse PWA Audit
Run against the production build or preview URL:
```bash
npx lighthouse http://127.0.0.1:3000 \
  --only-categories=pwa,performance,accessibility,best-practices \
  --form-factor=mobile \
  --output=html --output-path=./lighthouse-report.html
```

Verify:
- Installable web app manifest (`id`, `name`, `short_name`, `192`, `512`, separate `maskable` icon)
- Service worker registered with `NetworkFirst` data cache + `CacheFirst` static assets
- Offline fallback (`/offline.html`) present

## 3. Error Monitoring (Sentry) & Minimal Analytics
- Set `VITE_SENTRY_DSN` in your deployment environment secrets (never commit it).
- `src/lib/monitoring.ts` automatically scrubs phone numbers, long numeric IDs, Bearer tokens, PINs, and OTP codes before sending any error envelope.
- `recordRouteView` stores only cookie-free, device-local aggregate counts (no user IDs, no third-party cookies, no ad trackers).

## 4. Database Backups & Restore Drill (Supabase Postgres)
### Daily Automated Backup
Enable Supabase Point-in-Time Recovery (PITR) or run a scheduled encrypted `pg_dump` job:
```bash
pg_dump "$SUPABASE_DB_URL" \
  --format=custom \
  --no-owner \
  --file="backup-sbc-$(date +%Y%m%d).dump"
```

### Quarterly Restore Test Procedure
1. Provision a temporary staging database (never overwrite production).
2. Restore the latest dump:
   ```bash
   pg_restore --clean --if-exists --no-owner -d "$STAGING_DB_URL" backup-sbc-YYYYMMDD.dump
   ```
3. Run sanity assertions against restored tables:
   - Row counts match `schools`, `students`, `marks`, `payments`, `audit_log`.
   - `student_fee_balances` view returns zero negative corruption and matches latest receipts.
   - `prevent_payment_delete` trigger and RLS policies remain enabled.
4. Record restore duration (RTO) and data freshness (RPO), then delete the temporary staging DB.
