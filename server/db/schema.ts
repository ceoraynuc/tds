// Drizzle mirror of drizzle/0000_init.sql (= backend/schema.sql) + drizzle/0001_full_stack.sql.
// The SQL files are the source of truth for the database; this file gives typed queries.
import {
  pgTable, pgEnum, uuid, text, boolean, jsonb, timestamp, integer, bigint, numeric, date, time,
  bigserial, primaryKey, customType,
} from 'drizzle-orm/pg-core';

const citext = customType<{ data: string }>({ dataType: () => 'citext' });
const inet = customType<{ data: string }>({ dataType: () => 'inet' });
const money = (name: string) => bigint(name, { mode: 'number' });
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const userRole = pgEnum('user_role', ['delegate', 'host', 'ambassador', 'admin']);
export const accountStatus = pgEnum('account_status', ['active', 'suspended', 'invited', 'deleted']);
export const cnicStatus = pgEnum('cnic_status', ['none', 'pending', 'verified', 'rejected']);
export const munStatus = pgEnum('mun_status', ['draft', 'awaiting_host', 'pending', 'revision', 'accepted', 'rejected', 'cancelled', 'completed']);
export const munSource = pgEnum('mun_source', ['direct', 'ambassador']);
export const regType = pgEnum('reg_type', ['individual', 'delegation']);
export const regStatus = pgEnum('reg_status', ['pending', 'confirmed', 'cancelled']);
export const payStatus = pgEnum('pay_status', ['initiated', 'pending', 'paid', 'declined', 'timeout', 'refunded']);
export const payoutKind = pgEnum('payout_kind', ['host', 'ambassador']);
export const complaintStatus = pgEnum('complaint_status', ['queued', 'investigating', 'resolved', 'dismissed']);
export const changeStatus = pgEnum('change_status', ['open', 'approved', 'rejected']);
export const threadKind = pgEnum('thread_kind', ['mun', 'support', 'complaint', 'direct']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  role: userRole('role').notNull(),
  status: accountStatus('status').notNull().default('active'),
  name: text('name').notNull(),
  email: citext('email').notNull().unique(),
  phone: text('phone'),
  phoneVerified: boolean('phone_verified').notNull().default(false),
  passwordHash: text('password_hash'),
  institution: text('institution'),
  city: text('city'),
  avatarFileId: uuid('avatar_file_id'),
  notifPrefs: jsonb('notif_prefs').$type<{ reminders: boolean; receipts: boolean; messages: boolean }>().notNull(),
  lastLoginAt: ts('last_login_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
  cnicStatus: cnicStatus('cnic_status').notNull().default('none'),
  isDemo: boolean('is_demo').notNull().default(false),
});

export const otpCodes = pgTable('otp_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id'),
  target: text('target').notNull(),
  purpose: text('purpose').notNull(),
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  expiresAt: ts('expires_at').notNull(),
  usedAt: ts('used_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const staffProfiles = pgTable('staff_profiles', {
  userId: uuid('user_id').primaryKey(),
  label: text('label').notNull(),
  isSuper: boolean('is_super').notNull().default(false),
  sections: text('sections').array().notNull().default([]),
});

export const cnicVerifications = pgTable('cnic_verifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  cnicNumber: text('cnic_number').notNull(),
  photoFile: uuid('photo_file'),
  status: cnicStatus('status').notNull().default('pending'),
  reason: text('reason'),
  reviewedBy: uuid('reviewed_by'),
  reviewedAt: ts('reviewed_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const bankAccounts = pgTable('bank_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  bankName: text('bank_name').notNull(),
  title: text('title').notNull(),
  iban: text('iban').notNull(),
  isDefault: boolean('is_default').notNull().default(true),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedBy: uuid('updated_by'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const muns = pgTable('muns', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  hostId: uuid('host_id').notNull(),
  ambassadorId: uuid('ambassador_id'),
  source: munSource('source').notNull().default('direct'),
  status: munStatus('status').notNull().default('draft'),
  statusReason: text('status_reason'),
  name: text('name').notNull(),
  city: text('city').notNull(),
  venue: text('venue').notNull(),
  about: text('about').notNull().default(''),
  startsOn: date('starts_on', { mode: 'string' }).notNull(),
  endsOn: date('ends_on', { mode: 'string' }).notNull(),
  fee: money('fee').notNull(),
  modes: regType('modes').array().notNull(),
  delegationMin: integer('delegation_min').notNull().default(2),
  delegationMax: integer('delegation_max').notNull(),
  registrationClosesAt: ts('registration_closes_at'),
  contactName: text('contact_name'),
  contactPhone: text('contact_phone'),
  contactEmail: text('contact_email'),
  coverFileId: uuid('cover_file_id'),
  logoFileId: uuid('logo_file_id'),
  feePct: numeric('fee_pct', { precision: 5, scale: 2 }),
  ambPct: numeric('amb_pct', { precision: 5, scale: 2 }),
  payoutAccepted: boolean('payout_accepted').notNull().default(false),
  submittedAt: ts('submitted_at'),
  decidedAt: ts('decided_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
  tagline: text('tagline').notNull().default(''),
  featured: boolean('featured').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(false),
  accent: text('accent').notNull().default('jade'),
});

export const committees = pgTable('committees', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  topic: text('topic'),
  imageFile: uuid('image_file'),
  sort: integer('sort').notNull().default(0),
});

export const portfolios = pgTable('portfolios', {
  id: uuid('id').primaryKey().defaultRandom(),
  committeeId: uuid('committee_id').notNull(),
  name: text('name').notNull(),
});

export const munSchedule = pgTable('mun_schedule', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  day: integer('day').notNull(),
  startsAt: time('starts_at'),
  title: text('title').notNull(),
  details: text('details'),
});

export const munTeam = pgTable('mun_team', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  userId: uuid('user_id').notNull(),
  title: text('title'),
  perms: text('perms').array().notNull().default([]),
  invitedAt: ts('invited_at').notNull().defaultNow(),
});

export const volunteers = pgTable('volunteers', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  role: text('role'),
});

export const referralCodes = pgTable('referral_codes', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  code: text('code').notNull(),
  pctOff: numeric('pct_off', { precision: 5, scale: 2 }).notNull(),
  maxUses: integer('max_uses').notNull().default(0),
  uses: integer('uses').notNull().default(0),
  disabled: boolean('disabled').notNull().default(false),
  ownerId: uuid('owner_id'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const munChangeRequests = pgTable('mun_change_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  requestedBy: uuid('requested_by').notNull(),
  field: text('field').notNull(),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  reason: text('reason'),
  status: changeStatus('status').notNull().default('open'),
  decidedBy: uuid('decided_by'),
  decidedAt: ts('decided_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const delegations = pgTable('delegations', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  name: text('name').notNull(),
  institution: text('institution'),
  headId: uuid('head_id'),
  headName: text('head_name').notNull(),
  headEmail: citext('head_email').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const registrations = pgTable('registrations', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  type: regType('type').notNull(),
  delegationId: uuid('delegation_id'),
  payerId: uuid('payer_id'),
  payerName: text('payer_name').notNull(),
  payerEmail: citext('payer_email').notNull(),
  seatCount: integer('seat_count').notNull(),
  amount: money('amount').notNull(),
  referralId: uuid('referral_id'),
  status: regStatus('status').notNull().default('pending'),
  createdAt: ts('created_at').notNull().defaultNow(),
  holdExpiresAt: ts('hold_expires_at'),
});

export const registrationDrafts = pgTable('registration_drafts', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  munId: uuid('mun_id').notNull(),
  data: jsonb('data').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const committeePreferences = pgTable('committee_preferences', {
  registrationId: uuid('registration_id').notNull(),
  seatIndex: integer('seat_index').notNull(),
  rank: integer('rank').notNull(),
  committeeId: uuid('committee_id').notNull(),
}, (t) => [primaryKey({ columns: [t.registrationId, t.seatIndex, t.rank] })]);

export const seats = pgTable('seats', {
  id: uuid('id').primaryKey().defaultRandom(),
  registrationId: uuid('registration_id').notNull(),
  munId: uuid('mun_id').notNull(),
  portfolioId: uuid('portfolio_id'),
  userId: uuid('user_id'),
  name: text('name').notNull(),
  email: citext('email'),
  phone: text('phone'),
  institution: text('institution'),
  isHead: boolean('is_head').notNull().default(false),
  inviteState: text('invite_state').notNull().default('none'),
  checkedInAt: ts('checked_in_at'),
  award: text('award'),
  createdAt: ts('created_at').notNull().defaultNow(),
  inviteTokenHash: text('invite_token_hash'),
  inviteExpiresAt: ts('invite_expires_at'),
  inviteSentCount: integer('invite_sent_count').notNull().default(0),
  checkedInBy: uuid('checked_in_by'),
  seatIndex: integer('seat_index').notNull().default(0),
});

export const passes = pgTable('passes', {
  id: uuid('id').primaryKey().defaultRandom(),
  seatId: uuid('seat_id').notNull(),
  code: text('code').notNull(),
  issuedAt: ts('issued_at').notNull().defaultNow(),
});

export const payments = pgTable('payments', {
  id: uuid('id').primaryKey().defaultRandom(),
  registrationId: uuid('registration_id').notNull(),
  munId: uuid('mun_id').notNull(),
  payerId: uuid('payer_id'),
  amount: money('amount').notNull(),
  discount: money('discount').notNull().default(0),
  method: text('method').notNull(),
  status: payStatus('status').notNull().default('initiated'),
  gateway: text('gateway').notNull(),
  gatewayRef: text('gateway_ref'),
  idempotencyKey: text('idempotency_key').notNull(),
  receiptNo: text('receipt_no'),
  paidAt: ts('paid_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
  failureReason: text('failure_reason'),
  approvedBy: uuid('approved_by'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const paymentEvents = pgTable('payment_events', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  paymentId: uuid('payment_id'),
  event: text('event').notNull(),
  payload: jsonb('payload').notNull(),
  signatureOk: boolean('signature_ok').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const payouts = pgTable('payouts', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  kind: payoutKind('kind').notNull(),
  recipientId: uuid('recipient_id').notNull(),
  bankAccountId: uuid('bank_account_id'),
  gross: money('gross').notNull(),
  fee: money('fee').notNull().default(200),
  net: money('net').notNull(),
  method: text('method').notNull(),
  reference: text('reference'),
  paidBy: uuid('paid_by').notNull(),
  paidAt: ts('paid_at').notNull().defaultNow(),
});

export const payoutIntents = pgTable('payout_intents', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  kind: payoutKind('kind').notNull(),
  recipientId: uuid('recipient_id').notNull(),
  gross: money('gross').notNull(),
  method: text('method').notNull(),
  reference: text('reference'),
  confirmCode: text('confirm_code').notNull(),
  createdBy: uuid('created_by').notNull(),
  expiresAt: ts('expires_at').notNull(),
  usedAt: ts('used_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const sandboxGatewayTxns = pgTable('sandbox_gateway_txns', {
  ref: text('ref').primaryKey(),
  paymentId: uuid('payment_id').notNull(),
  amount: money('amount').notNull(),
  method: text('method').notNull(),
  state: text('state').notNull().default('created'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
});

export const rateLimitHits = pgTable('rate_limit_hits', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  key: text('key').notNull(),
  at: ts('at').notNull().defaultNow(),
});

export const threads = pgTable('threads', {
  id: uuid('id').primaryKey().defaultRandom(),
  kind: threadKind('kind').notNull(),
  title: text('title').notNull(),
  munId: uuid('mun_id'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const threadMembers = pgTable('thread_members', {
  threadId: uuid('thread_id').notNull(),
  userId: uuid('user_id').notNull(),
  lastReadAt: ts('last_read_at'),
}, (t) => [primaryKey({ columns: [t.threadId, t.userId] })]);

export const messages = pgTable('messages', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  threadId: uuid('thread_id').notNull(),
  senderId: uuid('sender_id'),
  body: text('body').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  body: text('body'),
  link: text('link'),
  readAt: ts('read_at'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const complaints = pgTable('complaints', {
  id: uuid('id').primaryKey().defaultRandom(),
  reporterId: uuid('reporter_id'),
  munId: uuid('mun_id'),
  againstId: uuid('against_id'),
  subject: text('subject').notNull(),
  details: text('details').notNull(),
  status: complaintStatus('status').notNull().default('queued'),
  threadId: uuid('thread_id'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const complaintAssignees = pgTable('complaint_assignees', {
  complaintId: uuid('complaint_id').notNull(),
  adminId: uuid('admin_id').notNull(),
}, (t) => [primaryKey({ columns: [t.complaintId, t.adminId] })]);

export const savedMuns = pgTable('saved_muns', {
  userId: uuid('user_id').notNull(),
  munId: uuid('mun_id').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.munId] })]);

export const reviews = pgTable('reviews', {
  id: uuid('id').primaryKey().defaultRandom(),
  munId: uuid('mun_id').notNull(),
  hostId: uuid('host_id').notNull(),
  userId: uuid('user_id').notNull(),
  stars: integer('stars').notNull(),
  body: text('body'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  email: citext('email').primaryKey(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const auditLog = pgTable('audit_log', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  actorId: uuid('actor_id'),
  category: text('category').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type'),
  entityId: uuid('entity_id'),
  beforeVal: jsonb('before_val'),
  afterVal: jsonb('after_val'),
  ip: inet('ip'),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const devOutbox = pgTable('dev_outbox', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  channel: text('channel').notNull(),
  toAddr: text('to_addr').notNull(),
  subject: text('subject'),
  body: text('body').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Mun = typeof muns.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type Seat = typeof seats.$inferSelect;

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  userAgent: text('user_agent'),
  ip: inet('ip'),
  expiresAt: ts('expires_at').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
});
