// One command: migrate + seed the database (PGlite in .data/ unless DATABASE_URL is set), then start Next.js.
import { spawnSync, spawn } from 'node:child_process';
const run = (args) => { const r = spawnSync('npx', args, { stdio: 'inherit', env: process.env }); if (r.status) process.exit(r.status); };
run(['tsx', 'server/db/seed-cli.ts']);
const p = spawn('npx', ['next', 'dev', ...process.argv.slice(2)], { stdio: 'inherit', env: process.env });
p.on('exit', (c) => process.exit(c ?? 0));
