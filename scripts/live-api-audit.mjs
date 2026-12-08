import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const target = process.env.AUDIT_BASE_URL;
if (!target) throw new Error('Set AUDIT_BASE_URL to the authorized HTTPS API origin.');
const base = new URL(target);
if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('AUDIT_BASE_URL must be an HTTPS origin without credentials or a path.');
}

const checks = [];
const add = (name, status, detail) => checks.push({ name, status, detail });
const request = (route, options = {}) => fetch(new URL(route, base), {
  ...options,
  redirect: 'manual',
  signal: AbortSignal.timeout(30000),
});
const tokenHeaders = (token) => ({ Authorization: `Bearer ${token}` });

try {
  const health = await request('/api/health');
  add('API health', health.status === 200 ? 'PASS' : 'FAIL', `HTTP ${health.status}`);
  const headers = [
    ['X-Content-Type-Options', (value) => value?.toLowerCase() === 'nosniff'],
    ['Strict-Transport-Security', (value) => /max-age\s*=\s*[1-9]\d*/i.test(value || '')],
    ['X-Frame-Options', (value) => /^(DENY|SAMEORIGIN)$/i.test(value || '')],
    ['Content-Security-Policy', (value) => Boolean(value)],
  ];
  for (const [name, verify] of headers) {
    const value = health.headers.get(name);
    add(name, verify(value) ? 'PASS' : 'FAIL', value || 'Missing');
  }
  for (const [name, token] of [['Missing JWT', ''], ['Invalid JWT', 'not.a.valid-token']]) {
    const response = await request('/api/appointments', { headers: token ? tokenHeaders(token) : {} });
    add(name, response.status === 401 ? 'PASS' : 'FAIL', `HTTP ${response.status}`);
  }
  if (process.env.AUDIT_EXPIRED_JWT) {
    const response = await request('/api/appointments', { headers: tokenHeaders(process.env.AUDIT_EXPIRED_JWT) });
    const body = await response.json();
    add('Expired JWT', response.status === 401 && body.error === 'Authentication token expired' ? 'PASS' : 'FAIL', `HTTP ${response.status}; ${body.error || 'unexpected response'}`);
  } else {
    add('Expired JWT', 'SKIP', 'A genuinely expired, correctly signed token is required.');
  }

  let otpStatuses = [];
  for (let i = 0; i < 6; i++) {
    const response = await request('/api/auth/verify-mfa', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeId: 'audit-invalid-challenge-000000000000000000000', otp: '000000' }),
    });
    otpStatuses.push(response.status);
    if (response.status === 429) break;
  }
  add('OTP rate limit', otpStatuses.includes(429) ? 'PASS' : 'FAIL', `Statuses: ${otpStatuses.join(', ')}`);

  const { AUDIT_PATIENT_JWT: token, AUDIT_OWN_PATIENT_ID: own, AUDIT_OTHER_PATIENT_ID: other } = process.env;
  if (token && own && other) {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuid.test(own) || !uuid.test(other) || own.toLowerCase() === other.toLowerCase()) throw new Error('Patient fixture IDs must be distinct UUIDs.');
    const ownResponse = await request(`/api/patients/${own}`, { headers: tokenHeaders(token) });
    if (ownResponse.status !== 200) {
      add('Patient IDOR', 'FAIL', `Own fixture returned HTTP ${ownResponse.status}; cross-account check not run.`);
    } else {
      const otherResponse = await request(`/api/patients/${other}`, { headers: tokenHeaders(token) });
      add('Patient IDOR', otherResponse.status === 403 ? 'PASS' : 'FAIL', `Own fixture HTTP 200; other fixture HTTP ${otherResponse.status}`);
    }
  } else {
    add('Patient IDOR', 'SKIP', 'Requires a test patient JWT and two distinct, authorized fixture patient IDs.');
  }
  add('Appointment IDOR', 'SKIP', 'Requires a dedicated appointment fixture and an authorized test account; no live data was modified.');
} catch (error) {
  add('Audit execution', 'FAIL', error.message);
}

const report = { target: base.origin, timestamp: new Date().toISOString(), checks };
const reports = path.resolve('reports');
await mkdir(reports, { recursive: true });
const filename = `live-api-audit-${report.timestamp.replace(/[:.]/g, '-')}.json`;
await writeFile(path.join(reports, filename), `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
for (const check of checks) console.log(`${check.status}: ${check.name} — ${check.detail}`);
console.log(`Report: ${path.join(reports, filename)}`);
if (checks.some((check) => check.status === 'FAIL')) process.exitCode = 1;
