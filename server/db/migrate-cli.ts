import { handle } from './index';
import { migrate } from './migrate';
const h = handle();
const applied = await migrate(h);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
await h.close();
