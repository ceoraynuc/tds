# The Delegate Suite: backend plan

## 1. Recommended stack

| Layer | Pick | Why |
|---|---|---|
| App framework | **Next.js (App Router) with TypeScript** | One codebase for the public site, the four dashboards and the API. Server rendering gives fast, searchable MUN pages. The prototype's routes map almost one to one. |
| Database | **PostgreSQL** | The data is relational and money-related: registrations, seats, payments, payouts. You need transactions and constraints (one delegate per portfolio, one live MUN per host). `schema.sql` is ready. |
| ORM | **Drizzle** (or Prisma) | Type-safe queries and migrations from the schema. |
| Auth | **Auth.js** (or Supabase Auth if you host on Supabase) | Email + password, phone OTP, sessions, role checks in middleware. |
| Payments | **Bank Alfalah gateway (as designed in the prototype)** with a second gateway such as PayFast, Safepay, JazzCash or Easypaisa as backup | Pakistani cards and wallets. Verify callback signatures on the server, use idempotency keys. |
| File storage | **Cloudflare R2** (or S3) | Covers, logos, CNIC photos. CNIC photos private, served by short-lived signed links. |
| Email | **Resend** or Postmark | Receipts, invites, reminders. |
| SMS / OTP | A **Pakistani SMS provider** | Cheaper and more reliable for local numbers than global providers. |
| Background jobs | **pg-boss** (queue inside Postgres) or Inngest | Reminders, payout reports, payment reconciliation, allotment. No extra server to run. |
| Realtime messages | Polling at first; Postgres LISTEN/NOTIFY or Ably later | Inbox does not need websockets on day one. |
| Search | Postgres `pg_trgm` (already in the schema) | Enough for thousands of MUNs. Add Meilisearch only if it gets slow. |
| Errors / uptime | Sentry + a free uptime monitor | |

Keep it a **single Next.js app plus Postgres**. Do not start with microservices.


## 1b. Why this stack (hiring and data, not marketing)

- **PostgreSQL** is the most used database among professional developers in the 2025 Stack Overflow survey (about 49%), ahead of MySQL (about 41%). Easy to hire for, free to run, and right for money data.
- **React and Node.js** are tied as the most used web technologies among professionals in the same survey. Next.js sits on top of both.
- **Pakistan hiring:** a Qureos hiring guide lists JavaScript, Python, PHP and Java as the most wanted languages, with React, Angular, Node/Express, Laravel, Django and Spring Boot as the most wanted frameworks, and Karachi, Lahore and Islamabad leading tech hiring.
- **Cost angle:** one language (TypeScript) for the website, dashboards and server means one team and one hiring pool instead of separate frontend and backend teams.
- **Main alternative:** Laravel (PHP) + MySQL/PostgreSQL. Laravel developers are common and affordable in Karachi, and it is a strong fit for admin panels and payments. Choose it only if the developers you can actually hire already know it well.
- Not found: reliable current salary figures for Karachi. Ask two or three local developers or agencies for quotes on both stacks before deciding.

## 2. Hosting, domain, cost

- **App hosting:** Vercel is easiest. Cloudflare in front for speed in Pakistan. A cheaper option with more control: a small VPS (Hetzner or DigitalOcean) running the app in Docker with Coolify.
- **Database hosting:** Neon or Supabase (managed Postgres, backups included). Choose the region closest to Pakistan available (Singapore or Mumbai if offered). Turn on daily backups and point-in-time recovery before you take real money.
- **Domain:** a `.com` for the main site (for example `delegatesuite.com`) and, if you want trust with local users, a `.pk` that redirects to it. `.pk` is registered through PKNIC-approved registrars and needs registrant documents, so it takes longer. Buy through a registrar with free DNS and WHOIS privacy, such as Cloudflare Registrar or Namecheap.
- **Start-up cost:** roughly free to about 30-50 USD a month for the first few months (hosting, database, email, domain). Payment gateway fees and SMS are per use.

Prices and gateway terms change, so check each provider's current page before committing. Getting a merchant account with Bank Alfalah takes business paperwork and can take weeks, so start that early.

## 3. Folder structure (Next.js)

```
app/
  (public)/            home, search, mun/[slug], help, saved
  (auth)/              login, signup, otp
  checkout/[munSlug]/
  me/                  delegate dashboard: passes, payments, messages
  host/                host dashboard
  ambassador/
  admin/
  api/                 webhooks only (payments), everything else uses server actions
server/
  db/schema.ts, migrations/
  auth/                session, role guards, permissions
  services/            registration, allotment, payments, payouts, reviews, audit
  jobs/                reminders, reconcile-payments
  lib/                 money.ts, email.ts, sms.ts, storage.ts
```

## 4. Database map

Groups of tables (all in `schema.sql`):

- **Identity:** `users`, `sessions`, `otp_codes`, `staff_profiles`, `cnic_verifications`, `bank_accounts`, `files`
- **MUNs:** `muns`, `committees`, `portfolios`, `mun_schedule`, `mun_team`, `volunteers`, `referral_codes`, `mun_change_requests`
- **Registration:** `delegations`, `registrations`, `registration_drafts`, `committee_preferences`, `seats`, `passes`
- **Money:** `payments`, `payment_events`, `payouts`, `settings`
- **Communication:** `threads`, `thread_members`, `messages`, `notifications`, `complaints`, `complaint_assignees`, `complaint_attachments`
- **Discovery:** `saved_muns`, `reviews`, `newsletter_subscribers`
- **Audit:** `audit_log` (with before and after values)

Main relationships:

```
users 1-* muns (host_id, ambassador_id)
muns 1-* committees 1-* portfolios
muns 1-* registrations 1-* seats *-1 portfolios (unique when allotted)
registrations 1-* payments, 1-* committee_preferences
muns 1-* payouts, mun_team, referral_codes, reviews
threads 1-* messages, threads *-* users
```

Rules the database enforces itself (not just the app):
- one live MUN per host (partial unique index)
- one delegate per portfolio (partial unique index)
- one review per delegate per MUN
- same committee cannot be chosen twice in one preference list
- payout net amount equals gross minus fee
- idempotency key and gateway reference unique on payments

## 5. Key flows on the server

1. **Register:** inside one transaction, check registration is open and seats are free, create registration and pending payment, then send the user to the gateway.
2. **Payment callback (webhook):** verify signature, store the raw event, mark payment paid (idempotent), then run **random allotment** from the delegate's three committee picks, create seats and passes, send the receipt.
3. **Pending or timeout payments:** a background job reconciles with the gateway every few minutes.
4. **Payout:** finance staff only, two-step confirm, writes `payouts` and an audit entry. Amount = collected minus platform and ambassador share, minus the Rs 200 payout fee.
5. **Change requests:** locked fields change only after an admin approves; the audit log keeps before and after values.
6. **Permissions:** every query checks the user's role; admin sections and host team permissions are checked on the server, never only in the UI.

## 6. Build order

1. Auth, users, roles, MUN listing and search (read-only public site on real data).
2. Host flow: create MUN, CNIC check, admin approval.
3. Checkout, gateway sandbox, allotment, passes.
4. Dashboards: delegate, host, ambassador, admin.
5. Payouts, messages, complaints, reviews, audit.
6. Security pass: rate limits, encryption of CNIC and IBAN fields, backups, a restore test, and a test with real small payments before launch.

See also `BACKEND_NOTES.md` for the full list of business rules.
