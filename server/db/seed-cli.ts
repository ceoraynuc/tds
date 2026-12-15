import { handle } from './index';
import { migrate } from './migrate';
import { seed } from './seed';
const h = handle();
await migrate(h);
const r = await seed();
console.log(r.skipped ? 'Database already has data; seed skipped.' : `Seeded demo data (${r.registrations} paid demo registrations).`);
await h.close();
