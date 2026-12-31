# CareerCrack

CareerCrack is a web application for running a job search and preparing for interviews. It has a React + Vite website (in `client/`) and a Spring Boot API (in `server/`).

## Features

- Job applications on a board or in a list, with companies, contacts, events, notes and a history of stage changes
- A calendar of interviews and other events, with reminders
- Resumes and cover letters, kept in versions and attached to applications
- Import from CSV or Excel (with undo), export, and a backup of your data
- A dashboard of where the applications stand
- A tracker for interview problems, with categories, tags and solutions

## Tech stack

- Frontend: React, Vite, JavaScript
- Backend: Java, Spring Boot, Maven
- Database: PostgreSQL; the migration scripts in `server/src/main/resources/db/migration` build the schema

The API's code, under `server/src/main/java/com/careercrack/careercrack`, is grouped by feature: `auth`, `user`,
`problem`, `company`, `contact`, `application`, `document`, `transfer` (import, export and backup), `dashboard` and
`reminder`, with what they share in `common`. A feature's request and response classes are in its `dto` folder.

## Local development

Prerequisites:

- Java 25 (Maven comes with the project as `mvnw`)
- Node.js 24, as in CI (Vite needs at least 20.19 or 22.12), and npm
- PostgreSQL (CI uses 19)

1. Create the database

`server/db.sql` creates the database `careercrack`, its schema and two users: `career_user` owns the tables and
changes them, and `career_app` only reads and writes rows:

```bash
psql -d postgres -v password=choose-a-password -v app_password=choose-another -f server/db.sql
```

The application creates and updates the tables itself when it starts, from the files in
`server/src/main/resources/db/migration` (Flyway), and signs in as `career_user` for that. Hibernate only checks that
they match the code, so every change to the schema needs a new migration file.

After the backend has started once (step 3), take the migration history away from `career_app`:

```bash
psql -h localhost -U career_user -d careercrack -v owner=career_user -v app=career_app -f server/db-app-rights.sql
```

A database that was set up before keeps working with its one user. `server/db-app-rights.sql` says how to add the
second one.

2. Configure the backend

Create `server/.env`:

```
JDBC_DATABASE_URL=jdbc:postgresql://localhost:5432/careercrack?currentSchema=careercrack
# the application reads and writes rows as this user
JDBC_DATABASE_USERNAME=career_app
JDBC_DATABASE_PASSWORD=choose-another
# the owner of the tables, which creates and changes them. Without these two, the user above does that too
FLYWAY_DB_USERNAME=career_user
FLYWAY_DB_PASSWORD=choose-a-password
# at least 32 random bytes in Base64, for example from: openssl rand -base64 48
JWT_SECRET=your-secret
JWT_EXPIRATION=86400000
CLIENT_URLS=http://localhost:5173
```

For sample rows in a new database, start the backend once and then run `psql -d careercrack -f server/dev-data.sql`.

3. Run the backend

From the repository root (or `server/`):

```bash
cd server
./mvnw spring-boot:run
# or: mvn spring-boot:run
```

4. Run the frontend

The website needs the API's address. Create `client/.env`:

```
VITE_API_BASE_URL=http://localhost:8080/api
```

Then open a new terminal and start the client dev server:

```bash
cd client
npm install
npm run dev
```

Open the address Vite prints, usually `http://localhost:5173`. It has to be the one in `CLIENT_URLS`, or the API
refuses the website's requests.

## Build for production

Backend:

```bash
cd server
./mvnw package
# then run the produced jar from target/
java -jar target/*.jar
```

Frontend:

```bash
cd client
npm run build
# Deploy the generated `client/build` folder to a static host. The API address in VITE_API_BASE_URL is built into it.
```

## Running tests

- Server: `cd server && ./mvnw test`. They need a running PostgreSQL and the settings from `server/.env`. They register
  their own accounts and delete them afterwards, but use a database you are happy to have written to.
- Website: `cd client && npm test`

## Formatting and linting

Pull requests are checked for formatting, lint errors, known problems in the website's packages, a Docker image
that builds, and a deploy tool that installs, starts and has no serious known problems.

- Java: `cd server && ./mvnw spotless:apply` formats the code, and `./mvnw spotless:check` only checks it.
- Website: `cd client && npm run format` formats the code, and `npm run format:check`, `npm run lint` and `npm audit`
  check it.
- Delivery pipeline: `node --test .github/tests/pipeline.test.mjs`.
- To have `git blame` skip commits that only reformatted code, run once:
  `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## Contributing

Contributions and improvements are welcome. Please open issues or pull requests with changes and follow standard GitHub contribution practices.

## License

See the `LICENSE` file in this repository for license details.
