-- migrate:up

-- A browser that has visited, known by a secret in its cookie. Only the secret's SHA-256 is kept: whoever reads this
-- table can't be any of them.
CREATE TABLE app.devices (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  secret_hash bytea NOT NULL UNIQUE CHECK (octet_length(secret_hash) = 32),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- To delete it 90 days after the last visit.
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX devices_seen_at ON app.devices (seen_at);

-- Who plays on it: a nickname and an avatar, and nothing else about anybody.
CREATE TABLE app.guests (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  device_id uuid NOT NULL REFERENCES app.devices ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 20),
  avatar smallint NOT NULL CHECK (avatar BETWEEN 1 AND 16),
  used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX guests_device_id ON app.guests (device_id, used_at DESC);

-- Each time a server takes over the rooms, there's one more (ADR-0005 §2). Only the last one may write them.
CREATE TABLE app.writers (
  epoch bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_at timestamptz NOT NULL,
  -- Said every few seconds: when it was last there, if it goes without a word.
  seen_at timestamptz NOT NULL
);

-- A room, whole, as `packages/room` has it. Its code can change; its id doesn't.
CREATE TABLE app.rooms (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE CHECK (code ~ '^[2-9B-DF-HJKMNP-TV-Z]{6}$'),
  state jsonb NOT NULL,
  -- Who wrote it, and when by their clock.
  epoch bigint NOT NULL REFERENCES app.writers,
  saved_at timestamptz NOT NULL,
  -- When somebody was last in it, to delete it 48 hours later.
  used_at timestamptz NOT NULL
);
CREATE INDEX rooms_used_at ON app.rooms (used_at);
CREATE INDEX rooms_epoch ON app.rooms (epoch);

GRANT SELECT, INSERT, DELETE ON app.devices, app.guests, app.rooms, app.writers TO playtypus_app;
GRANT UPDATE (seen_at) ON app.devices, app.writers TO playtypus_app;
GRANT UPDATE (name, avatar, used_at) ON app.guests TO playtypus_app;
GRANT UPDATE (code, state, epoch, saved_at, used_at) ON app.rooms TO playtypus_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
