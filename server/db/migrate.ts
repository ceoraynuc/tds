import fs from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import type { DbHandle } from './index';

/** Applies drizzle/*.sql in name order, once each, recording them in _migrations. */
export async function migrate(h: DbHandle, dir = path.join(process.cwd(), 'drizzle')) {
  await h.exec('CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const res = (await h.db.execute(sql`SELECT name FROM _migrations`)) as unknown as { rows: { name: string }[] };
  const done = new Set(res.rows.map((r) => r.name));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const body = fs.readFileSync(path.join(dir, f), 'utf8');
    await h.exec(`BEGIN;\n${body}\nINSERT INTO _migrations(name) VALUES ('${f.replace(/'/g, "''")}');\nCOMMIT;`);
    applied.push(f);
  }
  return applied;
}
