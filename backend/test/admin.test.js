import { after, before, test, mock } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import pg from 'pg';

const pendingId = '00000000-0000-4000-8000-000000000001';
const cancelledId = '00000000-0000-4000-8000-000000000002';
const missingId = '00000000-0000-4000-8000-000000000003';
const pool = new pg.Pool();
let client;
let server;
let baseUrl;
let adminToken;
let patientToken;
let doctorToken;

before(async () => {
  client = await pool.connect();
  await client.query(`
    CREATE TEMP TABLE users (id int, role text, is_active boolean);
    CREATE TEMP TABLE appointments (id uuid PRIMARY KEY, status text, scheduled_at timestamp);
    INSERT INTO users VALUES (1, 'admin', true), (2, 'doctor', true), (3, 'patient', true), (4, 'patient', false);
    INSERT INTO appointments VALUES
      ('${pendingId}', 'pending', NOW() + INTERVAL '1 day'),
      ('${cancelledId}', 'cancelled', NOW() + INTERVAL '1 day'),
      ('00000000-0000-4000-8000-000000000004', 'confirmed', NOW() - INTERVAL '1 day'),
      ('00000000-0000-4000-8000-000000000005', 'confirmed', NOW() + INTERVAL '1 day');
  `);
  mock.module(new URL('../src/config/db.js', import.meta.url), {
    namedExports: { query: (...args) => client.query(...args) },
  });
  process.env.JWT_SECRET = 'admin-route-integration-test-secret';
  const { default: adminRoutes } = await import('../src/routes/adminRoutes.js');
  const app = express();
  app.use(express.json());
  app.use('/api/admin', adminRoutes);
  app.use((error, req, res, next) => res.status(500).json({ error: error.message }));
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/admin`;
  adminToken = jwt.sign({ userId: 'admin', role: 'admin' }, process.env.JWT_SECRET);
  patientToken = jwt.sign({ userId: 'patient', role: 'patient' }, process.env.JWT_SECRET);
  doctorToken = jwt.sign({ userId: 'doctor', role: 'doctor' }, process.env.JWT_SECRET);
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (client) client.release();
  await pool.end();
});

test('admin routes require a valid admin token', async () => {
  assert.equal((await fetch(`${baseUrl}/stats`)).status, 401);
  for (const token of [patientToken, doctorToken]) {
    for (const path of ['/stats', `/appointments/${pendingId}/confirm`]) {
      const response = await fetch(baseUrl + path, { method: path === '/stats' ? 'GET' : 'PATCH', headers: { Authorization: `Bearer ${token}` } });
      assert.equal(response.status, 403);
    }
  }
});

test('stats include all accounts and only future pending or confirmed appointments', async () => {
  const response = await fetch(`${baseUrl}/stats`, { headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    total_users: 4, total_doctors: 1, total_patients: 2,
    total_appointments: 4, upcoming_appointments: 2, cancelled_appointments: 1,
  });
});

test('confirmation validates IDs and changes only pending appointments', async () => {
  const confirm = (id) => fetch(`${baseUrl}/appointments/${id}/confirm`, { method: 'PATCH', headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal((await confirm('not-a-uuid')).status, 400);
  assert.equal((await confirm(missingId)).status, 404);
  assert.equal((await confirm(cancelledId)).status, 409);
  const response = await confirm(pendingId);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { id: pendingId, status: 'confirmed' });
  assert.equal((await confirm(pendingId)).status, 409);
  const result = await client.query('SELECT status FROM appointments WHERE id = $1', [cancelledId]);
  assert.equal(result.rows[0].status, 'cancelled');
});

test('stats return zero counts for an empty platform', async () => {
  await client.query('DELETE FROM appointments; DELETE FROM users');
  const response = await fetch(`${baseUrl}/stats`, { headers: { Authorization: `Bearer ${adminToken}` } });
  assert.deepEqual(await response.json(), {
    total_users: 0, total_doctors: 0, total_patients: 0,
    total_appointments: 0, upcoming_appointments: 0, cancelled_appointments: 0,
  });
});
