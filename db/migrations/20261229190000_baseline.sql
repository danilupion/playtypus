-- migrate:up

-- Migrations run as the database's owner (playtypus_owner). The API's role, playtypus_app, is created with the
-- database and owns nothing (ADR-0005).

-- Only roles granted CONNECT explicitly may reach this database.
DO $$
BEGIN
  EXECUTE format('REVOKE ALL ON DATABASE %I FROM PUBLIC', current_database());
END
$$;

-- Nothing is reachable through the public schema; it only holds dbmate's bookkeeping.
REVOKE ALL ON SCHEMA public FROM PUBLIC;

-- Closed by default: every grant is explicit.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES REVOKE USAGE ON TYPES FROM PUBLIC;

CREATE SCHEMA app;
REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO playtypus_app;

-- migrate:down
-- Forward-only: migrations are never rolled back. Recover by restoring a backup.
