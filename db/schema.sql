--
-- PostgreSQL database dump
--

\restrict schema

-- Dumped from database version 19.0 (Debian 19.0-2.pgdg13+1)
-- Dumped by pg_dump version 19.0 (Debian 19.0-2.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: app; Type: SCHEMA; Schema: -; Owner: playtypus_owner
--

CREATE SCHEMA app;


ALTER SCHEMA app OWNER TO playtypus_owner;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: devices; Type: TABLE; Schema: app; Owner: playtypus_owner
--

CREATE TABLE app.devices (
    id uuid DEFAULT uuidv7() NOT NULL,
    secret_hash bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    seen_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT devices_secret_hash_check CHECK ((octet_length(secret_hash) = 32))
);


ALTER TABLE app.devices OWNER TO playtypus_owner;

--
-- Name: guests; Type: TABLE; Schema: app; Owner: playtypus_owner
--

CREATE TABLE app.guests (
    id uuid DEFAULT uuidv7() NOT NULL,
    device_id uuid NOT NULL,
    name text NOT NULL,
    avatar smallint NOT NULL,
    used_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT guests_avatar_check CHECK (((avatar >= 1) AND (avatar <= 16))),
    CONSTRAINT guests_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 20)))
);


ALTER TABLE app.guests OWNER TO playtypus_owner;

--
-- Name: rooms; Type: TABLE; Schema: app; Owner: playtypus_owner
--

CREATE TABLE app.rooms (
    id uuid NOT NULL,
    code text NOT NULL,
    state jsonb NOT NULL,
    epoch bigint NOT NULL,
    saved_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone NOT NULL,
    CONSTRAINT rooms_code_check CHECK ((code ~ '^[2-9B-DF-HJKMNP-TV-Z]{6}$'::text))
);


ALTER TABLE app.rooms OWNER TO playtypus_owner;

--
-- Name: writers; Type: TABLE; Schema: app; Owner: playtypus_owner
--

CREATE TABLE app.writers (
    epoch bigint NOT NULL,
    started_at timestamp with time zone NOT NULL,
    seen_at timestamp with time zone NOT NULL
);


ALTER TABLE app.writers OWNER TO playtypus_owner;

--
-- Name: writers_epoch_seq; Type: SEQUENCE; Schema: app; Owner: playtypus_owner
--

ALTER TABLE app.writers ALTER COLUMN epoch ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME app.writers_epoch_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: schema_migrations; Type: TABLE; Schema: public; Owner: playtypus_owner
--

CREATE TABLE public.schema_migrations (
    version character varying NOT NULL
);


ALTER TABLE public.schema_migrations OWNER TO playtypus_owner;

--
-- Name: devices devices_pkey; Type: CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.devices
    ADD CONSTRAINT devices_pkey PRIMARY KEY (id);


--
-- Name: devices devices_secret_hash_key; Type: CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.devices
    ADD CONSTRAINT devices_secret_hash_key UNIQUE (secret_hash);


--
-- Name: guests guests_pkey; Type: CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.guests
    ADD CONSTRAINT guests_pkey PRIMARY KEY (id);


--
-- Name: rooms rooms_code_key; Type: CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.rooms
    ADD CONSTRAINT rooms_code_key UNIQUE (code);


--
-- Name: rooms rooms_pkey; Type: CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);


--
-- Name: writers writers_pkey; Type: CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.writers
    ADD CONSTRAINT writers_pkey PRIMARY KEY (epoch);


--
-- Name: schema_migrations schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: playtypus_owner
--

ALTER TABLE ONLY public.schema_migrations
    ADD CONSTRAINT schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: devices_seen_at; Type: INDEX; Schema: app; Owner: playtypus_owner
--

CREATE INDEX devices_seen_at ON app.devices USING btree (seen_at);


--
-- Name: guests_device_id; Type: INDEX; Schema: app; Owner: playtypus_owner
--

CREATE INDEX guests_device_id ON app.guests USING btree (device_id, used_at DESC);


--
-- Name: rooms_epoch; Type: INDEX; Schema: app; Owner: playtypus_owner
--

CREATE INDEX rooms_epoch ON app.rooms USING btree (epoch);


--
-- Name: rooms_used_at; Type: INDEX; Schema: app; Owner: playtypus_owner
--

CREATE INDEX rooms_used_at ON app.rooms USING btree (used_at);


--
-- Name: guests guests_device_id_fkey; Type: FK CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.guests
    ADD CONSTRAINT guests_device_id_fkey FOREIGN KEY (device_id) REFERENCES app.devices(id) ON DELETE CASCADE;


--
-- Name: rooms rooms_epoch_fkey; Type: FK CONSTRAINT; Schema: app; Owner: playtypus_owner
--

ALTER TABLE ONLY app.rooms
    ADD CONSTRAINT rooms_epoch_fkey FOREIGN KEY (epoch) REFERENCES app.writers(epoch);


--
-- Name: SCHEMA app; Type: ACL; Schema: -; Owner: playtypus_owner
--

GRANT USAGE ON SCHEMA app TO playtypus_app;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: pg_database_owner
--

REVOKE USAGE ON SCHEMA public FROM PUBLIC;


--
-- Name: TABLE devices; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT SELECT,INSERT,DELETE ON TABLE app.devices TO playtypus_app;


--
-- Name: COLUMN devices.seen_at; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(seen_at) ON TABLE app.devices TO playtypus_app;


--
-- Name: TABLE guests; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT SELECT,INSERT,DELETE ON TABLE app.guests TO playtypus_app;


--
-- Name: COLUMN guests.name; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(name) ON TABLE app.guests TO playtypus_app;


--
-- Name: COLUMN guests.avatar; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(avatar) ON TABLE app.guests TO playtypus_app;


--
-- Name: COLUMN guests.used_at; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(used_at) ON TABLE app.guests TO playtypus_app;


--
-- Name: TABLE rooms; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT SELECT,INSERT,DELETE ON TABLE app.rooms TO playtypus_app;


--
-- Name: COLUMN rooms.code; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(code) ON TABLE app.rooms TO playtypus_app;


--
-- Name: COLUMN rooms.state; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(state) ON TABLE app.rooms TO playtypus_app;


--
-- Name: COLUMN rooms.epoch; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(epoch) ON TABLE app.rooms TO playtypus_app;


--
-- Name: COLUMN rooms.saved_at; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(saved_at) ON TABLE app.rooms TO playtypus_app;


--
-- Name: COLUMN rooms.used_at; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(used_at) ON TABLE app.rooms TO playtypus_app;


--
-- Name: TABLE writers; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT SELECT,INSERT,DELETE ON TABLE app.writers TO playtypus_app;


--
-- Name: COLUMN writers.seen_at; Type: ACL; Schema: app; Owner: playtypus_owner
--

GRANT UPDATE(seen_at) ON TABLE app.writers TO playtypus_app;


--
-- Name: DEFAULT PRIVILEGES FOR TYPES; Type: DEFAULT ACL; Schema: -; Owner: playtypus_owner
--

ALTER DEFAULT PRIVILEGES FOR ROLE playtypus_owner REVOKE ALL ON TYPES FROM PUBLIC;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: -; Owner: playtypus_owner
--

ALTER DEFAULT PRIVILEGES FOR ROLE playtypus_owner REVOKE ALL ON FUNCTIONS FROM PUBLIC;


--
-- PostgreSQL database dump complete
--

\unrestrict schema

