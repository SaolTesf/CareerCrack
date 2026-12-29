-- Creates the local user, database and schema. The application creates the tables itself when it starts.

CREATE USER "career_user" WITH PASSWORD 'password123';

-- database definition
-- update "career_user" to a user you have created
create database careercrack
    with owner career_user;

GRANT CONNECT, TEMPORARY ON DATABASE careercrack TO "career_user";
GRANT ALL PRIVILEGES ON DATABASE careercrack TO "career_user";

\c careercrack

CREATE SCHEMA IF NOT EXISTS careercrack AUTHORIZATION career_user;

ALTER USER "career_user" SET search_path TO careercrack;

ALTER DEFAULT PRIVILEGES IN SCHEMA careercrack GRANT ALL PRIVILEGES ON TABLES TO "career_user";
