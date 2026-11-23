import { Router } from 'express';
import { pool } from '../config/db.js';

const router = Router();

const startedAt = Date.now();
const DB_TIMEOUT_MS = Number(process.env.HEALTH_DB_TIMEOUT_MS) || 3000;

// Runs SELECT 1 with a hard timeout so a hung database can never hang the probe.
async function checkDatabase() {
  const began = process.hrtime.bigint();
  let timer;
  try {
    await Promise.race([
      pool.query('SELECT 1'),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), DB_TIMEOUT_MS);
      }),
    ]);
    return { status: 'up', latencyMs: Number(process.hrtime.bigint() - began) / 1e6 };
  } catch (error) {
    // Do not leak driver errors to the public endpoint; log them server-side only.
    console.error('[health] database check failed:', error.code || error.message);
    return { status: 'down' };
  } finally {
    clearTimeout(timer);
  }
}

const base = () => ({
  uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
  timestamp: new Date().toISOString(),
});

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Liveness: the process is up and the event loop answers. Never touches the DB,
// so a database outage does not cause the backend to be restarted needlessly.
router.get('/live', (req, res) => {
  res.json({ status: 'ok', ...base() });
});

// Readiness: the backend can actually serve traffic (database reachable).
// Used by Docker/Compose healthchecks and by `depends_on: service_healthy`.
router.get(['/', '/ready'], async (req, res) => {
  const db = await checkDatabase();
  const healthy = db.status === 'up';
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'unavailable',
    checks: { database: db },
    ...base(),
  });
});

export default router;
