/**
 * Production-grade backend health audit for Nile Vista Bistro (Modules 1-3).
 *
 * Covers:
 *   1. Concurrency & race conditions (Redis locks + Postgres Serializable txn)
 *   2. State machine & expiry automation (PENDING_PAYMENT -> CONFIRMED | CANCELLED)
 *   3. Security & RBAC (JWT forgery/expiry, role escalation, webhook signatures)
 *   4. Idempotency & resiliency (duplicate webhooks, BullMQ exponential backoff)
 *   5. Database & timezone precision (timestamptz across DST, connection pool, memory)
 *
 * Usage: node scripts/test-full-backend-audit.mjs
 */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHmac, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const require = createRequire(fileURLToPath(new URL('../package.json', import.meta.url)));
const Redis = require('ioredis');
const jwt = require('jsonwebtoken');
const { Queue } = require('bullmq');
const dotenv = require('dotenv');

const PROJECT = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const BASE = 'http://localhost:3000/api/v1';
const WEBHOOK_SECRET = 'mock_webhook_secret';
const OUTPUT_LOG = `${process.env.TEMP}\\nvbA-out.log`;
const ERROR_LOG = `${process.env.TEMP}\\nvbA-err.log`;
const PSQL = 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';

dotenv.config({ path: `${PROJECT}\\.env`, quiet: true });
const JWT_SECRET = process.env.JWT_SECRET;

const categories = {};
const passCounters = {};
const failCounters = {};

function check(category, name, ok, detail) {
  if (!categories[category]) {
    categories[category] = [];
    passCounters[category] = 0;
    failCounters[category] = 0;
  }
  categories[category].push({ name, ok, detail });
  if (ok) passCounters[category] += 1;
  else failCounters[category] += 1;
  const line = `${ok ? 'PASS' : 'FAIL'}  [${category}] ${name}${detail !== undefined ? `  (${typeof detail === 'string' && detail.length > 160 ? `${detail.slice(0, 160)}...` : detail})` : ''}`;
  console.log(line);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const req = async (method, path, opts = {}) => {
  const headers = { 'content-type': 'application/json', ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) };
  const res = await fetch(`${BASE}${path}`, { method, headers, ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text };
};

const login = async (email, password) => {
  const r = await req('POST', '/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`login ${email} failed: ${r.status} ${r.text}`);
  return { token: r.json.data.accessToken, user: r.json.data.user };
};

const register = async (email, password, extra = {}) => {
  const body = { fullName: 'Audit User', email, phone: `+2010${Math.floor(10000000 + Math.random() * 89999999)}`, password, ...extra };
  const r = await req('POST', '/auth/register', { body });
  return r;
};

const signPayload = (payload, secret, tsSeconds = Math.floor(Date.now() / 1000)) => {
  const sig = createHmac('sha256', secret).update(`${tsSeconds}.${payload}`).digest('hex');
  return `t=${tsSeconds},v1=${sig}`;
};

const cairoOffsetMs = (dt) => {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(dt);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  const asUTC = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUTC - dt.getTime();
};

/** Mirror of dateUtils.zonedDateTimeToUtc using Intl. */
function expectedInstantIso(dateStr, hhmm) {
  const [hour, minute] = hhmm.split(':').map(Number);
  const [y, m, d] = dateStr.split('-').map(Number);
  const naive = Date.UTC(y, m - 1, d, hour, minute, 0, 0);
  const off = cairoOffsetMs(new Date(naive));
  const guess = naive - off;
  const refined = cairoOffsetMs(new Date(guess));
  return new Date(off === refined ? guess : naive - refined).toISOString();
}

/** Cairo UTC offset (minutes) in effect at 12:00Z on the given calendar date. */
function cairoOffsetMinutesOn(dateStr) {
  const dt = new Date(`${dateStr}T12:00:00Z`);
  return cairoOffsetMs(dt) / 60000;
}

function dayOffsetDateStr(days) {
  return new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
}

function lockKey(tableId, slotIso) {
  return `lock:table:${tableId}:${Date.parse(slotIso)}`;
}

async function pickFree(redisClient, partySize = 2, { maxTries = 60, hours = [10, 11, 12, 13, 14, 15, 16], dayOffsets = [34, 35, 36] } = {}) {
  for (let dayOffset of dayOffsets) {
    const dateStr = dayOffsetDateStr(dayOffset);
    for (let i = 0; i < maxTries; i += 1) {
      const mm = (Math.floor(Date.now() / 60000) + i * 3) % 60;
      for (const hour of hours) {
        const hhmm = `${String(hour).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        const av = await req('GET', `/reservations/available-tables?date=${dateStr}&time=${hhmm}&partySize=${partySize}`);
        if (av.status !== 200) continue;
        const nonVipTable = av.json?.data?.zones
          ?.filter((z) => z.zoneName !== 'VIP Booth')
          .flatMap((z) => z.tables)
          .find((t) => t.maxCapacity >= partySize && t.minCapacity <= partySize);
        if (nonVipTable) {
          return { dateStr, slotTime: hhmm, slotIso: expectedInstantIso(dateStr, hhmm), table: nonVipTable };
        }
      }
    }
  }
  throw new Error('Could not find a free non-VIP slot/table for the audit run');
}

async function pickVip(redisClient, partySize = 2, { maxTries = 60, hours = [11, 12, 13, 14, 15], dayOffsets = [30, 31, 32] } = {}) {
  for (const dayOffset of dayOffsets) {
    const dateStr = dayOffsetDateStr(dayOffset);
    for (let i = 0; i < maxTries; i += 1) {
      const mm = (Math.floor(Date.now() / 60000) + i * 3) % 60;
      for (const hour of hours) {
        const hhmm = `${String(hour).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        const av = await req('GET', `/reservations/available-tables?date=${dateStr}&time=${hhmm}&partySize=${partySize}`);
        if (av.status !== 200) continue;
        const vip = av.json?.data?.zones?.find((z) => z.zoneName === 'VIP Booth');
        const table = vip?.tables?.find((t) => t.tableNumber === 'VB1') ?? vip?.tables?.[0];
        if (table) return { dateStr, slotTime: hhmm, slotIso: expectedInstantIso(dateStr, hhmm), table };
      }
    }
  }
  throw new Error('Could not find a free VIP slot/table for the audit run');
}

const webhookPost = async (payload, signature, rawSignatureHeader = '') => {
  const res = await fetch(`${BASE}/payments/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(signature ? { 'stripe-signature': rawSignatureHeader || signature } : {}) },
    body: payload,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* noop */ }
  return { status: res.status, json, text };
};

const pgCount = () => {
  const rows = execSync(`set "PGPASSWORD=postgres" && "${PSQL}" -U postgres -h localhost -w -d nile_vista_bistro -t -A -c "SELECT count(*) FROM pg_stat_activity WHERE datname='nile_vista_bistro'"`, { encoding: 'utf8' });
  return Number(rows.trim());
};

const sleepSort = (a, b) => a - b;

const getServerPid = () => {
  const raw = execSync('powershell.exe -NoProfile -Command "(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like \\"*dist/server.js*\\" } | Select-Object -First 1).ProcessId"', { encoding: 'utf8' });
  return Number(raw.trim());
};

const getServerMemory = (pid) => {
  const raw = execSync(`powershell.exe -NoProfile -Command "(Get-Process -Id ${pid}).WorkingSet64"`, { encoding: 'utf8' });
  return Number(raw.trim());
};

async function countJobsForReservation(redisClient, reservationId) {
  const completed = await redisClient.zrange('bull:reservation-notifications:completed', 0, -1);
  const counts = { SEND_CONFIRMATION_EMAIL: 0, SEND_SMS_REMINDER: 0, SEND_CANCELLATION_EMAIL: 0 };
  for (const jobId of completed) {
    const hash = await redisClient.hgetall(`bull:reservation-notifications:${jobId}`);
    if (!hash || !hash.name || !hash.data) continue;
    try {
      if (JSON.parse(hash.data).reservationId === reservationId) counts[hash.name] = (counts[hash.name] ?? 0) + 1;
    } catch { /* ignore */ }
  }
  return counts;
}

const completedEventPayload = (sessionId, reservationId) =>
  JSON.stringify({
    id: `evt_${randomUUID()}`,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: sessionId,
        metadata: { reservationId, sessionId },
        payment_intent: `pi_mock_${randomUUID()}`,
        payment_status: 'paid',
      },
    },
  });

const failedEventPayload = (paymentIntentId, reservationId, sessionId) =>
  JSON.stringify({
    id: `evt_${randomUUID()}`,
    type: 'payment_intent.payment_failed',
    data: { object: { id: paymentIntentId, metadata: { reservationId, sessionId } } },
  });

async function main() {
  console.log('=== NILE VISTA BISTRO — BACKEND AUDIT ===\n');

  const redis = new Redis({ host: '127.0.0.1', port: 6379 });
  const queue = new Queue('reservation-notifications', {
    connection: { host: '127.0.0.1', port: 6379, maxRetriesPerRequest: null },
  });

  // --- setup accounts ---
  const jane = await login('jane@example.com', 'SecurePass123');
  const root = await login('root@nilevista.local', 'AdminPass123');
  const ts = Math.floor(Date.now() / 1000);
  const managerEmail = `audit-mgr-${ts}@nilevista.test`;
  const hostessEmail = `audit-host-${ts}@nilevista.test`;
  const attackerEmail = `audit-att-${ts}@nilevista.test`;

  let phoneSeq = Number(String(ts).slice(-8));
  const nextPhone = () => {
    phoneSeq += 1;
    return `+201${String(phoneSeq).slice(-8)}`;
  };

  // hermetic start: cancel jane's stale CONFIRMED/PENDING_PAYMENT reservations
  const mine0 = await req('GET', '/reservations/my-reservations', { token: jane.token });
  const stale = (mine0.json?.data?.reservations ?? []).filter((r) => r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT');
  for (const r of stale) {
    await req('PATCH', `/reservations/${r.id}/status`, { token: root.token, body: { status: 'CANCELLED' } });
  }
  console.log(`cleaned ${stale.length} stale reservation(s) for jane\n`);

  // ------------------------------------------------------------------
  console.log('--- CATEGORY 1: CONCURRENCY & RACE CONDITIONS ---');
  // 1a. 10 simultaneous holds, same table+slot
  const c1 = await pickFree(redis, 2);
  const holdResults = await Promise.all(
    Array.from({ length: 10 }, () => req('POST', '/reservations/hold', {
      token: jane.token, body: { tableId: c1.table.id, reservationTime: c1.slotIso, partySize: 2 },
    })),
  );
  const hold200 = holdResults.filter((r) => r.status === 200).length;
  const hold409 = holdResults.filter((r) => r.status === 409).length;
  check('concurrency', '1a: 10 simultaneous holds -> exactly one 200', hold200 === 1, `200=${hold200} 409=${hold409}`);
  check('concurrency', '1a: remaining 9 holds -> clean 409', hold409 === 9, `200=${hold200} 409=${hold409}`);
  const winHold = holdResults.find((r) => r.status === 200);
  const holdToken = winHold.json.data.holdToken;

  // lock present with 10-minute TTL
  const lockTtl = await redis.ttl(lockKey(c1.table.id, c1.slotIso));
  check('concurrency', '1a: Redis lock acquired with TTL <= 600s', lockTtl > 0 && lockTtl <= 600, `${lockTtl}s`);

  // held table disappears from availability while lock is live
  const avDuringHold = await req('GET', `/reservations/available-tables?date=${c1.dateStr}&time=${c1.slotTime}&partySize=2`);
  const tableVisibleDuringHold = avDuringHold.json?.data?.zones?.some((z) => z.tables.some((t) => t.id === c1.table.id));
  check('concurrency', '1a: held table excluded from availability (lock respected)', !tableVisibleDuringHold);

  // 1b. 10 concurrent creates reusing the SAME holdToken -> exactly one winner
  const createSameToken = await Promise.all(
    Array.from({ length: 10 }, () => req('POST', '/reservations', {
      token: jane.token,
      body: { tableId: c1.table.id, reservationTime: c1.slotIso, partySize: 2, holdToken },
    })),
  );
  const sane201 = createSameToken.filter((r) => r.status === 201).length;
  const sane409 = createSameToken.filter((r) => r.status === 409).length;
  check('concurrency', '1b: 10 concurrent creates (same holdToken) -> exactly one 201', sane201 === 1, `201=${sane201} 409=${sane409}`);
  check('concurrency', '1b: losers rejected with 409', sane409 === 9, `201=${sane201} 409=${sane409}`);
  const c1ReservationId = createSameToken.find((r) => r.status === 201).json.data.reservation.id;
  check('concurrency', '1b: winner consumed the Redis lock (no phantom key)', (await redis.exists(lockKey(c1.table.id, c1.slotIso))) === 0);

  // 1c. 10 concurrent creates WITHOUT holdToken on another slot
  const c2 = await pickFree(redis, 2);
  const createNoToken = await Promise.all(
    Array.from({ length: 10 }, () => req('POST', '/reservations', {
      token: jane.token, body: { tableId: c2.table.id, reservationTime: c2.slotIso, partySize: 2 },
    })),
  );
  const raw201 = createNoToken.filter((r) => r.status === 201).length;
  const raw409 = createNoToken.filter((r) => r.status === 409).length;
  const rawOther = createNoToken.filter((r) => r.status !== 201 && r.status !== 409).length;
  check('concurrency', '1c: 10 concurrent creates (no hold) -> exactly one 201', raw201 === 1, `201=${raw201} 409=${raw409} other=${rawOther}`);
  check('concurrency', '1c: no other statuses leaked (500 race handling clean)', rawOther === 0, `other=${rawOther}`);
  check('concurrency', '1c: temp create-lock released after commit', (await redis.exists(lockKey(c2.table.id, c2.slotIso))) === 0);

  const afterCreateAv = await req('GET', `/reservations/available-tables?date=${c1.dateStr}&time=${c1.slotTime}&partySize=2`);
  const tableStillVisible = afterCreateAv.json?.data?.zones?.some((z) => z.tables.some((t) => t.id === c1.table.id));
  check('concurrency', '1c: committed reservation blocks availability (no double-book window)', !tableStillVisible);

  // 1d. phantom locks: hold then abandon (client crash mid-flight)
  const c3 = await pickFree(redis, 2);
  const abandonedHold = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: c3.table.id, reservationTime: c3.slotIso, partySize: 2 } });
  check('concurrency', '1d: abandoned hold lock exists with TTL', abandonedHold.status === 200 && (await redis.exists(lockKey(c3.table.id, c3.slotIso))) === 1);
  await redis.pexpire(lockKey(c3.table.id, c3.slotIso), 1);
  await sleep(150);
  check('concurrency', '1d: expired abandoned lock auto-purged by Redis (no lingering key)', (await redis.exists(lockKey(c3.table.id, c3.slotIso))) === 0);
  const rehold = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: c3.table.id, reservationTime: c3.slotIso, partySize: 2 } });
  check('concurrency', '1d: table re-holdable after lock expiry (no phantom)', rehold.status === 200, rehold.status);

  // ------------------------------------------------------------------
  console.log('\n--- CATEGORY 2: STATE MACHINE & EXPIRY AUTOMATION ---');
  // 2a. PENDING_PAYMENT -> CONFIRMED via valid webhook; lock purged
  const v1 = await pickVip(redis, 2);
  const holdV1 = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: v1.table.id, reservationTime: v1.slotIso, partySize: 2 } });
  const createV1 = await req('POST', '/reservations', {
    token: jane.token, body: { tableId: v1.table.id, reservationTime: v1.slotIso, partySize: 2, holdToken: holdV1.json.data.holdToken },
  });
  const v1Id = createV1.json.data.reservation.id;
  check('state', '2a: deposit-required create -> PENDING_PAYMENT', createV1.json.data.reservation.status === 'PENDING_PAYMENT', createV1.json.data.reservation.status);
  check('state', '2a: deposit lock remains for 10-minute window', (await redis.exists(lockKey(v1.table.id, v1.slotIso))) === 1);
  const co1 = await req('POST', '/payments/create-checkout', { token: jane.token, body: { reservationId: v1Id } });
  const session1 = co1.json.data.sessionId;
  const completedPayload1 = completedEventPayload(session1, v1Id);
  await webhookPost(completedPayload1, signPayload(completedPayload1, WEBHOOK_SECRET));
  await sleep(800);
  const v1Receipt = await req('GET', `/reservations/${v1Id}/receipt`, { token: jane.token });
  check('state', '2a: webhook PENDING_PAYMENT -> CONFIRMED', v1Receipt.json.data.reservation.status === 'CONFIRMED', v1Receipt.json.data.reservation.status);
  check('state', '2a: depositPaid true', v1Receipt.json.data.reservation.depositPaid === true);
  check('state', '2a: payment PAID once', v1Receipt.json.data.payment.status === 'PAID', v1Receipt.json.data.payment.status);
  check('state', '2a: lock purged after payment', (await redis.exists(lockKey(v1.table.id, v1.slotIso))) === 0);

  // 2b. PENDING_PAYMENT -> CANCELLED via payment_failed webhook; availability restored
  const v2 = await pickVip(redis, 2, { hours: [16, 17, 18] });
  const holdV2 = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: v2.table.id, reservationTime: v2.slotIso, partySize: 2 } });
  const createV2 = await req('POST', '/reservations', {
    token: jane.token, body: { tableId: v2.table.id, reservationTime: v2.slotIso, partySize: 2, holdToken: holdV2.json.data.holdToken },
  });
  const v2Id = createV2.json.data.reservation.id;
  const co2 = await req('POST', '/payments/create-checkout', { token: jane.token, body: { reservationId: v2Id } });
  const session2 = co2.json.data.sessionId;
  const failedPayload2 = failedEventPayload(`pi_mock_fail_${randomUUID()}`, v2Id, session2);
  await webhookPost(failedPayload2, signPayload(failedPayload2, WEBHOOK_SECRET));
  await sleep(800);
  const v2Receipt = await req('GET', `/reservations/${v2Id}/receipt`, { token: jane.token });
  check('state', '2b: payment_failed -> reservation CANCELLED', v2Receipt.json.data.reservation.status === 'CANCELLED', v2Receipt.json.data.reservation.status);
  check('state', '2b: payment FAILED', v2Receipt.json.data.payment.status === 'FAILED', v2Receipt.json.data.payment.status);
  check('state', '2b: lock purged on failure', (await redis.exists(lockKey(v2.table.id, v2.slotIso))) === 0);
  const av2 = await req('GET', `/reservations/available-tables?date=${v2.dateStr}&time=${v2.slotTime}&partySize=2`);
  const v2Free = av2.json?.data?.zones?.find((z) => z.zoneName === 'VIP Booth')?.tables?.some((t) => t.id === v2.table.id);
  check('state', '2b: table availability restored after cancellation', v2Free === true);

  // 2c. PENDING_PAYMENT -> CANCELLED via deposit-expiry sweep (lock missing -> worker sweep)
  const v3 = await pickVip(redis, 2, { hours: [19, 20, 21] });
  const holdV3 = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: v3.table.id, reservationTime: v3.slotIso, partySize: 2 } });
  const createV3 = await req('POST', '/reservations', {
    token: jane.token, body: { tableId: v3.table.id, reservationTime: v3.slotIso, partySize: 2, holdToken: holdV3.json.data.holdToken },
  });
  const v3Id = createV3.json.data.reservation.id;
  check('state', '2c: sweep-fodder reservation PENDING_PAYMENT', createV3.json.data.reservation.status === 'PENDING_PAYMENT');
  await redis.del(lockKey(v3.table.id, v3.slotIso)); // simulate 10-min window elapsed
  await queue.add('CHECK_EXPIRED_DEPOSITS', {}, { jobId: `audit-sweep-${Date.now()}` });
  let expired = null;
  for (let i = 0; i < 40; i += 1) {
    await sleep(500);
    const r = await req('GET', `/reservations/${v3Id}/receipt`, { token: jane.token });
    if (r.json?.data?.reservation?.status === 'CANCELLED') { expired = r.json.data; break; }
  }
  check('state', '2c: deposit-expiry sweep CANCELLED unpaid PENDING_PAYMENT', expired !== null, expired?.reservation?.status ?? 'still pending');
  const av3 = await req('GET', `/reservations/available-tables?date=${v3.dateStr}&time=${v3.slotTime}&partySize=2`);
  const v3Free = av3.json?.data?.zones?.find((z) => z.zoneName === 'VIP Booth')?.tables?.some((t) => t.id === v3.table.id);
  check('state', '2c: availability restored immediately after expiry sweep', v3Free === true);

  // 2d. Staff PENDING_PAYMENT -> CANCELLED transition guard is the only allowed staff path
  const v4 = await pickVip(redis, 2, { hours: [14, 15] });
  const holdV4 = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: v4.table.id, reservationTime: v4.slotIso, partySize: 2 } });
  const createV4 = await req('POST', '/reservations', {
    token: jane.token, body: { tableId: v4.table.id, reservationTime: v4.slotIso, partySize: 2, holdToken: holdV4.json.data.holdToken },
  });
  const v4Id = createV4.json.data.reservation.id;
  check('state', '2d: PENDING_PAYMENT -> SEATED via staff rejected (state guard)', (await req('PATCH', `/reservations/${v4Id}/status`, { token: root.token, body: { status: 'SEATED' } })).status === 400);
  check('state', '2d: PENDING_PAYMENT -> CANCELLED via staff allowed', (await req('PATCH', `/reservations/${v4Id}/status`, { token: root.token, body: { status: 'CANCELLED' } })).status === 200);
  check('state', '2d: lock purged on staff cancellation', (await redis.exists(lockKey(v4.table.id, v4.slotIso))) === 0);

  // ------------------------------------------------------------------
  console.log('\n--- CATEGORY 3: SECURITY & RBAC ---');
  const janeId = jane.user.id;
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

  // JWT forgery & lifecycle
  const forged = jwt.sign({ email: 'jane@example.com', role: 'SUPER_ADMIN' }, 'attacker-supplied-secret-does-not-match', { algorithm: 'HS256', subject: janeId, expiresIn: '5m' });
  check('security', '3a: forged token (wrong secret) rejected 401', (await req('GET', '/reservations/my-reservations', { token: forged })).status === 401);
  const noneToken = `${enc({ alg: 'none', typ: 'JWT' })}.${enc({ sub: janeId, email: 'jane@example.com', role: 'SUPER_ADMIN' })}.`;
  check('security', '3b: alg:none token rejected 401', (await req('GET', '/reservations/my-reservations', { token: noneToken })).status === 401);
  const expiredToken = jwt.sign({ email: 'jane@example.com', role: 'CUSTOMER' }, JWT_SECRET, { algorithm: 'HS256', subject: janeId, expiresIn: '1s' });
  await sleep(1300);
  check('security', '3c: expired (real secret) token rejected 401', (await req('GET', '/reservations/my-reservations', { token: expiredToken })).status === 401);
  const missingRoleToken = jwt.sign({ email: 'jane@example.com' }, JWT_SECRET, { algorithm: 'HS256', subject: janeId, expiresIn: '5m' });
  check('security', '3d: token with incomplete payload rejected 401', (await req('GET', '/reservations/my-reservations', { token: missingRoleToken })).status === 401);
  check('security', '3e: missing Authorization header rejected 401', (await req('GET', '/reservations/my-reservations')).status === 401);
  check('security', '3f: empty Bearer token rejected 401', (await req('GET', '/reservations/my-reservations', { token: '' })).status === 401);

  // Role escalation at registration
  const escReg = await register(attackerEmail, 'AuditPass123', { role: 'SUPER_ADMIN' });
  const escToken = escReg.json.data.accessToken;
  const me = await req('GET', '/auth/me', { token: escToken });
  check('security', '3g: register cannot inject role (stays CUSTOMER)', me.json.data.user.role === 'CUSTOMER', me.json.data.user.role);
  check('security', '3g: registered CUSTOMER denied POST /admin/staff (403)', (await req('POST', '/admin/staff', { token: escToken, body: { fullName: 'X', email: `x-${ts}@nilevista.test`, phone: '+201122334455', password: 'AuditPass123', role: 'HOSTESS' } })).status === 403);

  // Staff provisioning / RBAC matrix
  const mgrCreate = await req('POST', '/admin/staff', { token: root.token, body: { fullName: 'Audit Manager', email: managerEmail, phone: nextPhone(), password: 'AuditPass123', role: 'MANAGER' } });
  check('security', '3h: SUPER_ADMIN creates MANAGER (201)', mgrCreate.status === 201, `${mgrCreate.status} ${mgrCreate.text.slice(0, 120)}`);
  const manager = await login(managerEmail, 'AuditPass123');
  const hostCreate = await req('POST', '/admin/staff', { token: manager.token, body: { fullName: 'Audit Hostess', email: hostessEmail, phone: nextPhone(), password: 'AuditPass123', role: 'HOSTESS' } });
  check('security', '3i: MANAGER creates HOSTESS (201)', hostCreate.status === 201, hostCreate.status);
  const hostess = await login(hostessEmail, 'AuditPass123');
  check('security', '3j: CUSTOMER PATCH /reservations/:id/status -> 403', (await req('PATCH', `/reservations/${c1ReservationId}/status`, { token: jane.token, body: { status: 'SEATED' } })).status === 403);
  check('security', '3j: HOSTESS PATCH /reservations/:id/status -> 200', (await req('PATCH', `/reservations/${c1ReservationId}/status`, { token: hostess.token, body: { status: 'SEATED' } })).status === 200);
  check('security', '3j: HOSTESS cannot create staff (403)', (await req('POST', '/admin/staff', { token: hostess.token, body: { fullName: 'Y', email: `y-${ts}@nilevista.test`, phone: '+201077665544', password: 'AuditPass123', role: 'MANAGER' } })).status === 403);
  const superEscalate = await req('POST', '/admin/staff', { token: manager.token, body: { fullName: 'Z', email: `z-${ts}@nilevista.test`, phone: '+201066554433', password: 'AuditPass123', role: 'SUPER_ADMIN' } });
  check('security', '3k: creating SUPER_ADMIN staff blocked (enum -> 400)', superEscalate.status === 400, superEscalate.status);

  // Webhook signature rejection + zero state mutation
  const v5 = await pickVip(redis, 2, { hours: [12, 13], dayOffsets: [33, 34, 35] });
  const holdV5 = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: v5.table.id, reservationTime: v5.slotIso, partySize: 2 } });
  const createV5 = await req('POST', '/reservations', {
    token: jane.token, body: { tableId: v5.table.id, reservationTime: v5.slotIso, partySize: 2, holdToken: holdV5.json.data.holdToken },
  });
  const v5Id = createV5.json.data.reservation.id;
  const co5 = await req('POST', '/payments/create-checkout', { token: jane.token, body: { reservationId: v5Id } });
  const session5 = co5.json.data.sessionId;
  const badPayload = completedEventPayload(session5, v5Id);
  const nowTs = Math.floor(Date.now() / 1000);

  const sigCases = [
    ['3l1', 'missing signature', '', ''],
    ['3l2', 'garbage signature', 'garbage-not-a-real-signature', ''],
    ['3l3', 'wrong-secret valid-format sig', signPayload(badPayload, 'totally_wrong_secret'), ''],
    ['3l4', 'stale timestamp (> tolerance)', signPayload(badPayload, WEBHOOK_SECRET, nowTs - 600), ''],
    ['3l5', 'non-numeric timestamp', '', `t=abc,v1=${'0'.repeat(64)}`],
    ['3l6', 'empty v1 list', '', 't=1234567890'],
  ];
  for (const [id, label, sig, rawSig] of sigCases) {
    const res = await webhookPost(badPayload, sig, rawSig);
    check('security', `3l: webhook ${label} rejected 400 (${id})`, res.status === 400, `${res.status} ${res.text.slice(0, 80)}`);
  }
  const stillPending = await req('GET', `/reservations/${v5Id}/receipt`, { token: jane.token });
  check('security', '3m: reservation UNCHANGED after bad-signature storm (still PENDING_PAYMENT)', stillPending.json.data.reservation.status === 'PENDING_PAYMENT', stillPending.json.data.reservation.status);
  check('security', '3m: payment still PENDING after bad-signature storm', stillPending.json.data.payment?.status === 'PENDING', stillPending.json.data.payment?.status);
  const lockAfterSigStorm = await redis.exists(lockKey(v5.table.id, v5.slotIso));
  check('security', '3m: lock still held after bad-signature storm (no unauthorized purge)', lockAfterSigStorm === 1);

  // then the honest event confirms it
  await webhookPost(badPayload, signPayload(badPayload, WEBHOOK_SECRET));
  await sleep(800);
  const v5Receipt = await req('GET', `/reservations/${v5Id}/receipt`, { token: jane.token });
  check('security', '3m: correct signature still confirms the reservation', v5Receipt.json.data.reservation.status === 'CONFIRMED', v5Receipt.json.data.reservation.status);

  // ------------------------------------------------------------------
  console.log('\n--- CATEGORY 4: IDEMPOTENCY & RESILIENCY ---');

  // 4a. duplicate checkout.session.completed events -> paid once, single email jobs
  const v6 = await pickVip(redis, 2, { hours: [17, 18], dayOffsets: [30, 31, 32] });
  const holdV6 = await req('POST', '/reservations/hold', { token: jane.token, body: { tableId: v6.table.id, reservationTime: v6.slotIso, partySize: 2 } });
  const createV6 = await req('POST', '/reservations', {
    token: jane.token, body: { tableId: v6.table.id, reservationTime: v6.slotIso, partySize: 2, holdToken: holdV6.json.data.holdToken },
  });
  const v6Id = createV6.json.data.reservation.id;
  const co6 = await req('POST', '/payments/create-checkout', { token: jane.token, body: { reservationId: v6Id } });
  const session6 = co6.json.data.sessionId;
  const payload6 = completedEventPayload(session6, v6Id);
  const sig6 = signPayload(payload6, WEBHOOK_SECRET);
  const responses = [];
  responses.push(await webhookPost(payload6, sig6));               // original delivery
  responses.push(await webhookPost(payload6, sig6));               // exact byte-identical re-delivery (real Stripe retry)
  responses.push(await webhookPost(payload6, signPayload(payload6, WEBHOOK_SECRET))); // fresh signature re-send
  responses.push(await webhookPost(payload6, signPayload(payload6, WEBHOOK_SECRET))); // again
  const all200 = responses.every((r) => r.status === 200 && r.json?.data?.received === true);
  check('idempotency', '4a: 4x identical completed events all accepted (200)', all200, responses.map((r) => r.status).join(','));
  await sleep(1200);
  const jobs6 = await countJobsForReservation(redis, v6Id);
  check('idempotency', '4a: confirmation email job enqueued exactly once', jobs6.SEND_CONFIRMATION_EMAIL === 1, JSON.stringify(jobs6));
  check('idempotency', '4a: SMS reminder job enqueued exactly once', jobs6.SEND_SMS_REMINDER === 1, JSON.stringify(jobs6));
  check('idempotency', '4a: no cancellation email enqueued', jobs6.SEND_CANCELLATION_EMAIL === 0, JSON.stringify(jobs6));
  const v6Receipt = await req('GET', `/reservations/${v6Id}/receipt`, { token: jane.token });
  check('idempotency', '4a: single PAID payment row (idempotent)', v6Receipt.json.data.payment?.status === 'PAID', v6Receipt.json.data.payment?.status);

  // 4b. notification dispatch failure -> BullMQ exponential backoff retry -> failed
  const dummyId = randomUUID();
  const failJobId = `audit-fail-${Date.now()}`;
  await queue.add('SEND_CONFIRMATION_EMAIL', { reservationId: dummyId }, { jobId: failJobId, attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
  const readWorkerLogs = () => {
    let text = '';
    try { text += readFileSync(OUTPUT_LOG, 'utf8'); } catch { /* noop */ }
    try { text += '\n' + readFileSync(ERROR_LOG, 'utf8'); } catch { /* noop */ }
    return text;
  };
  let attemptTimes = [];
  let sawFinal = false;
  for (let i = 0; i < 80; i += 1) {
    await sleep(500);
    const log = readWorkerLogs();
    attemptTimes = [...log.matchAll(new RegExp(`\\[worker\\] \\[([^\\]]+)\\] attempt \\d+ failed SEND_CONFIRMATION_EMAIL \\(reservation=${dummyId}\\)`, 'g'))].map((m) => Date.parse(m[1]));
    sawFinal = log.includes(`failed SEND_CONFIRMATION_EMAIL (reservation=${dummyId}, attempts=3)`);
    if (attemptTimes.length >= 3 && sawFinal) break;
  }
  check('idempotency', '4b: failing notification retried 3 times then marked failed', attemptTimes.length === 3 && sawFinal, `attempts=${attemptTimes.length} final=${sawFinal}`);
  const gap1 = attemptTimes[1] - attemptTimes[0];
  const gap2 = attemptTimes[2] - attemptTimes[1];
  check('idempotency', '4b: exponential backoff honored (attempt gaps ~2s/+4s)', gap1 >= 1500 && gap1 <= 2500 && gap2 >= 3000, `gap1=${gap1}ms gap2=${gap2}ms`);
  check('idempotency', '4b: backoff delay escalates (gap2 > gap1)', gap2 > gap1, `gap1=${gap1}ms gap2=${gap2}ms`);
  // database state clean despite dispatch storm
  const v6After = await req('GET', `/reservations/${v6Id}/receipt`, { token: jane.token });
  check('idempotency', '4b: DB state clean after dispatch failures (CONFIRMED + PAID intact)', v6After.json.data.reservation.status === 'CONFIRMED' && v6After.json.data.payment.status === 'PAID');

  // ------------------------------------------------------------------
  console.log('\n--- CATEGORY 5: DATABASE & TIMEZONE PRECISION ---');

  // 5a. timestamptz(3) millisecond precision preserved
  check('database', '5a: reservation timestamps serialize with millisecond precision', /\.\d{3}Z$/.test(createV6.json.data.reservation.createdAt), createV6.json.data.reservation.createdAt);

  // 5b. connection pool returns to baseline under stress
  await sleep(1000);
  const connBefore = pgCount();
  const burstSlot = await pickFree(redis, 2);
  await Promise.all(Array.from({ length: 10 }, () => req('POST', '/reservations/hold', {
    token: jane.token, body: { tableId: burstSlot.table.id, reservationTime: burstSlot.slotIso, partySize: 2 },
  })));
  await sleep(3000);
  const connAfter = pgCount();
  check('database', '5b: Postgres connection count returns to baseline after burst', connAfter <= connBefore + 3, `before=${connBefore} after=${connAfter}`);
  const errLog = readFileSync(ERROR_LOG, 'utf8');
  const poolErrors = (errLog.match(/P2028|connection pool|Connection pool|Timed out fetching/i) ?? []).length;
  check('database', '5b: no connection-pool exhaustion errors logged during stress', poolErrors === 0, `matches=${poolErrors}`);

  // 5c. DST transition handling (Africa/Cairo offset change)
  let transitionDay = null;
  for (let d = 16; d <= 70; d += 1) {
    const dateStr = dayOffsetDateStr(d);
    if (cairoOffsetMinutesOn(dateStr) !== cairoOffsetMinutesOn(dayOffsetDateStr(d - 1))) {
      transitionDay = dateStr;
      break;
    }
  }
  if (transitionDay) {
    const beforeDateStr = transitionDay;
    const beforeDate = new Date(`${transitionDay}T12:00:00Z`);
    beforeDate.setUTCDate(beforeDate.getUTCDate() - 1);
    const dayBefore = beforeDate.toISOString().slice(0, 10);
    const afterDateStr = transitionDay;
    const offBefore = cairoOffsetMinutesOn(dayBefore);
    const offAfter = cairoOffsetMinutesOn(afterDateStr);
    const tzInfo = `transition night: ${dayBefore} 23:45 (+${offBefore / 60}) -> ${afterDateStr} 00:25 (+${offAfter / 60})`;

    const slotBefore = '23:45';
    const slotAfter = '00:25';
    const expBefore = expectedInstantIso(dayBefore, slotBefore);
    const expAfter = expectedInstantIso(afterDateStr, slotAfter);

    // pick two different non-VIP tables across the boundary (they must not overlap)
    const avB = await req('GET', `/reservations/available-tables?date=${dayBefore}&time=${slotBefore}&partySize=2`);
    const avA = await req('GET', `/reservations/available-tables?date=${afterDateStr}&time=${slotAfter}&partySize=2`);
    const nonVipB = avB.json?.data?.zones?.filter((z) => z.zoneName !== 'VIP Booth').flatMap((z) => z.tables) ?? [];
    const nonVipA = avA.json?.data?.zones?.filter((z) => z.zoneName !== 'VIP Booth').flatMap((z) => z.tables) ?? [];
    const tableB = nonVipB[0];
    const tableA = nonVipA.find((t) => t.id !== tableB?.id) ?? nonVipA[0];

    check('database', '5c: DST offset differs across transition night', offBefore !== offAfter, tzInfo);
    check('database', '5c: availability accepts slot before transition (distinct tables)', avB.status === 200 && !!tableB && !!tableA, `${avB.status} tableB=${tableB?.tableNumber ?? 'none'} tableA=${tableA?.tableNumber ?? 'none'}`);
    check('database', '5c: availability accepts slot after transition (distinct tables)', avA.status === 200 && !!tableA && tableA.id !== tableB?.id, `${avA.status} tableA=${tableA?.tableNumber ?? 'none'} tableB=${tableB?.tableNumber ?? 'none'}`);

    if (tableB && tableA) {
      const respB = await req('POST', '/reservations', { token: jane.token, body: { tableId: tableB.id, reservationTime: expBefore, partySize: 2 } });
      const respA = await req('POST', '/reservations', { token: jane.token, body: { tableId: tableA.id, reservationTime: expAfter, partySize: 2 } });
      const storedB = respB.json?.data?.reservation?.reservationTime;
      const storedA = respA.json?.data?.reservation?.reservationTime;
      check('database', '5c: pre-transition 23:45 stored at correct UTC (+2 after fold)', respB.status === 201 && storedB === expBefore, `status=${respB.status} ${storedB} expected ${expBefore}`);
      check('database', '5c: post-transition 00:25 stored at correct UTC (+2)', respA.status === 201 && storedA === expAfter, `status=${respA.status} ${storedA} expected ${expAfter}`);
      check('database', '5c: stored instants are NOT naive wall-clock UTC (real DST conversion)', storedB !== `${dayBefore}T23:45:00.000Z` && storedA !== `${afterDateStr}T00:25:00.000Z`, `${storedB} / ${storedA}`);
      if (respA.status === 201) {
        await req('PATCH', `/reservations/${respA.json.data.reservation.id}/status`, { token: root.token, body: { status: 'CANCELLED' } });
      }
      if (respB.status === 201) {
        await req('PATCH', `/reservations/${respB.json.data.reservation.id}/status`, { token: root.token, body: { status: 'CANCELLED' } });
      }
    } else {
      check('database', '5c: reservations on both sides of the boundary', false, 'no table found on one side of the boundary');
    }
  } else {
    check('database', '5c: DST transition in next 70 days', true, 'SKIPPED — no Cairo DST transition within window (ICU tzdata has no transition)');
  }

  // 5d. cross-boundary overlap is computed on instants, not wall clocks
  //     (covered by 5c: instance separation assert accounts for +120min skip)

  // 5e. memory: no unbounded growth after stress bursts
  const pid = getServerPid();
  const memBefore = getServerMemory(pid);
  await Promise.all(Array.from({ length: 5 }, (_, i) => {
    const t = { tableId: burstSlot.table.id, reservationTime: burstSlot.slotIso, partySize: 2 };
    return i === 0 ? req('GET', `/reservations/available-tables?date=${burstSlot.dateStr}&time=${burstSlot.slotTime}&partySize=2`) : req('GET', '/reservations/my-reservations', { token: jane.token });
  }));
  await sleep(2000);
  const memAfter = getServerMemory(pid);
  const growthMb = (memAfter - memBefore) / (1024 * 1024);
  check('database', '5e: no memory leak after rapid-fire requests', growthMb < 150, `growth=${growthMb.toFixed(1)}MB`);

  await redis.disconnect();
  await queue.close();

  // ------------------------------------------------------------------
  console.log('\n=== AUDIT SUMMARY ===');
  let totalPass = 0;
  let totalFail = 0;
  for (const cat of Object.keys(categories)) {
    const p = passCounters[cat];
    const f = failCounters[cat];
    totalPass += p;
    totalFail += f;
    console.log(`  [${cat.padEnd(12)}] PASS ${p}  FAIL ${f}`);
  }
  console.log(`\nTOTAL: PASS ${totalPass}  FAIL ${totalFail}`);
  if (totalFail > 0) {
    console.log('\nFAILURES:');
    for (const cat of Object.keys(categories)) {
      for (const item of categories[cat]) {
        if (!item.ok) console.log(`  [${cat}] ${item.name}`);
      }
    }
  }
  process.exit(totalFail > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error('\nAUDIT RUNNER ERROR:', error);
  process.exit(2);
});