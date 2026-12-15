import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzleLite } from 'drizzle-orm/pglite';
import fs from 'node:fs';
import { Pool } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import * as schema from './schema';

/**
 * One database API for two engines:
 * - DATABASE_URL set   -> real PostgreSQL through node-postgres (production, CI e2e, docker-compose)
 * - DATABASE_URL unset -> PGlite, PostgreSQL compiled to WASM, stored in .data/pglite (zero-setup local runs, unit tests)
 * Both speak the same SQL, so drizzle/*.sql migrations and every query run unchanged on either.
 */
export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOrTx = Db | Tx;

export interface DbHandle {
  kind: 'pg' | 'pglite';
  db: Db;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

export function createHandle(opts: { url?: string; dataDir?: string }): DbHandle {
  if (opts.url) {
    const pool = new Pool({ connectionString: opts.url, max: Number(process.env.DB_POOL_MAX ?? 10) });
    return {
      kind: 'pg',
      db: drizzlePg(pool, { schema }),
      exec: async (sql) => { await pool.query(sql); },
      close: () => pool.end(),
    };
  }
  if (opts.dataDir) fs.mkdirSync(opts.dataDir, { recursive: true });
  const client = new PGlite({ dataDir: opts.dataDir, extensions: { citext, pg_trgm, pgcrypto } });
  return {
    kind: 'pglite',
    db: drizzleLite(client, { schema }) as unknown as Db,
    exec: async (sql) => { await client.exec(sql); },
    close: () => client.close(),
  };
}

const g = globalThis as unknown as { __tdsDb?: DbHandle };

export function setHandle(h: DbHandle | undefined) { g.__tdsDb = h; }

export function handle(): DbHandle {
  if (!g.__tdsDb) {
    g.__tdsDb = createHandle({ url: process.env.DATABASE_URL, dataDir: process.env.PGLITE_DIR ?? '.data/pglite' });
  }
  return g.__tdsDb;
}

export function getDb(): Db { return handle().db; }
export { schema };
