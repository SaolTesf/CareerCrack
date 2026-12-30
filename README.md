# CareerCrack

CareerCrack is a full-stack web application for practicing and sharing coding interview problems. It includes a React + Vite frontend (in `client/`) and a Spring Boot backend (in `server/`). The project provides APIs for authentication, problem management, categories, and resources used by the web client.

## Features

- User authentication and authorization
- Create, update, and browse coding problems and categories
- REST API served by Spring Boot
- Modern frontend built with React and Vite

## Tech stack

- Frontend: React, Vite, JavaScript
- Backend: Java, Spring Boot, Maven
- Database: PostgreSQL; the migration scripts in `server/src/main/resources/db/migration` build the schema

## Local development

Prerequisites:

- Java 25
- Maven (or use the included `mvnw` wrapper)
- Node.js 16+ and npm or Yarn
- PostgreSQL (or another supported RDBMS if configured)

1. Create the database

`server/db.sql` creates the user `career_user`, the database `careercrack` and its schema:

```bash
psql -d postgres -v password=choose-a-password -f server/db.sql
```

The application creates and updates the tables itself when it starts, from the files in
`server/src/main/resources/db/migration` (Flyway). Hibernate only checks that they match the code, so every change to
the schema needs a new migration file.

2. Configure the backend

Create `server/.env`:

```
JDBC_DATABASE_URL=jdbc:postgresql://localhost:5432/careercrack?currentSchema=careercrack
JDBC_DATABASE_USERNAME=career_user
JDBC_DATABASE_PASSWORD=choose-a-password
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

Open a new terminal and start the client dev server:

```bash
cd client
npm install
npm run dev
```

By default, the frontend dev server (Vite) will proxy API calls to the backend if the client is configured that way. Visit the frontend URL printed by Vite (usually `http://localhost:5173`) to open the app.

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
# Deploy the generated `client/dist` (or `build`) assets to your static host or serve them behind the backend.
```

## Running tests

- Backend unit/integration tests: `cd server && ./mvnw test`
- Frontend tests (if present): `cd client && npm test`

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
