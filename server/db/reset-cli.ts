import fs from 'node:fs';
import { handle } from './index';
import { migrate } from './migrate';
import { seed } from './seed';
if (process.env.DATABASE_URL) {
  if (process.env.ALLOW_DB_RESET !== '1') { console.error('Refusing to reset a DATABASE_URL database without ALLOW_DB_RESET=1.'); process.exit(1); }
  const h = handle();
  await h.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await h.close();
} else {
  fs.rmSync(process.env.PGLITE_DIR ?? '.data/pglite', { recursive: true, force: true });
}
(globalThis as { __tdsDb?: unknown }).__tdsDb = undefined;
const h = handle();
await migrate(h);
const r = await seed();
console.log(`Reset done. Seeded ${r.registrations ?? 0} demo registrations.`);
await h.close();
