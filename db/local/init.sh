#!/bin/sh
# Mirrors the roles production's database has (ADR-0005): an owner that owns the database, and a runtime role that owns
# nothing. Local development and CI only: the passwords come from the environment and are not secrets.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v owner_pw="$PLAYTYPUS_OWNER_PASSWORD" -v app_pw="$PLAYTYPUS_APP_PASSWORD" <<'SQL'
CREATE ROLE playtypus_owner WITH LOGIN PASSWORD :'owner_pw';
CREATE ROLE playtypus_app WITH LOGIN PASSWORD :'app_pw'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;

-- `playtypus` for development, `playtypus_test` for the test suites (rebuilt from the migrations on every run).
CREATE DATABASE playtypus OWNER playtypus_owner;
CREATE DATABASE playtypus_test OWNER playtypus_owner;
GRANT CONNECT ON DATABASE playtypus, playtypus_test TO playtypus_app;
SQL
