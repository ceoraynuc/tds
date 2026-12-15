-- Additions on top of backend/schema.sql needed by the running app.
ALTER TABLE users ADD COLUMN cnic_status cnic_status NOT NULL DEFAULT 'none';
ALTER TABLE users ADD COLUMN is_demo boolean NOT NULL DEFAULT false;

ALTER TABLE muns ADD COLUMN tagline text NOT NULL DEFAULT '';
ALTER TABLE muns ADD COLUMN featured boolean NOT NULL DEFAULT false;
ALTER TABLE muns ADD COLUMN is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE muns ADD COLUMN accent text NOT NULL DEFAULT 'jade';

ALTER TABLE committees ADD COLUMN sort int NOT NULL DEFAULT 0;

ALTER TABLE referral_codes ADD COLUMN owner_id uuid REFERENCES users(id);
ALTER TABLE referral_codes ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE registrations ADD COLUMN hold_expires_at timestamptz;

ALTER TABLE seats ADD COLUMN invite_token_hash text UNIQUE;
ALTER TABLE seats ADD COLUMN invite_expires_at timestamptz;
ALTER TABLE seats ADD COLUMN invite_sent_count int NOT NULL DEFAULT 0;
ALTER TABLE seats ADD COLUMN checked_in_by uuid REFERENCES users(id);

ALTER TABLE payments ADD COLUMN failure_reason text;
ALTER TABLE payments ADD COLUMN approved_by uuid REFERENCES users(id);
ALTER TABLE payments ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

-- Two-step payout confirmation: step one stores an intent, step two consumes it.
CREATE TABLE payout_intents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mun_id       uuid NOT NULL REFERENCES muns(id),
  kind         payout_kind NOT NULL,
  recipient_id uuid NOT NULL REFERENCES users(id),
  gross        bigint NOT NULL CHECK (gross > 0),
  method       text NOT NULL,
  reference    text,
  confirm_code text NOT NULL,
  created_by   uuid NOT NULL REFERENCES users(id),
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- The sandbox gateway keeps its own ledger, the way a real gateway would on its side.
CREATE TABLE sandbox_gateway_txns (
  ref         text PRIMARY KEY,
  payment_id  uuid NOT NULL REFERENCES payments(id),
  amount      bigint NOT NULL,
  method      text NOT NULL,
  state       text NOT NULL DEFAULT 'created',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Simple fixed-window rate limiting (login, OTP).
CREATE TABLE rate_limit_hits (
  id    bigserial PRIMARY KEY,
  key   text NOT NULL,
  at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rate_limit_key_idx ON rate_limit_hits(key, at);

-- At most one open change request per MUN field.
CREATE UNIQUE INDEX one_open_change_per_field ON mun_change_requests(mun_id, field) WHERE status = 'open';
-- A pass code is what the QR encodes.
CREATE INDEX passes_code_idx ON passes(code);

-- Which delegate slot a seat is (matches committee_preferences.seat_index).
ALTER TABLE seats ADD COLUMN seat_index int NOT NULL DEFAULT 0;

-- Dev mail/SMS drivers write here instead of sending (EMAIL_DRIVER=dev, SMS_DRIVER=dev).
CREATE TABLE dev_outbox (
  id         bigserial PRIMARY KEY,
  channel    text NOT NULL,
  to_addr    text NOT NULL,
  subject    text,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
