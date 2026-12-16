# The Delegate Suite (TDS)

Find Model UN conferences in Pakistan, register and pay once, and carry the pass to the desk.
Hosts run their conference, ambassadors bring conferences on board, and the TDS team reviews everything.

This repository holds three things that share one backend:

| Part | Where | What it is |
| --- | --- | --- |
| Website | `app/`, `components/`, `lib/` | Next.js 16 (App Router), server-rendered, server actions for forms |
| Backend | `server/` | Services, database schema (Drizzle), payments sandbox, sessions |
| Phone apps | `mobile/` | Expo (React Native) app for iOS and Android, talking to `/api/v1` |

## Run it locally

```bash
npm install
npm run dev          # migrates, seeds demo data, starts http://localhost:3000
```

With no `DATABASE_URL` the site uses an embedded Postgres (PGlite) stored in `.data/`, so nothing else is needed.
Demo accounts all use the password `Demo1234!`:

- `delegate@demo.tds` – a delegate with passes and payments
- `host@demo.tds`, `host2@demo.tds` – conference hosts
- `ambassador@demo.tds` – an ambassador
- `admin@demo.tds` (everything), `finance@demo.tds`, `desk@demo.tds`, `support@demo.tds` – TDS team members with limited sections

Payments go through a built-in sandbox gateway at `/sandbox-gateway/…`; no real money moves.

## Checks

```bash
npm run typecheck
npm run lint
npm test             # vitest: money, permissions, registration, sessions and the app API
npm run build
```

GitHub Actions runs all of these on every pull request (`.github/workflows/ci.yml`), plus a type check and web export of the phone app.

## Deploy (Vercel + Neon)

1. Create a Postgres database (Neon works well) and copy its connection string.
2. Import the repository into Vercel and set these environment variables:

| Variable | Needed | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string |
| `APP_URL` | yes | Public address, e.g. `https://tds.example.com` (used in links and payment returns) |
| `AUTH_SECRET` | yes | Long random string for signing verification codes |
| `SANDBOX_GATEWAY_SECRET` | yes | Long random string that signs sandbox payment callbacks |
| `CRON_SECRET` | yes | Vercel sends it to `/api/cron/reconcile` |
| `SHOW_DEMO_LOGINS` | no | `1` shows one-tap demo sign-ins on the login page |
| `DB_POOL_MAX` | no | Postgres pool size (default suits serverless) |

3. Run `npm run db:migrate` (and `npm run db:seed` for demo data) against the new database once.

`vercel.json` runs the payment reconcile job once a day, which is what the Hobby plan allows. On Pro, change the schedule to `*/10 * * * *`.

`PAYMENT_GATEWAY`, `EMAIL_DRIVER` and `SMS_DRIVER` only accept `sandbox`/`dev` today. Real drivers need a merchant account and SMS/email providers.

## The phone apps

See [`mobile/README.md`](mobile/README.md). In short: `cd mobile && npm install && npx expo start`, with `EXPO_PUBLIC_API_URL` pointing at the website.

## Design

- Colours: paper `#F4F6F2`, ink `#12231F`, jade `#0D7A5B`, with marigold, kite and sky accents per conference.
- Type: Instrument Sans for text, Big Shoulders Display for the conference "placard" codes (the plate a delegate raises in committee), which is the one decorative element used across web and apps.
- No gradients and no emoji; icons are Lucide on the web, SF Symbols on iOS and Material icons on Android.

`BACKEND_NOTES.md` and `backend/ARCHITECTURE.md` describe the server rules; `prototype/` is the original click-through prototype kept for reference.
