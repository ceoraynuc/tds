# Server-side rules (item 30)

The Delegate Suite is a UI-only prototype. Everything below is enforced in the browser
today and must be enforced on a real server, because client checks can be bypassed.

## Auth and permissions
- Hash the password server-side; issue short-lived sessions. OTP codes expire and are rate limited.
- Every request checks role (delegate, host, ambassador, admin) and, for admin and host team members, the per-section permission flags.
- Super users have all sections. Team presets (finance, ops, support) are only shortcuts for the same flags.

## Hosts and MUNs
- Hosts need CNIC verification before a MUN can go live.
- One live MUN per host at a time.
- A MUN needs admin approval before it is listed; rejection reasons are stored.
- Locked fields (fee, dates, venue after registrations open) change only through a change request that an admin approves.

## Registration
- Registration closes at the host's deadline or when seats run out; check seats inside a transaction to avoid overselling.
- Delegation size limits per MUN; each member invited once, invites resendable and expiring.
- A delegate picks 3 distinct committees. The portfolio is allotted randomly on the server after payment is approved, never on the client.
- No refunds after payment approval.
- Review only allowed for delegates who attended; one review per delegate per MUN.

## Payments
- Gateway (3-D Secure) callbacks are verified by signature; the amount comes from the server, never the client.
- Handle approved, declined, timeout and pending states; pending is reconciled by webhook or polling.
- Idempotency key per attempt to prevent double charges.

## Money
- Per-MUN platform fee (feePct) and ambassador share (ambPct) are snapshotted at approval.
- Payout = collected minus fees; a flat Rs 200 payout fee is kept per transfer.
- Payouts need a two-step confirmation and a finance permission, and are recorded in the audit log.

## Referrals
- Ambassador codes: one code per registration, no self-referral, only valid for the MUNs an ambassador is attached to.

## Audit and undo
- Every admin and host mutation writes an audit entry with who, when, category and before/after values.
- Undo in the UI is a local convenience; server-side it should be a compensating action recorded in the audit log.

## Notifications and search
- Notifications are per user with read state; "mark all read" is a single update.
- Admin global search must filter results by the caller's permissions on the server.
