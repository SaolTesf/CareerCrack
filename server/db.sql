-- Creates the local database, its schema and two users. The application creates the tables itself when it starts.
--   career_user  owns the tables, and the migrations sign in as it to create and change them
--   career_app   only reads and writes rows, and the application signs in as it
-- Choose a password for each, and put the same ones in server/.env:
--
--   psql -d postgres -v password=choose-a-password -v app_password=choose-another -f server/db.sql
--
-- After the backend has started once, run db-app-rights.sql as career_user, so that career_app loses its access to
-- the migration history, which did not exist yet.

\set ON_ERROR_STOP on

CREATE USER "career_user" WITH PASSWORD :'password';
CREATE USER "career_app" WITH PASSWORD :'app_password';

-- database definition
-- update "career_user" to a user you have created
create database careercrack
    with owner career_user;

GRANT CONNECT, TEMPORARY ON DATABASE careercrack TO "career_user";
GRANT ALL PRIVILEGES ON DATABASE careercrack TO "career_user";

\c careercrack

CREATE SCHEMA IF NOT EXISTS careercrack AUTHORIZATION career_user;

ALTER USER "career_user" SET search_path TO careercrack;
ALTER USER "career_app" SET search_path TO careercrack;

ALTER DEFAULT PRIVILEGES IN SCHEMA careercrack GRANT ALL PRIVILEGES ON TABLES TO "career_user";

\set owner career_user
\set app career_app
\ir db-app-rights.sql
