CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE user_role        AS ENUM ('delegate','host','ambassador','admin');
CREATE TYPE account_status   AS ENUM ('active','suspended','invited','deleted');
CREATE TYPE cnic_status      AS ENUM ('none','pending','verified','rejected');
CREATE TYPE mun_status       AS ENUM ('draft','awaiting_host','pending','revision','accepted','rejected','cancelled','completed');
CREATE TYPE mun_source       AS ENUM ('direct','ambassador');
CREATE TYPE reg_type         AS ENUM ('individual','delegation');
CREATE TYPE reg_status       AS ENUM ('pending','confirmed','cancelled');
CREATE TYPE pay_status       AS ENUM ('initiated','pending','paid','declined','timeout','refunded');
CREATE TYPE payout_kind      AS ENUM ('host','ambassador');
CREATE TYPE complaint_status AS ENUM ('queued','investigating','resolved','dismissed');
CREATE TYPE change_status    AS ENUM ('open','approved','rejected');
CREATE TYPE thread_kind      AS ENUM ('mun','support','complaint','direct');

CREATE TABLE users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role           user_role      NOT NULL,
  status         account_status NOT NULL DEFAULT 'active',
  name           text           NOT NULL,
  email          citext         NOT NULL UNIQUE,
  phone          text,
  phone_verified boolean        NOT NULL DEFAULT false,
  password_hash  text,
  institution    text,
  city           text,
  avatar_file_id uuid,
  notif_prefs    jsonb NOT NULL DEFAULT '{"reminders":true,"receipts":true,"messages":true}',
  last_login_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX users_role_idx ON users(role);
CREATE INDEX users_name_trgm ON users USING gin (name gin_trgm_ops);

CREATE TABLE sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  user_agent  text, ip inet,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE otp_codes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES users(id) ON DELETE CASCADE,
  target      text NOT NULL,
  purpose     text NOT NULL,
  code_hash   text NOT NULL,
  attempts    int  NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff_profiles (
  user_id     uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  label       text NOT NULL,
  is_super    boolean NOT NULL DEFAULT false,
  sections    text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE files (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  purpose     text NOT NULL,
  storage_key text NOT NULL,
  mime        text NOT NULL,
  bytes       int  NOT NULL,
  is_private  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE users ADD FOREIGN KEY (avatar_file_id) REFERENCES files(id) ON DELETE SET NULL;

CREATE TABLE cnic_verifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cnic_number text NOT NULL,
  photo_file  uuid REFERENCES files(id),
  status      cnic_status NOT NULL DEFAULT 'pending',
  reason      text,
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cnic_user_idx ON cnic_verifications(user_id, created_at DESC);

CREATE TABLE bank_accounts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bank_name   text NOT NULL,
  title       text NOT NULL,
  iban        text NOT NULL,
  is_default  boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_by  uuid REFERENCES users(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO settings(key,value) VALUES ('platform_pct','8'),('amb_pct','3'),('payout_fee','200'),('rev_method','"net"');

CREATE TABLE muns (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            text NOT NULL UNIQUE,
  host_id         uuid NOT NULL REFERENCES users(id),
  ambassador_id   uuid REFERENCES users(id),
  source          mun_source NOT NULL DEFAULT 'direct',
  status          mun_status NOT NULL DEFAULT 'draft',
  status_reason   text,
  name            text NOT NULL,
  city            text NOT NULL,
  venue           text NOT NULL,
  about           text NOT NULL DEFAULT '',
  starts_on       date NOT NULL,
  ends_on         date NOT NULL CHECK (ends_on >= starts_on),
  fee             bigint NOT NULL CHECK (fee >= 0),
  modes           reg_type[] NOT NULL DEFAULT '{individual,delegation}',
  delegation_min  int NOT NULL DEFAULT 2 CHECK (delegation_min >= 2),
  delegation_max  int NOT NULL CHECK (delegation_max >= delegation_min),
  registration_closes_at timestamptz,
  contact_name    text, contact_phone text, contact_email text,
  cover_file_id   uuid REFERENCES files(id),
  logo_file_id    uuid REFERENCES files(id),
  fee_pct         numeric(5,2),
  amb_pct         numeric(5,2),
  payout_accepted boolean NOT NULL DEFAULT false,
  submitted_at    timestamptz, decided_at timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX muns_status_start_idx ON muns(status, starts_on);
CREATE INDEX muns_city_idx ON muns(city);
CREATE INDEX muns_name_trgm ON muns USING gin (name gin_trgm_ops);
CREATE UNIQUE INDEX one_live_mun_per_host ON muns(host_id)
  WHERE status IN ('awaiting_host','pending','revision','accepted');

CREATE TABLE committees (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id      uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  code        text NOT NULL,
  name        text NOT NULL,
  topic       text,
  image_file  uuid REFERENCES files(id),
  UNIQUE (mun_id, code)
);

CREATE TABLE portfolios (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  committee_id uuid NOT NULL REFERENCES committees(id) ON DELETE CASCADE,
  name         text NOT NULL,
  UNIQUE (committee_id, name)
);

CREATE TABLE mun_schedule (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id    uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  day       int NOT NULL, starts_at time, title text NOT NULL, details text
);

CREATE TABLE mun_team (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id      uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       text,
  perms       text[] NOT NULL DEFAULT '{}',
  invited_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mun_id, user_id)
);

CREATE TABLE volunteers (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id    uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  name      text NOT NULL, phone text, role text
);

CREATE TABLE referral_codes (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id    uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  code      text NOT NULL,
  pct_off   numeric(5,2) NOT NULL CHECK (pct_off BETWEEN 0 AND 100),
  max_uses  int NOT NULL DEFAULT 0,
  uses      int NOT NULL DEFAULT 0,
  disabled  boolean NOT NULL DEFAULT false,
  UNIQUE (mun_id, code)
);

CREATE TABLE mun_change_requests (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id      uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  requested_by uuid NOT NULL REFERENCES users(id),
  field       text NOT NULL, old_value text, new_value text, reason text,
  status      change_status NOT NULL DEFAULT 'open',
  decided_by  uuid REFERENCES users(id), decided_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE delegations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id      uuid NOT NULL REFERENCES muns(id),
  name        text NOT NULL,
  institution text,
  head_id     uuid REFERENCES users(id),
  head_name   text NOT NULL, head_email citext NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE registrations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id         uuid NOT NULL REFERENCES muns(id),
  type           reg_type NOT NULL,
  delegation_id  uuid REFERENCES delegations(id),
  payer_id       uuid REFERENCES users(id),
  payer_name     text NOT NULL, payer_email citext NOT NULL,
  seat_count     int NOT NULL CHECK (seat_count > 0),
  amount         bigint NOT NULL CHECK (amount >= 0),
  referral_id    uuid REFERENCES referral_codes(id),
  status         reg_status NOT NULL DEFAULT 'pending',
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reg_mun_idx ON registrations(mun_id);
CREATE INDEX reg_payer_idx ON registrations(payer_id);

CREATE TABLE registration_drafts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mun_id      uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  data        jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, mun_id)
);

CREATE TABLE committee_preferences (
  registration_id uuid NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  seat_index      int  NOT NULL,
  rank            int  NOT NULL CHECK (rank BETWEEN 1 AND 3),
  committee_id    uuid NOT NULL REFERENCES committees(id),
  PRIMARY KEY (registration_id, seat_index, rank),
  UNIQUE (registration_id, seat_index, committee_id)
);

CREATE TABLE seats (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  mun_id        uuid NOT NULL REFERENCES muns(id),
  portfolio_id  uuid REFERENCES portfolios(id),
  user_id       uuid REFERENCES users(id),
  name          text NOT NULL, email citext, phone text, institution text,
  is_head       boolean NOT NULL DEFAULT false,
  invite_state  text NOT NULL DEFAULT 'none',
  checked_in_at timestamptz,
  award         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_delegate_per_portfolio ON seats(portfolio_id) WHERE portfolio_id IS NOT NULL;
CREATE INDEX seats_mun_idx ON seats(mun_id);
CREATE INDEX seats_user_idx ON seats(user_id);

CREATE TABLE passes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seat_id    uuid NOT NULL UNIQUE REFERENCES seats(id) ON DELETE CASCADE,
  code       text NOT NULL UNIQUE,
  issued_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES registrations(id),
  mun_id         uuid NOT NULL REFERENCES muns(id),
  payer_id       uuid REFERENCES users(id),
  amount         bigint NOT NULL,
  discount       bigint NOT NULL DEFAULT 0,
  method         text NOT NULL,
  status         pay_status NOT NULL DEFAULT 'initiated',
  gateway        text NOT NULL,
  gateway_ref    text UNIQUE,
  idempotency_key text NOT NULL UNIQUE,
  receipt_no     text UNIQUE,
  paid_at        timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pay_mun_status_idx ON payments(mun_id, status);

CREATE TABLE payment_events (
  id          bigserial PRIMARY KEY,
  payment_id  uuid REFERENCES payments(id),
  event       text NOT NULL, payload jsonb NOT NULL,
  signature_ok boolean NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payouts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id       uuid NOT NULL REFERENCES muns(id),
  kind         payout_kind NOT NULL,
  recipient_id uuid NOT NULL REFERENCES users(id),
  bank_account_id uuid REFERENCES bank_accounts(id),
  gross        bigint NOT NULL,
  fee          bigint NOT NULL DEFAULT 200,
  net          bigint NOT NULL,
  method       text NOT NULL,
  reference    text,
  paid_by      uuid NOT NULL REFERENCES users(id),
  paid_at      timestamptz NOT NULL DEFAULT now(),
  CHECK (net = gross - fee)
);

CREATE TABLE threads (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind      thread_kind NOT NULL,
  title     text NOT NULL,
  mun_id    uuid REFERENCES muns(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE thread_members (
  thread_id uuid REFERENCES threads(id) ON DELETE CASCADE,
  user_id   uuid REFERENCES users(id) ON DELETE CASCADE,
  last_read_at timestamptz,
  PRIMARY KEY (thread_id, user_id)
);
CREATE TABLE messages (
  id        bigserial PRIMARY KEY,
  thread_id uuid NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES users(id),
  body      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_thread_idx ON messages(thread_id, created_at);

CREATE TABLE notifications (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind      text NOT NULL, title text NOT NULL, body text, link text,
  read_at   timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notif_user_idx ON notifications(user_id, read_at, created_at DESC);

CREATE TABLE complaints (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES users(id),
  mun_id     uuid REFERENCES muns(id),
  against_id uuid REFERENCES users(id),
  subject    text NOT NULL, details text NOT NULL,
  status     complaint_status NOT NULL DEFAULT 'queued',
  thread_id  uuid REFERENCES threads(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE complaint_assignees (
  complaint_id uuid REFERENCES complaints(id) ON DELETE CASCADE,
  admin_id     uuid REFERENCES users(id),
  PRIMARY KEY (complaint_id, admin_id)
);
CREATE TABLE complaint_attachments (
  complaint_id uuid REFERENCES complaints(id) ON DELETE CASCADE,
  file_id      uuid REFERENCES files(id),
  PRIMARY KEY (complaint_id, file_id)
);

CREATE TABLE saved_muns (
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  mun_id  uuid REFERENCES muns(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mun_id)
);
CREATE TABLE reviews (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id    uuid NOT NULL REFERENCES muns(id) ON DELETE CASCADE,
  host_id   uuid NOT NULL REFERENCES users(id),
  user_id   uuid NOT NULL REFERENCES users(id),
  stars     int NOT NULL CHECK (stars BETWEEN 1 AND 5),
  body      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mun_id, user_id)
);
CREATE TABLE newsletter_subscribers (
  email citext PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  actor_id    uuid REFERENCES users(id),
  category    text NOT NULL,
  action      text NOT NULL,
  entity_type text, entity_id uuid,
  before_val  jsonb, after_val jsonb,
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entity_idx ON audit_log(entity_type, entity_id);
CREATE INDEX audit_time_idx ON audit_log(created_at DESC);

CREATE VIEW mun_seat_counts AS
SELECT m.id AS mun_id,
       (SELECT count(*) FROM portfolios p JOIN committees c ON c.id = p.committee_id WHERE c.mun_id = m.id) AS total_seats,
       (SELECT count(*) FROM seats s WHERE s.mun_id = m.id AND s.portfolio_id IS NOT NULL) AS taken_seats
FROM muns m;

CREATE VIEW mun_rating AS
SELECT mun_id, round(avg(stars)::numeric, 1) AS rating, count(*) AS reviews FROM reviews GROUP BY mun_id;
