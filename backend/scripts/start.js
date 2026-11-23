// Container entrypoint: wait for DB -> (optional) seed -> start API.
// Written in Node instead of a shell script so that node is PID 1 and receives
// SIGTERM directly (fast, graceful `docker compose down`), and so Windows CRLF
// line endings cannot break it.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { waitForDatabase } from './wait-for-db.js';

const seedPath = fileURLToPath(new URL('../src/config/seed.js', import.meta.url));

try {
  await waitForDatabase();

  if (process.env.SEED_ON_START !== 'false') {
    console.log('[start] seeding database (set SEED_ON_START=false to skip)...');
    const result = spawnSync(process.execPath, [seedPath], { stdio: 'inherit' });
    if (result.status !== 0) throw new Error('Seed failed, refusing to start the API');
  } else {
    console.log('[start] SEED_ON_START=false, skipping seed');
  }
} catch (error) {
  console.error(`[start] ${error.message}`);
  process.exit(1);
}

await import('../server.js');
