-- Gives the application's user the right to read and write rows, and nothing more: it cannot create, change or drop
-- tables. The migrations keep running as the owner of the tables.
--
--   psql "<the database, signed in as the owner of the tables>" -v owner=career_user -v app=career_app -f server/db-app-rights.sql
--
-- db.sql runs this for a new local database. For a database that already exists, such as production:
--
--   1. Deploy the application first. Until it has FLYWAY_DB_USERNAME, it does everything as its one user, as before.
--   2. Create the new user with SQL, as an administrator. A user made in the Cloud console or with gcloud is also a
--      member of cloudsqlsuperuser, which has far more rights.
--        CREATE ROLE career_app LOGIN;
--        \password career_app
--   3. Run this file as above. "owner" is the user that the application has signed in as until now.
--   4. In one change, give the application the new user in JDBC_DATABASE_USERNAME and JDBC_DATABASE_PASSWORD, and the
--      old one in FLYWAY_DB_USERNAME and FLYWAY_DB_PASSWORD.

\set ON_ERROR_STOP on

GRANT USAGE ON SCHEMA careercrack TO :"app";
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA careercrack TO :"app";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA careercrack TO :"app";

-- the tables that later migrations create
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA careercrack
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA careercrack
    GRANT USAGE, SELECT ON SEQUENCES TO :"app";

-- only the migrations need their history. In a new database it exists after the first start, so run this file again then
SELECT format('REVOKE ALL ON careercrack.flyway_schema_history FROM %I', :'app')
WHERE to_regclass('careercrack.flyway_schema_history') IS NOT NULL
\gexec
