CREATE TABLE IF NOT EXISTS sentinela_accounts (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  coins integer NOT NULL DEFAULT 100 CHECK (coins >= 0),
  avatar text NOT NULL DEFAULT 'escudo',
  banner text NOT NULL DEFAULT 'azul',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sentinela_sessions (
  token_hash text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES sentinela_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sentinela_sessions_account_idx ON sentinela_sessions (account_id);
CREATE INDEX IF NOT EXISTS sentinela_sessions_expiry_idx ON sentinela_sessions (expires_at);

CREATE TABLE IF NOT EXISTS sentinela_purchases (
  account_id uuid NOT NULL REFERENCES sentinela_accounts(id) ON DELETE CASCADE,
  item_id text NOT NULL,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, item_id)
);

CREATE TABLE IF NOT EXISTS sentinela_rewards (
  account_id uuid NOT NULL REFERENCES sentinela_accounts(id) ON DELETE CASCADE,
  challenge_id integer NOT NULL,
  PRIMARY KEY (account_id, challenge_id)
);

CREATE TABLE IF NOT EXISTS sentinela_auth_limits (
  scope text PRIMARY KEY,
  hits integer NOT NULL,
  reset_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sentinela_auth_limits_reset_idx ON sentinela_auth_limits (reset_at);

ALTER TABLE sentinela_rewards ADD COLUMN IF NOT EXISTS reward_day date
  NOT NULL DEFAULT ((now() AT TIME ZONE 'America/Sao_Paulo')::date);

CREATE TABLE IF NOT EXISTS sentinela_migrations (
  name text PRIMARY KEY
);

WITH first_run AS (
  INSERT INTO sentinela_migrations (name) VALUES ('catalogo-fotos-v2')
  ON CONFLICT DO NOTHING RETURNING name
)
INSERT INTO sentinela_purchases (account_id, item_id)
SELECT a.id, 'foto-bone' FROM sentinela_accounts a CROSS JOIN first_run
ON CONFLICT DO NOTHING;
